# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Rascunhos: vários, persistentes no SQLite e recuperáveis após fechar o app.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import Any

from ..config import MAX_DRAFTS, MAX_MEDIA_PER_POST, MAX_SOURCE_LENGTH, MAX_TARGETS_PER_POST
from ..i18n import _
from ..media.service import MediaService
from ..rpc import validation as v
from ..rpc.errors import RpcError, invalid, not_found
from ..storage.repositories import DraftsRepo, MediaRepo
from ..timeutil import to_iso


class DraftService:
    def __init__(self, drafts: DraftsRepo, media_repo: MediaRepo, media: MediaService) -> None:
        self.drafts = drafts
        self.media_repo = media_repo
        self.media = media

    # ------------------------------------------------------------- validação
    @staticmethod
    def _schedule(raw: Any) -> dict[str, Any]:
        """Estado do agendamento no compositor (tudo opcional; validado só no formato)."""
        s = v.as_obj(raw if raw is not None else {})
        send_at = v.opt_datetime(s, "sendAt")
        delete_at = v.opt_datetime(s, "deleteAt")
        timings = []
        for item in v.req_list(s, "targets", max_len=MAX_TARGETS_PER_POST) if s.get("targets") else []:
            item = v.as_obj(item)
            timings.append({
                "chatId": v.req_int(item, "chatId"),
                "sendAt": to_iso(v.opt_datetime(item, "sendAt")),
                "deleteMode": v.one_of(item, "deleteMode", ("default", "none", "at"), "default"),
                "deleteAt": to_iso(v.opt_datetime(item, "deleteAt")),
            })
        topics = []
        for item in v.req_list(s, "topics", max_len=MAX_TARGETS_PER_POST) if s.get("topics") else []:
            item = v.as_obj(item)
            topics.append({
                "chatId": v.req_int(item, "chatId"),
                "topicId": v.req_int(item, "topicId", min_v=1),
                "topicTitle": v.req_str(item, "topicTitle", min_len=1, max_len=128),
            })
        return {
            "mode": v.one_of(s, "mode", ("at", "now"), "at"),
            "sendAt": to_iso(send_at),
            "deleteOn": v.opt_bool(s, "deleteOn", False),
            "deleteMode": v.one_of(s, "deleteMode", ("after", "at"), "after"),
            "deleteAfterHours": v.opt_int(s, "deleteAfterHours", 24, min_v=1, max_v=24 * 366),
            "deleteAt": to_iso(delete_at),
            # Horário por destino (opcional)
            "perTarget": v.opt_bool(s, "perTarget", False),
            "targets": timings,
            # Tópico escolhido para cada grupo com tópicos
            "topics": topics,
        }

    def _validate(self, p: dict[str, Any], draft_id: int | None) -> dict[str, Any]:
        p = {"targets": [], "mediaIds": [], **p}  # rascunho pode estar incompleto
        source = v.req_str(p, "source", min_len=0, max_len=MAX_SOURCE_LENGTH, strip=False)
        note = v.opt_str(p, "note", max_len=200)
        targets = list(dict.fromkeys(v.int_list(p, "targets", max_len=MAX_TARGETS_PER_POST)))
        media_ids = v.media_id_list(p, "mediaIds", max_len=MAX_MEDIA_PER_POST)
        for mid in media_ids:
            row = self.media_repo.get(mid)
            if row is None or row["post_id"] is not None or row["template_id"] is not None:
                raise invalid(_("Uma das imagens não está mais disponível."), "mediaIds")
            if row["draft_id"] is not None and row["draft_id"] != draft_id:
                raise invalid(_("Uma das imagens pertence a outro rascunho."), "mediaIds")
        raw_opts = v.as_obj(p.get("options") if p.get("options") is not None else {})
        options = {
            "silent": v.opt_bool(raw_opts, "silent", False),
            "disablePreview": v.opt_bool(raw_opts, "disablePreview", False),
            "pin": v.opt_bool(raw_opts, "pin", False),
        }
        return {
            "source": source,
            "note": note,
            "targets": targets,
            "media_ids": media_ids,
            "options": options,
            "schedule": self._schedule(p.get("schedule")),
        }

    # ------------------------------------------------------------- operações
    def list(self) -> list[dict[str, Any]]:
        return self.drafts.list()

    def get(self, draft_id: int) -> dict[str, Any]:
        draft = self.drafts.get(draft_id)
        if draft is None:
            raise not_found(_("Rascunho"))
        return draft

    def save(self, p: dict[str, Any]) -> dict[str, Any]:
        draft_id = p.get("id")
        if draft_id is not None:
            draft_id = v.req_int(p, "id", min_v=1)
            if self.drafts.get_row(draft_id) is None:
                raise not_found(_("Rascunho"))
        elif self.drafts.count() >= MAX_DRAFTS:
            raise RpcError("limit", _("Limite de {max} rascunhos atingido. Apague alguns antigos.", max=MAX_DRAFTS))

        data = self._validate(p, draft_id)
        previous = {m["id"] for m in self.media_repo.for_draft(draft_id)} if draft_id else set()
        draft_id = self.drafts.save(
            draft_id, data["source"], data["targets"], data["options"], data["schedule"], data["note"],
            data["media_ids"],
        )
        # Imagens removidas do rascunho viram órfãs: apaga os arquivos já
        for mid in previous - set(data["media_ids"]):
            self.media.discard_unattached(mid)
        return self.get(draft_id)

    def remove(self, draft_id: int) -> bool:
        if self.drafts.get_row(draft_id) is None:
            raise not_found(_("Rascunho"))
        self.media.remove_files(self.drafts.delete(draft_id))
        return True

    def consume(self, draft_id: int) -> None:
        """Chamado quando o rascunho vira post: some da lista; mídias usadas pelo post são mantidas."""
        if self.drafts.get_row(draft_id) is not None:
            self.media.remove_files(self.drafts.delete(draft_id))
