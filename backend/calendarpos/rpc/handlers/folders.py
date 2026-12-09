# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""folders — pastas locais de canais/grupos.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    svc = ctx.folder_service

    async def list_folders(p: dict[str, Any]) -> Any:
        return svc.list()

    async def save(p: dict[str, Any]) -> Any:
        return svc.save(v.as_obj(p.get("folder")))

    async def set_member(p: dict[str, Any]) -> Any:
        return svc.set_member(p)

    async def reorder(p: dict[str, Any]) -> Any:
        return svc.reorder(p)

    async def remove(p: dict[str, Any]) -> Any:
        return svc.remove(v.req_int(p, "id", min_v=1))

    d.register("folders.list", list_folders)
    d.register("folders.save", save)
    d.register("folders.setMember", set_member)
    d.register("folders.reorder", reorder)
    d.register("folders.remove", remove)
