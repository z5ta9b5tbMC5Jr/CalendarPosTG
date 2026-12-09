# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Motor de agendamento: publica e apaga posts nos horários definidos.

Loop simples e robusto: a cada SCHEDULER_TICK_SECONDS (ou ao ser "acordado"
por uma alteração) consulta o banco por posts vencidos. Todo o estado vive no
SQLite, então fechar/reabrir o app não perde nada; posts que venceram com o
app fechado são enviados se ainda estiverem dentro da tolerância configurada
(missedGraceMinutes) ou marcados como "perdidos" para decisão do usuário.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from ..config import DELAY_BETWEEN_TARGETS_SECONDS, SCHEDULER_TICK_SECONDS
from ..media.service import MediaService
from ..rpc.errors import RpcError
from ..services.activity import ActivityService
from ..storage.repositories import (
    POST_DELETED,
    POST_FAILED,
    POST_MISSED,
    POST_PARTIAL,
    POST_SENDING,
    POST_SENT,
    T_DELETE_FAILED,
    T_FAILED,
    T_MISSED,
    T_PENDING,
    T_SENT,
    MediaRepo,
    PostsRepo,
    SettingsRepo,
)
from ..telegram.service import TelegramService
from ..timeutil import parse_iso, to_iso, utcnow

log = logging.getLogger(__name__)

TRANSIENT = {"network", "flood_wait", "not_ready", "slow_mode"}


class Scheduler:
    def __init__(
        self,
        posts: PostsRepo,
        media_repo: MediaRepo,
        media: MediaService,
        telegram: TelegramService,
        activity: ActivityService,
        settings: SettingsRepo,
        emit: Callable[[str, Any], None],
    ) -> None:
        self.posts = posts
        self.media_repo = media_repo
        self.media = media
        self.telegram = telegram
        self.activity = activity
        self.settings = settings
        self.emit = emit
        self._wake = asyncio.Event()
        self._stop = False
        self._paused = False  # pausado para atualização: não inicia novos envios
        self._work = asyncio.Lock()
        self._task: asyncio.Task[None] | None = None
        self._last_reconnect = 0.0

    # ----------------------------------------------------------------- ciclo
    def start(self) -> None:
        self._recover_interrupted()
        self._task = asyncio.create_task(self._run(), name="scheduler")

    def wake(self) -> None:
        self._wake.set()

    async def drain(self, timeout: float) -> bool:
        """Pausa novos envios/exclusões e espera o que está em andamento terminar.

        Usado antes de instalar uma atualização, para o app nunca fechar no meio de um envio.
        Retorna False se ainda havia trabalho em andamento ao fim do prazo.
        """
        self._paused = True
        try:
            await asyncio.wait_for(self._work.acquire(), timeout=timeout)
        except TimeoutError:
            return False
        self._work.release()
        return True

    def resume(self) -> None:
        self._paused = False
        self._wake.set()

    @property
    def busy(self) -> bool:
        return self._work.locked()

    async def stop(self) -> None:
        self._stop = True
        self._wake.set()
        if self._task:
            try:
                # Dá tempo para um envio em andamento terminar (vários destinos com pausa entre eles)
                await asyncio.wait_for(self._task, timeout=25)
            except (TimeoutError, asyncio.CancelledError):
                self._task.cancel()

    async def _run(self) -> None:
        while not self._stop:
            try:
                await self.tick()
            except Exception:  # noqa: BLE001
                log.exception("Erro no ciclo do agendador")
            try:
                await asyncio.wait_for(self._wake.wait(), timeout=SCHEDULER_TICK_SECONDS)
            except TimeoutError:
                pass
            self._wake.clear()

    def _recover_interrupted(self) -> None:
        """Posts que ficaram 'enviando' (app fechou no meio) viram falha explícita."""
        for row in self.posts.stuck_sending():
            for t in self.posts.target_rows(row["id"]):
                if t["status"] == T_PENDING:
                    self.posts.mark_target_failed(
                        t["id"], "Envio interrompido (o app foi fechado). Verifique o chat antes de reenviar."
                    )
            self._finalize_send_status(row["id"])
            self.activity.log("error", "interrupted", f"Envio do post #{row['id']} foi interrompido.", row["id"])

    async def tick(self) -> None:
        if not self.telegram.ready:
            loop = asyncio.get_running_loop()
            if loop.time() - self._last_reconnect > 60:
                self._last_reconnect = loop.time()
                await self.telegram.reconnect_if_needed()
            return
        now = utcnow()
        now_iso = to_iso(now) or ""
        grace = timedelta(minutes=int(self.settings.get("missedGraceMinutes") or 60))

        for row in self.posts.due_for_send(now_iso):
            if self._stop or self._paused:
                return
            if now - parse_iso(row["send_at"]) > grace:
                self._mark_missed(row)
                continue
            async with self._work:
                await self._dispatch(row["id"])

        for row in self.posts.due_for_delete(now_iso):
            if self._stop or self._paused:
                return
            async with self._work:
                await self._delete(row["id"], automatic=True)

    # ----------------------------------------------------------------- envio
    def _mark_missed(self, row: Any) -> None:
        self.posts.set_status(row["id"], POST_MISSED)
        self.posts.set_targets_status(row["id"], T_MISSED, only=(T_PENDING,))
        self.activity.log(
            "warning", "missed",
            f"Post #{row['id']} não foi enviado no horário (app fechado/offline). Reagende ou envie agora.",
            row["id"],
        )
        self.activity.notify("Post não enviado", f"O post #{row['id']} passou do horário.", "warning", row["id"])
        self.emit("post.updated", self.posts.get(row["id"]))

    async def _dispatch(self, post_id: int) -> None:
        row = self.posts.get_row(post_id)
        if row is None or row["status"] != "scheduled":
            return
        self.posts.set_status(post_id, POST_SENDING)
        self.emit("post.updated", self.posts.get(post_id))

        options = json.loads(row["options"] or "{}")
        media_paths = [self.media.path_for(m["id"]) for m in self.media_repo.for_post(post_id)]
        pending = [t for t in self.posts.target_rows(post_id) if t["status"] == T_PENDING]

        for i, target in enumerate(pending):
            if i > 0:
                await asyncio.sleep(DELAY_BETWEEN_TARGETS_SECONDS)
            await self._send_to_target(post_id, target, row["html"], media_paths, options)

        status = self._finalize_send_status(post_id)
        post = self.posts.get(post_id)
        self.emit("post.updated", post)

        if status == POST_SENT:
            self.activity.log("success", "sent", f"Post #{post_id} publicado com sucesso.", post_id)
            self.activity.notify("Post publicado ✅", f"Post #{post_id} enviado para {len(pending)} destino(s).",
                                 "success", post_id)
        elif status == POST_PARTIAL:
            self.activity.log("warning", "partial", f"Post #{post_id} publicado parcialmente.", post_id)
            self.activity.notify("Publicação parcial ⚠️", f"Alguns destinos do post #{post_id} falharam.",
                                 "warning", post_id)
        else:
            self.activity.log("error", "failed", f"Falha ao publicar o post #{post_id}.", post_id)
            self.activity.notify("Falha na publicação ❌", f"O post #{post_id} não pôde ser enviado.",
                                 "error", post_id)

    async def _send_to_target(
        self, post_id: int, target: Any, html: str, media_paths: list[Any], options: dict[str, Any]
    ) -> None:
        for attempt in range(2):
            try:
                ids = await self.telegram.send_post(target["chat_id"], html, media_paths, options)
                self.posts.mark_target_sent(target["id"], ids)
                return
            except RpcError as err:
                if err.code in TRANSIENT and attempt == 0:
                    wait = min(int(err.data.get("seconds", 5)) if err.data else 5, 60)
                    await asyncio.sleep(wait)
                    continue
                self.posts.mark_target_failed(target["id"], err.message)
                self.activity.log(
                    "error", "target_failed", f"Post #{post_id} → {target['chat_title']}: {err.message}", post_id
                )
                return
            except Exception:  # noqa: BLE001
                log.exception("Erro inesperado ao enviar")
                self.posts.mark_target_failed(target["id"], "Erro inesperado ao enviar.")
                return

    def _finalize_send_status(self, post_id: int) -> str:
        targets = self.posts.target_rows(post_id)
        sent = sum(1 for t in targets if t["status"] == T_SENT)
        failed = sum(1 for t in targets if t["status"] == T_FAILED)
        if sent and not failed:
            status = POST_SENT
        elif sent and failed:
            status = POST_PARTIAL
        else:
            status = POST_FAILED
        self.posts.set_status(post_id, status)
        return status

    # ----------------------------------------------------------------- exclusão
    async def delete_now(self, post_id: int) -> dict[str, Any]:
        row = self.posts.get_row(post_id)
        if row is None:
            raise RpcError("not_found", "Post não encontrado.")
        if row["status"] not in (POST_SENT, POST_PARTIAL):
            raise RpcError("invalid_state", "Só é possível apagar posts já publicados.")
        if not self.telegram.ready:
            raise RpcError("not_ready", "Conta do Telegram não conectada.")
        async with self._work:
            await self._delete(post_id, automatic=False)
        return self.posts.get(post_id)  # type: ignore[return-value]

    async def _delete(self, post_id: int, automatic: bool) -> None:
        row = self.posts.get_row(post_id)
        if row is None or row["status"] not in (POST_SENT, POST_PARTIAL):
            return
        targets = [t for t in self.posts.target_rows(post_id) if t["status"] in (T_SENT, T_DELETE_FAILED)]
        transient_failure = False
        errors = 0
        for t in targets:
            ids = json.loads(t["message_ids"] or "[]")
            if not ids:
                self.posts.mark_target_deleted(t["id"])
                continue
            try:
                await self.telegram.delete_messages(t["chat_id"], ids)
                self.posts.mark_target_deleted(t["id"])
            except RpcError as err:
                errors += 1
                transient_failure = transient_failure or err.code in TRANSIENT
                self.posts.mark_target_delete_failed(t["id"], err.message)
                self.activity.log(
                    "error", "delete_failed", f"Post #{post_id} → {t['chat_title']}: {err.message}", post_id
                )

        if errors == 0:
            self.posts.set_status(post_id, POST_DELETED)
            self.activity.log(
                "success", "deleted",
                f"Post #{post_id} apagado {'automaticamente' if automatic else 'manualmente'}.", post_id,
            )
            if automatic:
                self.activity.notify("Post apagado 🗑️", f"O post #{post_id} foi removido como agendado.",
                                     "info", post_id)
        elif automatic:
            # Falha temporária: tenta de novo em 2 min; definitiva: desliga o agendamento
            retry = to_iso(utcnow() + timedelta(minutes=2)) if transient_failure else None
            self.posts.set_delete_at(post_id, retry)
            self.activity.notify("Falha ao apagar", f"Não foi possível apagar o post #{post_id}.", "error", post_id)
        self.emit("post.updated", self.posts.get(post_id))
