# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Motor de agendamento: publica e apaga posts nos horários definidos.

Loop simples e robusto: a cada SCHEDULER_TICK_SECONDS (ou ao ser "acordado"
por uma alteração) consulta o banco por destinos vencidos. Cada destino tem o
próprio horário de envio e de exclusão: um post pode sair às 10h num canal e
às 15h em outro, e continua "agendado" até o último destino ser processado. Todo o estado vive no
SQLite, então fechar/reabrir o app não perde nada; posts que venceram com o
app fechado são enviados se ainda estiverem dentro da tolerância configurada
(missedGraceMinutes) ou marcados como "perdidos" para decisão do usuário.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import Awaitable, Callable
from datetime import timedelta
from typing import Any

from ..config import DELAY_BETWEEN_TARGETS_SECONDS, SCHEDULER_TICK_SECONDS
from ..i18n import _
from ..media.service import MediaService
from ..rpc.errors import RpcError
from ..services.activity import ActivityService
from ..storage.repositories import (
    POST_DELETED,
    POST_FAILED,
    POST_MISSED,
    POST_PARTIAL,
    POST_SCHEDULED,
    POST_SENDING,
    POST_SENT,
    T_DELETE_FAILED,
    T_FAILED,
    T_LIVE,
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
        # Lê as métricas de um destino antes de apagá-lo (definido pelo app; opcional)
        self.snapshot: Callable[[Any], Awaitable[dict[str, Any] | None]] | None = None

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
        """Envios que ficaram pela metade (app fechou no meio) viram falha explícita.

        Só os destinos que já estavam no horário são marcados; os agendados para depois seguem pendentes.
        """
        now_iso = to_iso(utcnow()) or ""
        for row in self.posts.stuck_sending():
            for t in self.posts.target_rows(row["id"]):
                if t["status"] == T_PENDING and (t["send_at"] or "") <= now_iso:
                    self.posts.mark_target_failed(
                        t["id"], _("Envio interrompido (o app foi fechado). Verifique o chat antes de reenviar.")
                    )
            self._settle(row["id"])
            self.activity.log(
                "error", "interrupted", _("Envio do post #{id} foi interrompido.", id=row["id"]), row["id"]
            )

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
            async with self._work:
                await self._dispatch(row["id"], grace)

        for row in self.posts.due_for_delete(now_iso):
            if self._stop or self._paused:
                return
            async with self._work:
                await self._delete(row["id"], automatic=True)

    # ----------------------------------------------------------------- envio
    async def _dispatch(self, post_id: int, grace: timedelta) -> None:
        """Envia para os destinos cujo horário chegou; os demais continuam aguardando."""
        row = self.posts.get_row(post_id)
        if row is None or row["status"] != POST_SCHEDULED:
            return
        now = utcnow()
        now_iso = to_iso(now) or ""
        due = [
            t for t in self.posts.target_rows(post_id)
            if t["status"] == T_PENDING and (t["send_at"] or row["send_at"]) <= now_iso
        ]
        if not due:
            return

        # Destinos que venceram com o app fechado e passaram da tolerância: perdidos
        missed = [t for t in due if now - parse_iso(t["send_at"] or row["send_at"]) > grace]
        for t in missed:
            self.posts.mark_target_missed(t["id"])
        if missed:
            names = ", ".join(t["chat_title"] for t in missed[:3]) + ("…" if len(missed) > 3 else "")
            self.activity.log(
                "warning", "missed",
                _(
                    "Post #{id} não foi enviado no horário para {names} (app fechado/offline). "
                    "Reagende ou envie agora.",
                    id=post_id, names=names,
                ),
                post_id,
            )
            self.activity.notify(
                _("Post não enviado"),
                _("O post #{id} passou do horário em {count} destino(s).", id=post_id, count=len(missed)),
                "warning", post_id,
            )
        to_send = [t for t in due if t not in missed]

        if to_send:
            self.posts.set_status(post_id, POST_SENDING)
            self.emit("post.updated", self.posts.get(post_id))
            options = json.loads(row["options"] or "{}")
            media_paths = [self.media.path_for(m["id"]) for m in self.media_repo.for_post(post_id)]
            for i, target in enumerate(to_send):
                if i > 0:
                    await asyncio.sleep(DELAY_BETWEEN_TARGETS_SECONDS)
                await self._send_to_target(post_id, target, row["html"], media_paths, options)

        status = self._settle(post_id)
        self.emit("post.updated", self.posts.get(post_id))
        if to_send:
            self._report_batch(post_id, status, to_send)

    def _report_batch(self, post_id: int, status: str, batch: list[Any]) -> None:
        ids = {t["id"] for t in batch}
        rows = [t for t in self.posts.target_rows(post_id) if t["id"] in ids]
        ok = sum(1 for t in rows if t["status"] == T_SENT)
        if status == POST_SCHEDULED:
            # Ainda há destinos com horário próprio mais tarde
            nxt = self.posts.get_row(post_id)
            when = nxt["send_at"] if nxt else None
            self.activity.log(
                "success" if ok == len(rows) else "warning", "sent_partial_batch",
                _(
                    "Post #{id} publicado em {ok} de {total} destino(s) deste horário; próximo envio em {when}.",
                    id=post_id, ok=ok, total=len(rows), when=when,
                ),
                post_id,
            )
            if ok:
                self.activity.notify(
                    _("Post publicado ✅"),
                    _("Post #{id} enviado para {ok} destino(s). Os demais seguem agendados.", id=post_id, ok=ok),
                    "success", post_id,
                )
            return
        if status == POST_SENT:
            self.activity.log("success", "sent", _("Post #{id} publicado com sucesso.", id=post_id), post_id)
            self.activity.notify(
                _("Post publicado ✅"),
                _("Post #{id} enviado para {ok} destino(s).", id=post_id, ok=ok),
                "success", post_id,
            )
        elif status == POST_PARTIAL:
            self.activity.log("warning", "partial", _("Post #{id} publicado parcialmente.", id=post_id), post_id)
            self.activity.notify(_("Publicação parcial ⚠️"), _("Alguns destinos do post #{id} falharam.", id=post_id),
                                 "warning", post_id)
        elif status == POST_FAILED:
            self.activity.log("error", "failed", _("Falha ao publicar o post #{id}.", id=post_id), post_id)
            self.activity.notify(_("Falha na publicação ❌"), _("O post #{id} não pôde ser enviado.", id=post_id),
                                 "error", post_id)

    async def _send_to_target(
        self, post_id: int, target: Any, html: str, media_paths: list[Any], options: dict[str, Any]
    ) -> None:
        for attempt in range(2):
            try:
                ids = await self.telegram.send_post(
                    target["chat_id"], html, media_paths, options, topic_id=target["topic_id"]
                )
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
                self.posts.mark_target_failed(target["id"], _("Erro inesperado ao enviar."))
                return

    def _settle(self, post_id: int) -> str:
        """Define o status do post a partir dos destinos e atualiza o horário-resumo.

        Enquanto houver destino pendente, o post continua "agendado".
        """
        targets = self.posts.target_rows(post_id)
        count = {s: sum(1 for t in targets if t["status"] == s) for s in {t["status"] for t in targets}}
        published = count.get(T_SENT, 0) + count.get(T_DELETE_FAILED, 0) + count.get("deleted", 0)
        problems = count.get(T_FAILED, 0) + count.get(T_MISSED, 0)
        if count.get(T_PENDING, 0):
            status = POST_SCHEDULED
        elif published and not problems:
            status = POST_SENT
        elif published:
            status = POST_PARTIAL
        elif count.get(T_MISSED, 0) and not count.get(T_FAILED, 0):
            status = POST_MISSED
        else:
            status = POST_FAILED
        self.posts.set_status(post_id, status)
        self.posts.sync_schedule(post_id)
        return status

    # ----------------------------------------------------------------- exclusão
    async def delete_now(self, post_id: int) -> dict[str, Any]:
        row = self.posts.get_row(post_id)
        if row is None:
            raise RpcError("not_found", _("Post não encontrado."))
        live = any(t["status"] in T_LIVE for t in self.posts.target_rows(post_id))
        if row["status"] not in (POST_SENT, POST_PARTIAL, POST_SCHEDULED) or not live:
            raise RpcError("invalid_state", _("Só é possível apagar posts já publicados."))
        if not self.telegram.ready:
            raise RpcError("not_ready", _("Conta do Telegram não conectada."))
        async with self._work:
            await self._delete(post_id, automatic=False)
        return self.posts.get(post_id)  # type: ignore[return-value]

    async def _save_final_stats(self, target: Any) -> None:
        """Guarda as estatísticas finais do destino: depois de apagada, a mensagem não tem mais métricas."""
        if self.snapshot is None:
            return
        stats = await self.snapshot(target)
        if stats is not None:
            self.posts.save_target_stats(target["id"], stats)

    async def _delete(self, post_id: int, automatic: bool) -> None:
        """Apaga as mensagens publicadas.

        Automático: só os destinos cuja exclusão venceu (cada destino tem a sua).
        Manual ("apagar agora"): todos os destinos já publicados.
        """
        row = self.posts.get_row(post_id)
        if row is None or row["status"] not in (POST_SENT, POST_PARTIAL, POST_SCHEDULED):
            return
        now_iso = to_iso(utcnow()) or ""
        targets = [
            t for t in self.posts.target_rows(post_id)
            if t["status"] in T_LIVE and (not automatic or (t["delete_at"] and t["delete_at"] <= now_iso))
        ]
        if not targets:
            return
        failures: list[tuple[Any, bool]] = []  # (destino, falha temporária?)
        for t in targets:
            ids = json.loads(t["message_ids"] or "[]")
            if not ids:
                self.posts.mark_target_deleted(t["id"])
                continue
            await self._save_final_stats(t)
            try:
                await self.telegram.delete_messages(t["chat_id"], ids)
                self.posts.mark_target_deleted(t["id"])
            except RpcError as err:
                failures.append((t, err.code in TRANSIENT))
                self.posts.mark_target_delete_failed(t["id"], err.message)
                self.activity.log(
                    "error", "delete_failed", f"Post #{post_id} → {t['chat_title']}: {err.message}", post_id
                )

        if automatic:
            # Falha temporária: tenta de novo em 2 min; definitiva: desliga a exclusão daquele destino
            retry = to_iso(utcnow() + timedelta(minutes=2))
            for t, transient in failures:
                self.posts.set_target_delete_at(t["id"], retry if transient else None)

        remaining = self.posts.target_rows(post_id)
        still_live = any(t["status"] in T_LIVE for t in remaining)
        still_pending = any(t["status"] == T_PENDING for t in remaining)
        if not failures and not still_live and not still_pending:
            self.posts.set_status(post_id, POST_DELETED)
            self.posts.sync_schedule(post_id)
        else:
            self.posts.sync_schedule(post_id)

        done = len(targets) - len(failures)
        if not failures:
            whole = not still_live and not still_pending
            if whole:
                text = (
                    _("Post #{id} apagado automaticamente.", id=post_id)
                    if automatic
                    else _("Post #{id} apagado manualmente.", id=post_id)
                )
            elif automatic:
                text = _("Post #{id} apagado em {count} destino(s) automaticamente.", id=post_id, count=done)
            else:
                text = _("Post #{id} apagado em {count} destino(s) manualmente.", id=post_id, count=done)
            self.activity.log("success", "deleted", text, post_id)
            if automatic:
                body = (
                    _("Post #{id} apagado, como agendado.", id=post_id)
                    if whole
                    else _("Post #{id} apagado em {count} destino(s), como agendado.", id=post_id, count=done)
                )
                self.activity.notify(_("Post apagado 🗑️"), body, "info", post_id)
        elif automatic:
            self.activity.notify(
                _("Falha ao apagar"),
                _("Não foi possível apagar o post #{id} em {count} destino(s).", id=post_id, count=len(failures)),
                "error", post_id,
            )
        self.emit("post.updated", self.posts.get(post_id))
