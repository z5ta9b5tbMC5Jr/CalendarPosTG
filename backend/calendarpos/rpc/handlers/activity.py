# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""activity — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    async def list_(p: dict[str, Any]) -> Any:
        before = p.get("before")
        return ctx.activity_repo.list(
            limit=v.opt_int(p, "limit", 100, min_v=1, max_v=500),
            before_id=v.req_int(p, "before", min_v=1) if before is not None else None,
        )

    async def clear(_p: dict[str, Any]) -> Any:
        ctx.activity_repo.clear()
        return True

    d.register("activity.list", list_)
    d.register("activity.clear", clear)
