# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""posts — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import logging
from datetime import timedelta
from typing import TYPE_CHECKING, Any

from ...i18n import _
from ...timeutil import now_iso, parse_iso
from .. import validation as v
from ..errors import RpcError, not_found

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


log = logging.getLogger(__name__)

MAX_BULK = 500
BULK_ACTIONS = ("reschedule", "setDeletion", "cancelDeletion", "cancel", "sendNow", "retry", "deleteNow", "remove")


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

    async def bulk(p: dict[str, Any]) -> Any:
        """Mesma ação em vários posts. Cada post dá certo ou falha sozinho (nunca para no meio)."""
        ids = list(dict.fromkeys(v.int_list(p, "ids", min_len=1, max_len=MAX_BULK)))
        action = v.one_of(p, "action", BULK_ACTIONS)
        done: list[int] = []
        failed: list[dict[str, Any]] = []

        # Parâmetros validados uma vez, antes de mexer em qualquer post
        if action == "reschedule":
            mode = v.one_of(p, "mode", ("at", "shift", "stagger"))
            if mode == "shift":
                minutes = v.req_int(p, "minutes", min_v=-366 * 24 * 60, max_v=366 * 24 * 60)
            else:
                start = v.req_datetime(p, "sendAt")
                interval = v.req_int(p, "intervalMinutes", min_v=1, max_v=7 * 24 * 60) if mode == "stagger" else 0
        elif action == "setDeletion":
            hours = v.req_int(p, "afterHours", min_v=1, max_v=366 * 24) if p.get("afterHours") is not None else None
            if hours is None:
                v.req_datetime(p, "deleteAt")

        for i, post_id in enumerate(ids):
            try:
                if action == "reschedule":
                    if mode == "shift":
                        row = ctx.posts.get_row(post_id)
                        if row is None:
                            raise not_found(_("Post"))
                        svc.reschedule(post_id, parse_iso(row["send_at"]) + timedelta(minutes=minutes))
                    else:
                        svc.reschedule(post_id, start + timedelta(minutes=interval * i))
                elif action == "setDeletion":
                    if hours is not None:
                        svc.deletion_after(post_id, hours)
                    else:
                        svc.set_deletion(post_id, p)
                elif action == "cancelDeletion":
                    svc.cancel_deletion(post_id)
                elif action == "cancel":
                    svc.cancel(post_id)
                elif action == "sendNow":
                    svc.send_now(post_id)
                elif action == "retry":
                    svc.retry(post_id)
                elif action == "deleteNow":
                    await ctx.scheduler.delete_now(post_id)
                elif action == "remove":
                    svc.remove(post_id)
                done.append(post_id)
            except RpcError as err:
                failed.append({"id": post_id, "error": err.message})
            except Exception:  # noqa: BLE001 — um post com problema não interrompe os outros
                log.exception("Falha na ação em lote %s do post %s", action, post_id)
                failed.append({"id": post_id, "error": _("Erro inesperado ao processar este post.")})
        return {"done": done, "failed": failed}

    async def measure(p: dict[str, Any]) -> Any:
        return svc.preview_length(v.req_str(p, "html", min_len=0, max_len=64 * 1024, strip=False))

    async def stats(_p: dict[str, Any]) -> Any:
        return ctx.posts.stats(now_iso())

    async def analytics(p: dict[str, Any]) -> Any:
        return await ctx.analytics.overview(pid(p), refresh=v.opt_bool(p, "refresh", False))

    async def analytics_detail(p: dict[str, Any]) -> Any:
        return await ctx.analytics.detail(pid(p), v.req_int(p, "chatId"), refresh=v.opt_bool(p, "refresh", False))

    d.register("posts.list", list_posts)
    d.register("posts.analytics", analytics)
    d.register("posts.analyticsDetail", analytics_detail)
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
    d.register("posts.bulk", bulk)
    d.register("posts.measure", measure)
    d.register("posts.stats", stats)
