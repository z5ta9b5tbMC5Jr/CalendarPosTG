# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Modelos de post: copy + imagens prontas para usar quantas vezes quiser (anúncios, divulgação).

O modelo guarda cópias próprias das imagens: apagar o post de origem não afeta o modelo,
e cada uso gera novas cópias para o post (o modelo nunca é alterado ao publicar).

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import Any

from ..config import MAX_MEDIA_PER_POST, MAX_SOURCE_LENGTH, MAX_TARGETS_PER_POST, MAX_TEMPLATES
from ..i18n import _
from ..media.service import MediaService
from ..rpc import validation as v
from ..rpc.errors import RpcError, invalid, not_found
from ..storage.repositories import MediaRepo, TemplatesRepo


class TemplateService:
    def __init__(self, templates: TemplatesRepo, media_repo: MediaRepo, media: MediaService) -> None:
        self.templates = templates
        self.media_repo = media_repo
        self.media = media

    def list(self) -> list[dict[str, Any]]:
        return self.templates.list()

    def get(self, template_id: int) -> dict[str, Any]:
        t = self.templates.get(template_id)
        if t is None:
            raise not_found(_("Modelo"))
        return t

    @staticmethod
    def _name(p: dict[str, Any]) -> str:
        name = " ".join(v.req_str(p, "name", min_len=1, max_len=60).split())
        if not name:
            raise invalid(_("Dê um nome para o modelo."), "name")
        return name

    def save(self, p: dict[str, Any]) -> dict[str, Any]:
        template_id = v.req_int(p, "id", min_v=1) if p.get("id") is not None else None
        if template_id is not None:
            self.get(template_id)
        elif self.templates.count() >= MAX_TEMPLATES:
            raise RpcError("limit", _("Limite de {max} modelos atingido. Apague alguns antigos.", max=MAX_TEMPLATES))

        source = v.req_str(p, "source", min_len=0, max_len=MAX_SOURCE_LENGTH, strip=False)
        media_ids = v.media_id_list(p, "mediaIds", max_len=MAX_MEDIA_PER_POST) if p.get("mediaIds") else []
        if not source.strip() and not media_ids:
            raise invalid(_("O modelo precisa de um texto ou de uma imagem."), "source")
        raw_opts = v.as_obj(p.get("options") if p.get("options") is not None else {})
        topics = []
        for item in v.req_list(p, "topics", max_len=MAX_TARGETS_PER_POST) if p.get("topics") else []:
            item = v.as_obj(item)
            topics.append({
                "chatId": v.req_int(item, "chatId"),
                "topicId": v.req_int(item, "topicId", min_v=1),
                "topicTitle": v.req_str(item, "topicTitle", min_len=1, max_len=128),
            })
        data = {
            "name": self._name(p),
            "source": source,
            "options": {
                "silent": v.opt_bool(raw_opts, "silent", False),
                "disablePreview": v.opt_bool(raw_opts, "disablePreview", False),
                "pin": v.opt_bool(raw_opts, "pin", False),
            },
            "note": v.opt_str(p, "note", max_len=200),
            "targets": list(dict.fromkeys(v.int_list(p, "targets", max_len=MAX_TARGETS_PER_POST)))
            if p.get("targets") else [],
            "topics": topics,
        }
        # Imagens: o modelo fica com CÓPIAS (as originais seguem com o post/rascunho de origem).
        # Imagens que já são deste modelo são mantidas como estão.
        own = {m["id"] for m in self.media_repo.for_template(template_id)} if template_id else set()
        keep = template_id is not None and media_ids == [m["id"] for m in self.media_repo.for_template(template_id)]
        copies: list[str] | None = None
        if not keep:
            copies = []
            for mid in media_ids:
                if self.media_repo.get(mid) is None:
                    raise invalid(_("Uma das imagens não está mais disponível."), "mediaIds")
                copies.append(mid if mid in own else self.media.clone(mid)["id"])
        saved, removed = self.templates.save(template_id, data, copies)
        self.media.remove_files(removed)
        return self.get(saved)

    def rename(self, template_id: int, p: dict[str, Any]) -> dict[str, Any]:
        self.get(template_id)
        self.templates.rename(template_id, self._name(p))
        return self.get(template_id)

    def use(self, template_id: int) -> dict[str, Any]:
        """Prepara um post a partir do modelo: devolve o modelo com cópias novas das imagens."""
        t = self.get(template_id)
        media = [self.media.clone(m["id"]) for m in t["media"]]
        self.templates.mark_used(template_id)
        return {**self.get(template_id), "media": media}

    def remove(self, template_id: int) -> bool:
        self.get(template_id)
        self.media.remove_files(self.templates.delete(template_id))
        return True
