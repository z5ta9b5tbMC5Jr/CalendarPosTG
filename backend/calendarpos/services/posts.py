# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Regras de negócio dos posts: validação, criação, edição e ações.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any

from ..config import (
    CAPTION_LIMIT,
    MAX_HTML_LENGTH,
    MAX_MEDIA_PER_POST,
    MAX_SOURCE_LENGTH,
    MAX_TARGETS_PER_POST,
    MIN_DELETE_GAP_SECONDS,
    TEXT_LIMIT,
)
from ..i18n import _
from ..media.service import MediaService
from ..rpc import validation as v
from ..rpc.errors import RpcError, invalid, not_found
from ..storage.repositories import (
    EDITABLE_STATUSES,
    POST_CANCELLED,
    POST_DELETED,
    POST_FAILED,
    POST_PARTIAL,
    POST_SCHEDULED,
    POST_SENDING,
    POST_SENT,
    T_FAILED,
    T_MISSED,
    T_PENDING,
    ChatsRepo,
    MediaRepo,
    PostsRepo,
    TargetSpec,
)
from ..telegram.formatting import parse_html, utf16_length
from ..timeutil import parse_iso, to_iso, utcnow
from .activity import ActivityService

ALL_STATUSES = (
    "scheduled", "sending", "sent", "partial", "failed", "cancelled", "missed", "deleted",
)


class PostService:
    def __init__(
        self,
        posts: PostsRepo,
        chats: ChatsRepo,
        media_repo: MediaRepo,
        media: MediaService,
        activity: ActivityService,
        emit: Callable[[str, Any], None],
        wake_scheduler: Callable[[], None],
        is_premium: Callable[[], bool],
    ) -> None:
        self.posts = posts
        self.chats = chats
        self.media_repo = media_repo
        self.media = media
        self.activity = activity
        self.emit = emit
        self.wake = wake_scheduler
        self.is_premium = is_premium

    # ------------------------------------------------------------- validação
    def _validate(self, p: dict[str, Any], post_id: int | None = None) -> dict[str, Any]:
        source = v.req_str(p, "source", min_len=0, max_len=MAX_SOURCE_LENGTH, strip=False)
        html = v.req_str(p, "html", min_len=0, max_len=MAX_HTML_LENGTH, strip=False)
        note = v.opt_str(p, "note", max_len=200)

        target_ids = list(dict.fromkeys(v.int_list(p, "targets", min_len=1, max_len=MAX_TARGETS_PER_POST)))
        titles: dict[int, str] = {}
        forums: set[int] = set()
        for cid in target_ids:
            row = self.chats.get_row(cid)
            if row is None or not row["available"]:
                raise invalid(_("Um dos destinos não está mais disponível. Atualize a lista de canais."), "targets")
            titles[cid] = row["title"]
            if row["forum"]:
                forums.add(cid)

        # Grupos com tópicos: o tópico de cada um é obrigatório
        topics: dict[int, tuple[int, str]] = {}
        for item in v.req_list(p, "topics", min_len=0, max_len=MAX_TARGETS_PER_POST) if p.get("topics") else []:
            item = v.as_obj(item)
            cid = v.req_int(item, "chatId")
            if cid in forums:
                topic_id = v.req_int(item, "topicId", min_v=1)
                topics[cid] = (topic_id, v.req_str(item, "topicTitle", min_len=1, max_len=128))
        for cid in forums:
            if cid not in topics:
                raise invalid(_("Escolha o tópico do grupo {title}.", title=titles[cid]), "topics")

        media_ids = v.media_id_list(p, "mediaIds", max_len=MAX_MEDIA_PER_POST)
        for mid in media_ids:
            row = self.media_repo.get(mid)
            owned_elsewhere = row is not None and row["post_id"] is not None and row["post_id"] != post_id
            if row is None or row["template_id"] is not None or owned_elsewhere:
                raise invalid(_("Uma das imagens não está mais disponível."), "mediaIds")

        text, _ents = parse_html(html)
        length = utf16_length(text)
        if media_ids:
            limit = CAPTION_LIMIT * (2 if self.is_premium() else 1)
            if length > limit:
                raise invalid(
                    _("Legenda com imagem pode ter no máximo {limit} caracteres (atual: {length}).",
                      limit=limit, length=length),
                    "html",
                )
        else:
            if length == 0:
                raise invalid(_("Escreva um texto ou anexe ao menos uma imagem."), "html")
            if length > TEXT_LIMIT:
                raise invalid(
                    _("O texto pode ter no máximo {limit} caracteres (atual: {length}).",
                      limit=TEXT_LIMIT, length=length),
                    "html",
                )

        # Horário padrão (vale para todos) e, opcionalmente, horários próprios por destino
        send_at = v.req_datetime(p, "sendAt")
        delete_at = v.opt_datetime(p, "deleteAt")
        overrides: dict[int, dict[str, Any]] = {}
        for item in v.req_list(p, "schedules", min_len=0, max_len=MAX_TARGETS_PER_POST) if p.get("schedules") else []:
            item = v.as_obj(item)
            cid = v.req_int(item, "chatId")
            if cid not in titles:
                raise invalid(_("Há um horário para um destino que não foi selecionado."), "schedules")
            overrides[cid] = item

        targets: list[TargetSpec] = []
        for cid in target_ids:
            title = titles[cid]
            item = overrides.get(cid, {})
            t_send = v.req_datetime(item, "sendAt") if item.get("sendAt") else send_at
            # "deleteAt" presente (mesmo nulo) substitui o padrão; ausente herda o padrão
            t_delete = v.opt_datetime(item, "deleteAt") if "deleteAt" in item else delete_at
            self._check_times(t_send, t_delete, title if overrides else None)
            topic_id, topic_title = topics.get(cid, (None, None))
            targets.append((cid, title, to_iso(t_send) or "", to_iso(t_delete), topic_id, topic_title))

        raw_opts = v.as_obj(p.get("options"))
        options = {
            "silent": v.opt_bool(raw_opts, "silent", False),
            "disablePreview": v.opt_bool(raw_opts, "disablePreview", False),
            "pin": v.opt_bool(raw_opts, "pin", False),
        }
        return {
            "source": source,
            "html": html,
            "note": note,
            "targets": targets,
            "media_ids": media_ids,
            "options": options,
        }

    @staticmethod
    def _check_times(send_at: Any, delete_at: Any, title: str | None) -> None:
        where = f" ({title})" if title else ""
        now = utcnow()
        if send_at < now - timedelta(minutes=2):
            raise invalid(_("A data de publicação já passou{where}.", where=where), "sendAt")
        if send_at > now + timedelta(days=366):
            raise invalid(_("Agende com no máximo 1 ano de antecedência{where}.", where=where), "sendAt")
        if delete_at is not None and delete_at < send_at + timedelta(seconds=MIN_DELETE_GAP_SECONDS):
            raise invalid(
                _("A exclusão deve ocorrer pelo menos 1 minuto após a publicação{where}.", where=where), "deleteAt"
            )

    def _get_row(self, post_id: int) -> Any:
        row = self.posts.get_row(post_id)
        if row is None:
            raise not_found(_("Post"))
        return row

    def _changed(self, post_id: int) -> dict[str, Any]:
        post = self.posts.get(post_id)
        self.emit("post.updated", post)
        return post  # type: ignore[return-value]

    # ------------------------------------------------------------- consultas
    def list(self, p: dict[str, Any]) -> list[dict[str, Any]]:
        statuses = p.get("statuses")
        if statuses is not None:
            if not isinstance(statuses, list) or not all(s in ALL_STATUSES for s in statuses):
                raise invalid(_("Filtro de status inválido."), "statuses")
        date_from = v.opt_datetime(p, "from")
        date_to = v.opt_datetime(p, "to")
        return self.posts.list(
            statuses=statuses,
            date_from=to_iso(date_from),
            date_to=to_iso(date_to),
            search=v.opt_str(p, "search", max_len=200),
            limit=v.opt_int(p, "limit", 200, min_v=1, max_v=1000),
            offset=v.opt_int(p, "offset", 0, min_v=0, max_v=1_000_000),
            order=v.one_of(p, "order", ("asc", "desc"), "asc"),
        )

    def get(self, post_id: int) -> dict[str, Any]:
        post = self.posts.get(post_id)
        if post is None:
            raise not_found(_("Post"))
        return post

    def preview_length(self, html: str) -> dict[str, Any]:
        text, entities = parse_html(html)
        return {"length": utf16_length(text), "entities": len(entities)}

    # ------------------------------------------------------------- mutações
    def create(self, p: dict[str, Any]) -> dict[str, Any]:
        data = self._validate(p)
        post_id = self.posts.create(
            data["source"], data["html"], data["options"], data["note"], data["targets"], data["media_ids"]
        )
        self.activity.log(
            "info", "scheduled",
            _("Post #{id} agendado para {count} destino(s).", id=post_id, count=len(data["targets"])),
            post_id,
        )
        self.wake()
        return self._changed(post_id)

    def update(self, post_id: int, p: dict[str, Any]) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in EDITABLE_STATUSES:
            raise RpcError("not_editable", _("Este post não pode mais ser editado."))
        if self.posts.has_published(post_id):
            raise RpcError(
                "not_editable",
                _(
                    "Este post já foi publicado em parte dos destinos e não pode mais ser editado. "
                    "Cancele os envios restantes ou ajuste a exclusão pelo menu do post."
                ),
            )
        previous = {m["id"] for m in self.media_repo.for_post(post_id)}
        data = self._validate(p, post_id)
        self.posts.update_content(
            post_id, data["source"], data["html"], data["options"], data["note"], data["targets"], data["media_ids"]
        )
        for mid in previous - set(data["media_ids"]):
            self.media.discard_unattached(mid)
        self.activity.log("info", "edited", _("Post #{id} atualizado.", id=post_id), post_id)
        self.wake()
        return self._changed(post_id)

    def cancel(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] != POST_SCHEDULED:
            raise RpcError("invalid_state", _("Apenas posts agendados podem ser cancelados."))
        self.posts.set_targets_status(post_id, "cancelled", only=(T_PENDING,))
        if self.posts.has_published(post_id):
            # Parte já foi publicada: cancela só os envios restantes e mantém o que saiu
            self.posts.set_status(post_id, POST_PARTIAL)
            self.activity.log(
                "warning", "cancelled", _("Envios restantes do post #{id} cancelados.", id=post_id), post_id
            )
        else:
            self.posts.set_status(post_id, POST_CANCELLED)
            self.activity.log("warning", "cancelled", _("Post #{id} cancelado.", id=post_id), post_id)
        self.posts.sync_schedule(post_id)
        return self._changed(post_id)

    def cancel_deletion(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] in (POST_DELETED,):
            raise RpcError("invalid_state", _("As mensagens já foram apagadas."))
        self.posts.set_delete_at(post_id, None)
        self.activity.log("info", "edited", _("Exclusão automática do post #{id} removida.", id=post_id), post_id)
        return self._changed(post_id)

    def set_deletion(self, post_id: int, p: dict[str, Any]) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in (POST_SENT, POST_PARTIAL, POST_SCHEDULED):
            raise RpcError("invalid_state", _("Não é possível agendar exclusão neste estado."))
        delete_at = v.req_datetime(p, "deleteAt")
        if delete_at < utcnow():
            raise invalid(_("A data de exclusão já passou."), "deleteAt")
        pending = [t for t in self.posts.target_rows(post_id) if t["status"] == T_PENDING]
        last_send = max((t["send_at"] for t in pending if t["send_at"]), default=None)
        if last_send and to_iso(delete_at) <= last_send:  # type: ignore[operator]
            raise invalid(_("A exclusão precisa ser depois do último envio agendado."), "deleteAt")
        self.posts.set_delete_at(post_id, to_iso(delete_at))
        self.activity.log("info", "edited", _("Exclusão do post #{id} agendada.", id=post_id), post_id)
        self.wake()
        return self._changed(post_id)

    def reschedule(self, post_id: int, new_send: datetime) -> dict[str, Any]:
        """Muda o horário do post mantendo a distância entre destinos e o intervalo até a exclusão.

        Posts perdidos ou cancelados voltam para a fila.
        """
        row = self._get_row(post_id)
        if row["status"] not in (POST_SCHEDULED, "missed", POST_CANCELLED):
            raise RpcError("invalid_state", _("Só posts na fila, perdidos ou cancelados podem ser reagendados."))
        revive = row["status"] != POST_SCHEDULED
        movable = [
            t for t in self.posts.target_rows(post_id)
            if t["status"] == T_PENDING or (revive and t["status"] in ("cancelled", T_MISSED))
        ]
        if not movable:
            raise RpcError("invalid_state", _("Não há envios pendentes para reagendar."))
        first = min(parse_iso(t["send_at"] or row["send_at"]) for t in movable)
        delta = new_send - first
        changes: list[tuple[int, str, str | None]] = []
        for t in movable:
            send = parse_iso(t["send_at"] or row["send_at"]) + delta
            delete = parse_iso(t["delete_at"]) + delta if t["delete_at"] else None
            self._check_times(send, delete, t["chat_title"] if len(movable) > 1 else None)
            changes.append((t["id"], to_iso(send) or "", to_iso(delete)))
        self.posts.reschedule_targets(post_id, changes)
        self.activity.log("info", "edited", _("Post #{id} reagendado.", id=post_id), post_id)
        self.wake()
        return self._changed(post_id)

    def deletion_after(self, post_id: int, hours: int) -> dict[str, Any]:
        """Exclusão X horas depois do último envio pendente (ou daqui a X horas, se já publicado)."""
        pending = [t["send_at"] for t in self.posts.target_rows(post_id) if t["status"] == T_PENDING and t["send_at"]]
        base = max((parse_iso(s) for s in pending), default=utcnow())
        return self.set_deletion(post_id, {"deleteAt": to_iso(base + timedelta(hours=hours))})

    def send_now(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in (POST_SCHEDULED, "missed", POST_CANCELLED):
            raise RpcError("invalid_state", _("Este post não pode ser enviado agora."))
        now = to_iso(utcnow())
        assert now is not None
        self.posts.set_targets_status(post_id, T_PENDING, only=("cancelled", "missed"))
        # Exclusões que já teriam passado deixam de valer (apagaria logo após publicar)
        for t in self.posts.target_rows(post_id):
            if t["status"] == T_PENDING and t["delete_at"] and t["delete_at"] <= now:
                self.posts.set_target_delete_at(t["id"], None)
        self.posts.set_pending_send_at(post_id, now)
        self.posts.set_status(post_id, POST_SCHEDULED)
        self.activity.log("info", "send_now", _("Envio imediato do post #{id} solicitado.", id=post_id), post_id)
        self.wake()
        return self._changed(post_id)

    def retry(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in (POST_FAILED, POST_PARTIAL):
            raise RpcError("invalid_state", _("Só é possível tentar de novo posts com falha."))
        self.posts.set_targets_status(post_id, T_PENDING, only=(T_FAILED, T_MISSED))
        self.posts.set_pending_send_at(post_id, to_iso(utcnow()) or "")
        self.posts.set_status(post_id, POST_SCHEDULED)
        self.activity.log("info", "retry", _("Nova tentativa do post #{id}.", id=post_id), post_id)
        self.wake()
        return self._changed(post_id)

    def remove(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] == POST_SENDING:
            raise RpcError("invalid_state", _("Aguarde o término do envio."))
        media_rows = self.posts.delete(post_id)
        self.media.remove_files(media_rows)
        self.activity.log("warning", "removed", _("Registro do post #{id} excluído do app.", id=post_id), None)
        self.emit("post.removed", {"id": post_id})
        return {"id": post_id}
