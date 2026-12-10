# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""emoji — emojis Premium dos pacotes da conta.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from ...i18n import _
from .. import validation as v
from ..errors import invalid

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def _doc_id(raw: Any, field: str) -> int:
    s = str(raw)
    if not s.isdigit() or len(s) > 20 or not 0 < int(s) < 2**63:
        raise invalid(_("Emoji inválido."), field)
    return int(s)


def register(d: Dispatcher, ctx: Context) -> None:
    svc = ctx.emoji

    async def packs(p: dict[str, Any]) -> Any:
        return await svc.packs(refresh=v.opt_bool(p or {}, "refresh", False))

    async def pack(p: dict[str, Any]) -> Any:
        return await svc.pack(_doc_id(p.get("id"), "id"))

    async def files(p: dict[str, Any]) -> Any:
        ids = v.req_list(p, "ids", max_len=200)
        return await svc.files([_doc_id(i, "ids") for i in ids])

    d.register("emoji.packs", packs)
    d.register("emoji.pack", pack)
    d.register("emoji.files", files)
