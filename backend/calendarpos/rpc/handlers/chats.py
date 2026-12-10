# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""chats — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from ...i18n import _
from .. import validation as v
from ..errors import invalid, not_found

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

    async def topics(p: dict[str, Any]) -> Any:
        return await ctx.telegram.fetch_topics(v.req_int(p, "id"))

    async def set_default_topic(p: dict[str, Any]) -> Any:
        chat_id = v.req_int(p, "id")
        row = ctx.chats.get_row(chat_id)
        if row is None:
            raise not_found(_("Grupo"))
        if not row["forum"]:
            raise invalid(_("Este grupo não usa tópicos."), "id")
        topic_id = v.req_int(p, "topicId", min_v=1) if p.get("topicId") is not None else None
        title = v.req_str(p, "topicTitle", min_len=1, max_len=128) if topic_id is not None else None
        ctx.chats.set_default_topic(chat_id, topic_id, title)
        return ctx.chats.list()

    async def stats(_p: dict[str, Any]) -> Any:
        return ctx.chats.stats()

    d.register("chats.list", list_chats)
    d.register("chats.stats", stats)
    d.register("chats.topics", topics)
    d.register("chats.setDefaultTopic", set_default_topic)
    d.register("chats.setFavorite", set_favorite)
    d.register("chats.avatar", avatar)
