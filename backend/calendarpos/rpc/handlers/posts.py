# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""posts — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from ...timeutil import now_iso
from .. import validation as v

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def register(d: Dispatcher, ctx: Context) -> None:
    svc = ctx.post_service

    def pid(p: dict[str, Any]) -> int:
        return v.req_int(p, "id", min_v=1)

    async def list_posts(p: dict[str, Any]) -> Any:
        return svc.list(p)

    async def get(p: dict[str, Any]) -> Any:
        return svc.get(pid(p))

    async def create(p: dict[str, Any]) -> Any:
        draft_id = v.req_int(p, "draftId", min_v=1) if p.get("draftId") is not None else None
        post = svc.create(v.as_obj(p.get("post")))
        if draft_id is not None:
            ctx.draft_service.consume(draft_id)  # o rascunho virou post
        return post

    async def update(p: dict[str, Any]) -> Any:
        return svc.update(pid(p), v.as_obj(p.get("post")))

    async def cancel(p: dict[str, Any]) -> Any:
        return svc.cancel(pid(p))

    async def send_now(p: dict[str, Any]) -> Any:
        return svc.send_now(pid(p))

    async def retry(p: dict[str, Any]) -> Any:
        return svc.retry(pid(p))

    async def delete_now(p: dict[str, Any]) -> Any:
        post = await ctx.scheduler.delete_now(pid(p))
        return post

    async def set_deletion(p: dict[str, Any]) -> Any:
        return svc.set_deletion(pid(p), p)

    async def cancel_deletion(p: dict[str, Any]) -> Any:
        return svc.cancel_deletion(pid(p))

    async def remove(p: dict[str, Any]) -> Any:
        return svc.remove(pid(p))

    async def measure(p: dict[str, Any]) -> Any:
        return svc.preview_length(v.req_str(p, "html", min_len=0, max_len=64 * 1024, strip=False))

    async def stats(_: dict[str, Any]) -> Any:
        return ctx.posts.stats(now_iso())

    d.register("posts.list", list_posts)
    d.register("posts.get", get)
    d.register("posts.create", create)
    d.register("posts.update", update)
    d.register("posts.cancel", cancel)
    d.register("posts.sendNow", send_now)
    d.register("posts.retry", retry)
    d.register("posts.deleteNow", delete_now)
    d.register("posts.setDeletion", set_deletion)
    d.register("posts.cancelDeletion", cancel_deletion)
    d.register("posts.remove", remove)
    d.register("posts.measure", measure)
    d.register("posts.stats", stats)
