# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Pastas compartilhadas entre as contas do app.

Compartilhar uma pasta cria (ou vincula) uma pasta igual nas outras contas escolhidas. As cópias
ficam ligadas pela mesma chave: mudar nome, cor, ícone ou canais/grupos numa delas repete a
mudança nas outras. Cada conta só recebe os destinos que ela também tem (o Telegram não deixa
publicar onde a conta não está), então as pastas podem ter tamanhos diferentes entre as contas.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Callable
from typing import TYPE_CHECKING, Any

from ..config import MAX_CHATS_PER_FOLDER, MAX_FOLDERS
from ..i18n import _
from ..rpc.errors import RpcError, invalid, not_found

if TYPE_CHECKING:
    from ..app import Context

log = logging.getLogger(__name__)

MAX_MISSING_LISTED = 200


def _chat_ids(ctx: Context) -> set[int]:
    return {int(r["id"]) for r in ctx.db.all("SELECT id FROM chats")}


class FolderSharing:
    """Opera sobre os contextos de todas as contas abertas no app."""

    def __init__(self, contexts: dict[int, Context], label: Callable[[int], str]) -> None:
        self.contexts = contexts
        self.label = label
        self._syncing = False

    def attach(self, slot: int, ctx: Context) -> None:
        ctx.folder_service.on_change = lambda folder, added, removed: self._mirror(slot, folder, added, removed)

    # ----------------------------------------------------------------- consulta
    def _source(self, slot: int, folder_id: int) -> tuple[Context, dict[str, Any]]:
        ctx = self.contexts[slot]
        folder = ctx.folders.get(folder_id)
        if folder is None:
            raise not_found(_("Pasta"))
        return ctx, folder

    def info(self, slot: int, folder_id: int) -> dict[str, Any]:
        """Para cada outra conta: quantos destinos da pasta ela também tem e quais faltam."""
        ctx, folder = self._source(slot, folder_id)
        titles = {int(r["id"]): r["title"] for r in ctx.db.all("SELECT id, title FROM chats")}
        accounts = []
        for other, octx in self.contexts.items():
            if other == slot:
                continue
            known = _chat_ids(octx)
            have = [c for c in folder["chatIds"] if c in known]
            missing = [c for c in folder["chatIds"] if c not in known]
            linked = octx.folders.by_share_key(folder["shareKey"]) if folder["shareKey"] else None
            same_name = None if linked else octx.folders.by_name(folder["name"])
            accounts.append({
                "id": other,
                "user": octx.telegram.user,
                "label": self.label(other),
                "connected": octx.telegram.status()["state"] == "ready",
                "synced": bool(known),
                "available": len(have),
                "missing": [
                    {"id": c, "title": titles.get(c) or _("Sem título")} for c in missing[:MAX_MISSING_LISTED]
                ],
                "missingCount": len(missing),
                "shared": linked is not None,
                "replaces": same_name["name"] if same_name else None,
            })
        return {"folderId": folder_id, "total": len(folder["chatIds"]), "shared": bool(folder["shareKey"]),
                "accounts": accounts}

    # ----------------------------------------------------------------- compartilhar
    def share(self, slot: int, folder_id: int, targets: list[int]) -> dict[str, Any]:
        ctx, folder = self._source(slot, folder_id)
        targets = [t for t in dict.fromkeys(targets) if t != slot]
        if not targets:
            raise invalid(_("Escolha pelo menos uma conta."), "accounts")
        for t in targets:
            if t not in self.contexts:
                raise not_found(_("Conta"))
        key = folder["shareKey"] or uuid.uuid4().hex
        if not folder["shareKey"]:
            ctx.folders.set_share_key(folder_id, key)
        result = []
        for t in targets:
            octx = self.contexts[t]
            known = _chat_ids(octx)
            have = [c for c in folder["chatIds"] if c in known]
            # Já ligada > pasta com o mesmo nome (passa a ser a mesma) > nova
            existing = octx.folders.by_share_key(key) or octx.folders.by_name(folder["name"])
            if existing is None and octx.folders.count() >= MAX_FOLDERS:
                raise RpcError(
                    "limit", _("A conta {name} já tem o limite de {max} pastas.", name=self.label(t), max=MAX_FOLDERS)
                )
            ids = have
            if existing is not None:
                # Mantém o que a outra conta já tinha na pasta e acrescenta o que ela também tem
                ids = list(dict.fromkeys([*existing["chatIds"], *have]))[:MAX_CHATS_PER_FOLDER]
            new_id = octx.folders.save(
                existing["id"] if existing else None, folder["name"], folder["color"], folder["emoji"], ids
            )
            octx.folders.set_share_key(new_id, key)
            octx.emit("folders.changed", None)
            result.append({"id": t, "added": len(have), "missing": len(folder["chatIds"]) - len(have)})
        log.info("Pasta %s compartilhada com as contas %s", folder_id, targets)
        return {"folder": ctx.folders.get(folder_id), "accounts": result}

    def unshare(self, slot: int, folder_id: int) -> dict[str, Any]:
        """Desfaz o vínculo em todas as contas; cada uma continua com a sua pasta, independente."""
        ctx, folder = self._source(slot, folder_id)
        key = folder["shareKey"]
        if key:
            for octx in self.contexts.values():
                linked = octx.folders.by_share_key(key)
                if linked:
                    octx.folders.set_share_key(linked["id"], None)
                    if octx is not ctx:
                        octx.emit("folders.changed", None)
        return ctx.folders.get(folder_id)  # type: ignore[return-value]

    # ----------------------------------------------------------------- espelhamento
    def _mirror(self, slot: int, folder: dict[str, Any], added: list[int], removed: list[int]) -> None:
        """Repete a mudança nas pastas ligadas das outras contas (só destinos que cada uma tem)."""
        if self._syncing:
            return
        self._syncing = True
        try:
            for other, octx in self.contexts.items():
                if other == slot:
                    continue
                linked = octx.folders.by_share_key(folder["shareKey"])
                if linked is None:
                    continue
                known = _chat_ids(octx)
                ids = [c for c in linked["chatIds"] if c not in removed]
                ids += [c for c in added if c in known and c not in ids]
                name = folder["name"]
                clash = octx.folders.by_name(name)
                if clash and clash["id"] != linked["id"]:
                    name = linked["name"]  # outra pasta já usa esse nome nessa conta: mantém o antigo
                octx.folders.save(linked["id"], name, folder["color"], folder["emoji"], ids[:MAX_CHATS_PER_FOLDER])
                octx.emit("folders.changed", None)
        except Exception:  # noqa: BLE001 — falha ao espelhar não desfaz a mudança feita na conta aberta
            log.exception("Falha ao espelhar a pasta compartilhada %s", folder.get("id"))
        finally:
            self._syncing = False
