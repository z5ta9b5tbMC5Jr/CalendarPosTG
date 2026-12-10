# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""templates — modelos de post.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    svc = ctx.template_service

    def tid(p: dict[str, Any]) -> int:
        return v.req_int(p, "id", min_v=1)

    async def list_templates(p: dict[str, Any]) -> Any:
        return svc.list()

    async def save(p: dict[str, Any]) -> Any:
        return svc.save(v.as_obj(p.get("template")))

    async def rename(p: dict[str, Any]) -> Any:
        return svc.rename(tid(p), p)

    async def use(p: dict[str, Any]) -> Any:
        return svc.use(tid(p))

    async def remove(p: dict[str, Any]) -> Any:
        return svc.remove(tid(p))

    d.register("templates.list", list_templates)
    d.register("templates.save", save)
    d.register("templates.rename", rename)
    d.register("templates.use", use)
    d.register("templates.remove", remove)
