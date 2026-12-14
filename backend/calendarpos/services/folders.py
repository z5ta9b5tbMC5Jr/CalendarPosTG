# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Pastas de canais/grupos: organização local para disparar posts em vários chats de uma vez.

Ficam só no banco do app — nada é criado ou alterado na conta do Telegram.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from ..config import FOLDER_COLORS, MAX_CHATS_PER_FOLDER, MAX_FOLDERS
from ..i18n import _
from ..rpc import validation as v
from ..rpc.errors import RpcError, invalid, not_found
from ..storage.repositories import FoldersRepo


class FolderService:
    def __init__(self, folders: FoldersRepo) -> None:
        self.folders = folders
        # Avisado depois de cada mudança (o app espelha nas pastas compartilhadas das outras contas):
        # (pasta, chats adicionados, chats removidos)
        self.on_change: Callable[[dict[str, Any], list[int], list[int]], None] | None = None

    def _changed(self, before: dict[str, Any] | None, after: dict[str, Any]) -> None:
        if self.on_change is None or not after.get("shareKey"):
            return
        old = set(before["chatIds"]) if before else set()
        new = set(after["chatIds"])
        self.on_change(after, [c for c in after["chatIds"] if c not in old], [c for c in old if c not in new])

    def list(self) -> list[dict[str, Any]]:
        return self.folders.list()

    def _get(self, folder_id: int) -> dict[str, Any]:
        folder = self.folders.get(folder_id)
        if folder is None:
            raise not_found(_("Pasta"))
        return folder

    def save(self, p: dict[str, Any]) -> dict[str, Any]:
        folder_id = v.req_int(p, "id", min_v=1) if p.get("id") is not None else None
        before = self._get(folder_id) if folder_id is not None else None
        if before is None and self.folders.count() >= MAX_FOLDERS:
            raise RpcError("limit", _("Limite de {max} pastas atingido.", max=MAX_FOLDERS))

        name = " ".join(v.req_str(p, "name", min_len=1, max_len=40).split())
        if not name:
            raise invalid(_("Dê um nome para a pasta."), "name")
        if self.folders.name_taken(name, folder_id):
            raise invalid(_("Já existe uma pasta com esse nome."), "name")
        color = v.one_of(p, "color", FOLDER_COLORS, "violet")
        emoji = v.opt_str(p, "emoji", max_len=8)
        raw_ids = v.int_list(p, "chatIds", max_len=MAX_CHATS_PER_FOLDER) if p.get("chatIds") else []
        chat_ids = list(dict.fromkeys(raw_ids))

        saved = self.folders.save(folder_id, name, color, emoji or None, chat_ids)
        after = self._get(saved)
        self._changed(before, after)
        return after

    def set_member(self, p: dict[str, Any]) -> dict[str, Any]:
        folder_id = v.req_int(p, "folderId", min_v=1)
        folder = self._get(folder_id)
        chat_id = v.req_int(p, "chatId")
        member = v.opt_bool(p, "member", True)
        if member and chat_id not in folder["chatIds"] and len(folder["chatIds"]) >= MAX_CHATS_PER_FOLDER:
            raise RpcError("limit", _("Esta pasta já está cheia."))
        self.folders.set_member(folder_id, chat_id, member)
        after = self._get(folder_id)
        self._changed(folder, after)
        return after

    def reorder(self, p: dict[str, Any]) -> list[dict[str, Any]]:
        ids = v.int_list(p, "ids", max_len=MAX_FOLDERS)
        existing = {f["id"] for f in self.folders.list()}
        if set(ids) != existing or len(ids) != len(existing):
            raise invalid(_("A ordem enviada não corresponde às pastas existentes."), "ids")
        self.folders.reorder(ids)
        return self.folders.list()

    def remove(self, folder_id: int) -> bool:
        self._get(folder_id)
        self.folders.delete(folder_id)
        return True
