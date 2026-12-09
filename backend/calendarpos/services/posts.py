# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Regras de negócio dos posts: validação, criação, edição e ações.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import timedelta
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
    T_PENDING,
    ChatsRepo,
    MediaRepo,
    PostsRepo,
)
from ..telegram.formatting import parse_html, utf16_length
from ..timeutil import to_iso, utcnow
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

        target_ids = v.int_list(p, "targets", min_len=1, max_len=MAX_TARGETS_PER_POST)
        targets: list[tuple[int, str]] = []
        for cid in target_ids:
            row = self.chats.get_row(cid)
            if row is None or not row["available"]:
                raise invalid("Um dos destinos não está mais disponível. Atualize a lista de canais.", "targets")
            targets.append((cid, row["title"]))

        media_ids = v.media_id_list(p, "mediaIds", max_len=MAX_MEDIA_PER_POST)
        for mid in media_ids:
            row = self.media_repo.get(mid)
            if row is None or (row["post_id"] is not None and row["post_id"] != post_id):
                raise invalid("Uma das imagens não está mais disponível.", "mediaIds")

        text, _ = parse_html(html)
        length = utf16_length(text)
        if media_ids:
            limit = CAPTION_LIMIT * (2 if self.is_premium() else 1)
            if length > limit:
                raise invalid(f"Legenda com imagem pode ter no máximo {limit} caracteres (atual: {length}).", "html")
        else:
            if length == 0:
                raise invalid("Escreva um texto ou anexe ao menos uma imagem.", "html")
            if length > TEXT_LIMIT:
                raise invalid(f"O texto pode ter no máximo {TEXT_LIMIT} caracteres (atual: {length}).", "html")

        now = utcnow()
        send_at = v.req_datetime(p, "sendAt")
        if send_at < now - timedelta(minutes=2):
            raise invalid("A data de publicação já passou.", "sendAt")
        if send_at > now + timedelta(days=366):
            raise invalid("Agende com no máximo 1 ano de antecedência.", "sendAt")

        delete_at = v.opt_datetime(p, "deleteAt")
        if delete_at is not None and delete_at < send_at + timedelta(seconds=MIN_DELETE_GAP_SECONDS):
            raise invalid("A exclusão deve ocorrer pelo menos 1 minuto após a publicação.", "deleteAt")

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
            "send_at": to_iso(send_at),
            "delete_at": to_iso(delete_at),
            "options": options,
        }

    def _get_row(self, post_id: int) -> Any:
        row = self.posts.get_row(post_id)
        if row is None:
            raise not_found("Post")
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
                raise invalid("Filtro de status inválido.", "statuses")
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
            raise not_found("Post")
        return post

    def preview_length(self, html: str) -> dict[str, Any]:
        text, entities = parse_html(html)
        return {"length": utf16_length(text), "entities": len(entities)}

    # ------------------------------------------------------------- mutações
    def create(self, p: dict[str, Any]) -> dict[str, Any]:
        data = self._validate(p)
        post_id = self.posts.create(
            data["source"], data["html"], data["options"], data["note"], data["send_at"], data["delete_at"],
            data["targets"], data["media_ids"],
        )
        self.activity.log(
            "info", "scheduled", f"Post #{post_id} agendado para {len(data['targets'])} destino(s).", post_id
        )
        self.wake()
        return self._changed(post_id)

    def update(self, post_id: int, p: dict[str, Any]) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in EDITABLE_STATUSES:
            raise RpcError("not_editable", "Este post não pode mais ser editado.")
        previous = {m["id"] for m in self.media_repo.for_post(post_id)}
        data = self._validate(p, post_id)
        self.posts.update_content(
            post_id, data["source"], data["html"], data["options"], data["note"], data["send_at"],
            data["delete_at"], data["targets"], data["media_ids"],
        )
        for mid in previous - set(data["media_ids"]):
            self.media.discard_unattached(mid)
        self.activity.log("info", "edited", f"Post #{post_id} atualizado.", post_id)
        self.wake()
        return self._changed(post_id)

    def cancel(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] != POST_SCHEDULED:
            raise RpcError("invalid_state", "Apenas posts agendados podem ser cancelados.")
        self.posts.set_status(post_id, POST_CANCELLED)
        self.posts.set_targets_status(post_id, "cancelled", only=(T_PENDING,))
        self.activity.log("warning", "cancelled", f"Post #{post_id} cancelado.", post_id)
        return self._changed(post_id)

    def cancel_deletion(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] in (POST_DELETED,):
            raise RpcError("invalid_state", "As mensagens já foram apagadas.")
        self.posts.set_delete_at(post_id, None)
        self.activity.log("info", "edited", f"Exclusão automática do post #{post_id} removida.", post_id)
        return self._changed(post_id)

    def set_deletion(self, post_id: int, p: dict[str, Any]) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in (POST_SENT, POST_PARTIAL, POST_SCHEDULED):
            raise RpcError("invalid_state", "Não é possível agendar exclusão neste estado.")
        delete_at = v.req_datetime(p, "deleteAt")
        if delete_at < utcnow():
            raise invalid("A data de exclusão já passou.", "deleteAt")
        self.posts.set_delete_at(post_id, to_iso(delete_at))
        self.activity.log("info", "edited", f"Exclusão do post #{post_id} agendada.", post_id)
        self.wake()
        return self._changed(post_id)

    def send_now(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in (POST_SCHEDULED, "missed", POST_CANCELLED):
            raise RpcError("invalid_state", "Este post não pode ser enviado agora.")
        now = to_iso(utcnow())
        assert now is not None
        if row["delete_at"] and row["delete_at"] <= now:
            self.posts.set_delete_at(post_id, None)
        self.posts.set_send_at(post_id, now)
        self.posts.set_status(post_id, POST_SCHEDULED)
        self.posts.set_targets_status(post_id, T_PENDING, only=("cancelled", "missed"))
        self.activity.log("info", "send_now", f"Envio imediato do post #{post_id} solicitado.", post_id)
        self.wake()
        return self._changed(post_id)

    def retry(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] not in (POST_FAILED, POST_PARTIAL):
            raise RpcError("invalid_state", "Só é possível tentar de novo posts com falha.")
        self.posts.set_targets_status(post_id, T_PENDING, only=(T_FAILED,))
        self.posts.set_send_at(post_id, to_iso(utcnow()) or "")
        self.posts.set_status(post_id, POST_SCHEDULED)
        self.activity.log("info", "retry", f"Nova tentativa do post #{post_id}.", post_id)
        self.wake()
        return self._changed(post_id)

    def remove(self, post_id: int) -> dict[str, Any]:
        row = self._get_row(post_id)
        if row["status"] == POST_SENDING:
            raise RpcError("invalid_state", "Aguarde o término do envio.")
        media_rows = self.posts.delete(post_id)
        self.media.remove_files(media_rows)
        self.activity.log("warning", "removed", f"Registro do post #{post_id} excluído do app.", None)
        self.emit("post.removed", {"id": post_id})
        return {"id": post_id}
