# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""drafts — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    svc = ctx.draft_service

    async def list_drafts(p: dict[str, Any]) -> Any:
        return svc.list()

    async def get(p: dict[str, Any]) -> Any:
        return svc.get(v.req_int(p, "id", min_v=1))

    async def save(p: dict[str, Any]) -> Any:
        return svc.save(v.as_obj(p.get("draft")))

    async def remove(p: dict[str, Any]) -> Any:
        return svc.remove(v.req_int(p, "id", min_v=1))

    d.register("drafts.list", list_drafts)
    d.register("drafts.get", get)
    d.register("drafts.save", save)
    d.register("drafts.remove", remove)
