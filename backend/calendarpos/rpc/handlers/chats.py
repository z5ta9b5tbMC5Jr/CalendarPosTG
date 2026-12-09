# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""chats — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    async def list_chats(p: dict[str, Any]) -> Any:
        if v.opt_bool(p, "refresh", False) or not ctx.chats.list():
            if ctx.telegram.ready:
                ctx.chats.replace_all(await ctx.telegram.fetch_chats())
        return ctx.chats.list()

    async def set_favorite(p: dict[str, Any]) -> Any:
        chat_id = v.req_int(p, "id")
        ctx.chats.set_favorite(chat_id, v.opt_bool(p, "favorite", True))
        return ctx.chats.list()

    async def avatar(p: dict[str, Any]) -> Any:
        return await ctx.telegram.avatar(v.req_int(p, "id"))

    d.register("chats.list", list_chats)
    d.register("chats.setFavorite", set_favorite)
    d.register("chats.avatar", avatar)
