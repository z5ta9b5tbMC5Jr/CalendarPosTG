# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""media — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, Any

from ...config import MAX_MEDIA_PER_POST
from ...i18n import _
from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    async def import_files(p: dict[str, Any]) -> Any:
        # Só o processo principal do Electron chama este método (com caminhos
        # vindos do diálogo nativo ou de drag-and-drop); a interface não o
        # acessa diretamente — ver allowlist em desktop/src/main/ipc.
        paths = v.req_list(p, "paths", min_len=1, max_len=MAX_MEDIA_PER_POST)
        out: list[dict[str, Any]] = []
        errors: list[str] = []
        for raw in paths:
            if not isinstance(raw, str) or len(raw) > 4096:
                errors.append(_("Caminho inválido."))
                continue
            try:
                # Processamento de imagem é CPU-bound: roda fora do event loop
                out.append(await asyncio.to_thread(ctx.media.import_file, raw))
            except Exception as exc:  # noqa: BLE001
                errors.append(getattr(exc, "message", None) or _("Falha ao importar imagem."))
        return {"items": out, "errors": errors}

    async def thumb(p: dict[str, Any]) -> Any:
        return ctx.media.thumb(v.media_id_list({"ids": [p.get("id")]}, "ids", max_len=1)[0])

    async def clone(p: dict[str, Any]) -> Any:
        ids = v.media_id_list(p, "ids", max_len=MAX_MEDIA_PER_POST)
        return [ctx.media.clone(i) for i in ids]

    async def discard(p: dict[str, Any]) -> Any:
        for mid in v.media_id_list(p, "ids", max_len=MAX_MEDIA_PER_POST):
            ctx.media.discard_unattached(mid)
        return True

    d.register("media.import", import_files)
    d.register("media.thumb", thumb)
    d.register("media.clone", clone)
    d.register("media.discard", discard)
