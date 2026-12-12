# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Estatísticas dos posts publicados (como a "Estatística de Mensagem" do Telegram).

Visão geral (qualquer destino): visualizações, compartilhamentos, reações e
comentários, lidos das próprias mensagens publicadas.

Detalhes (só canais em que a conta pode ver estatísticas): compartilhamentos
públicos x privados e o gráfico de visualizações. Essas consultas vão ao
servidor de estatísticas do canal (stats_dc), que pode ser outro datacenter.

Nada é gravado: os números são lidos na hora e ficam num cache curto em memória
para não repetir consultas (e não esbarrar no limite do Telegram).

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import TYPE_CHECKING, Any

from telethon.tl import functions
from telethon.tl import types as tl

from ..i18n import _
from ..rpc.errors import RpcError
from ..storage.repositories import T_DELETE_FAILED, T_SENT, ChatsRepo, PostsRepo
from ..timeutil import now_iso
from .errors import translate

if TYPE_CHECKING:
    from .service import TelegramService

log = logging.getLogger(__name__)

CACHE_TTL = 60  # s
FULL_TTL = 600  # s — permissões de estatística do canal mudam raramente
CONCURRENCY = 4
LIVE = (T_SENT, T_DELETE_FAILED)
MAX_POINTS = 400
SNAPSHOT_TIMEOUT = 20  # s — leitura das métricas finais antes de apagar


def _reaction_key(r: Any) -> dict[str, Any] | None:
    if isinstance(r, tl.ReactionEmoji):
        return {"emoji": r.emoticon, "customEmojiId": None}
    if isinstance(r, tl.ReactionCustomEmoji):
        return {"emoji": None, "customEmojiId": str(r.document_id)}
    if isinstance(r, tl.ReactionPaid):
        return {"emoji": "⭐", "customEmojiId": None}
    return None


def _graph_points(graph_json: str) -> list[list[float]]:
    """Converte o JSON de gráfico do Telegram em [[ms, visualizações], ...]."""
    try:
        data = json.loads(graph_json)
    except ValueError:
        return []
    cols = {c[0]: c[1:] for c in data.get("columns", []) if isinstance(c, list) and c}
    xs = cols.get("x") or []
    names = data.get("names") or {}
    # A série de visualizações costuma ser y0; procura pelo nome quando houver
    key = next((k for k, n in names.items() if isinstance(n, str) and "view" in n.lower()), "y0")
    ys = cols.get(key) or []
    pts = [[float(x), float(y)] for x, y in zip(xs, ys, strict=False) if isinstance(x, int | float)]
    if len(pts) > MAX_POINTS:
        step = len(pts) / MAX_POINTS
        pts = [pts[int(i * step)] for i in range(MAX_POINTS)]
    return pts


def _final_stats(t: Any) -> dict[str, Any] | None:
    raw = t["final_stats"] if "final_stats" in t.keys() else None
    if not raw:
        return None
    try:
        data = json.loads(raw)
    except (TypeError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def _archived(base: dict[str, Any], saved: dict[str, Any]) -> dict[str, Any]:
    """Destino já apagado: mostra as métricas finais guardadas antes da exclusão."""
    base.update(
        available=True,
        archived=True,
        capturedAt=saved.get("capturedAt"),
        views=saved.get("views"),
        forwards=saved.get("forwards"),
        replies=saved.get("replies"),
        reactions=int(saved.get("reactions") or 0),
        _reactions=[dict(r) for r in saved.get("reactionList") or []],
    )
    return base


class PostAnalyticsService:
    def __init__(self, telegram: TelegramService, posts: PostsRepo, chats: ChatsRepo) -> None:
        self.telegram = telegram
        self.posts = posts
        self.chats = chats
        self._cache: dict[int, tuple[float, dict[str, Any]]] = {}
        self._detail: dict[tuple[int, int], tuple[float, dict[str, Any]]] = {}
        self._full: dict[int, tuple[float, bool, int | None]] = {}
        self._sem = asyncio.Semaphore(CONCURRENCY)

    def clear(self) -> None:
        self._cache.clear()
        self._detail.clear()
        self._full.clear()

    # ----------------------------------------------------------------- visão geral
    async def overview(self, post_id: int, refresh: bool = False) -> dict[str, Any]:
        row = self.posts.get_row(post_id)
        if row is None:
            raise RpcError("not_found", _("Post não encontrado."))
        hit = self._cache.get(post_id)
        if hit and not refresh and time.monotonic() - hit[0] < CACHE_TTL:
            return hit[1]
        targets = [t for t in self.posts.target_rows(post_id) if t["message_ids"] and t["message_ids"] != "[]"]
        if any(t["status"] in LIVE for t in targets):
            self.telegram._require_ready()
        results = await asyncio.gather(*(self._target(t) for t in targets))

        totals = {"views": 0, "forwards": 0, "reactions": 0, "replies": 0}
        has_views = False
        reactions: dict[str, dict[str, Any]] = {}
        for r in results:
            if not r["available"]:
                continue
            if r["views"] is not None:
                has_views = True
                totals["views"] += r["views"]
            totals["forwards"] += r["forwards"] or 0
            totals["replies"] += r["replies"] or 0
            for rc in r.pop("_reactions"):
                key = rc["customEmojiId"] or rc["emoji"]
                agg = reactions.setdefault(key, {**rc, "count": 0})
                agg["count"] += rc["count"]
                totals["reactions"] += rc["count"]
        for r in results:
            r.pop("_reactions", None)

        data = {
            "postId": post_id,
            "fetchedAt": time.time(),
            "totals": {**totals, "views": totals["views"] if has_views else None},
            "reactions": sorted(reactions.values(), key=lambda x: -x["count"]),
            "targets": results,
        }
        self._cache[post_id] = (time.monotonic(), data)
        return data

    async def _target(self, t: Any) -> dict[str, Any]:
        chat = self.chats.get_row(t["chat_id"])
        ids = [int(i) for i in json.loads(t["message_ids"] or "[]")]
        base: dict[str, Any] = {
            "chatId": t["chat_id"],
            "chatTitle": chat["title"] if chat else t["chat_title"],
            "kind": chat["kind"] if chat else None,
            "messageId": ids[0] if ids else None,
            "status": t["status"],
            "sentAt": t["sent_at"],
            "available": False,
            "views": None,
            "forwards": None,
            "replies": None,
            "reactions": 0,
            "error": None,
            "archived": False,
            "capturedAt": None,
            "_reactions": [],
        }
        saved = _final_stats(t)
        if t["status"] not in LIVE:
            if saved:
                return _archived(base, saved)
            deleted = t["status"] == "deleted"
            base["error"] = _("Post apagado deste destino.") if deleted else _("Não publicado neste destino.")
            return base
        client = self.telegram._require_ready()
        try:
            peer = self.telegram._input_peer(t["chat_id"])
            async with self._sem:
                msgs = await client.get_messages(peer, ids=ids)
        except RpcError as err:
            base["error"] = err.message
            return base
        except Exception as exc:  # noqa: BLE001
            base["error"] = translate(exc).message
            return base
        msgs = [m for m in (msgs if isinstance(msgs, list) else [msgs]) if m is not None]
        if not msgs:
            if saved:
                return _archived(base, saved)
            base["error"] = _("A mensagem não existe mais (foi apagada no Telegram).")
            return base
        # Álbum: cada imagem é uma mensagem. Visualizações são iguais; o resto é somado.
        views = [m.views for m in msgs if m.views is not None]
        reacts: list[dict[str, Any]] = []
        for m in msgs:
            for rc in getattr(getattr(m, "reactions", None), "results", None) or []:
                key = _reaction_key(rc.reaction)
                if key:
                    reacts.append({**key, "count": int(rc.count)})
        replies = next((m.replies.replies for m in msgs if getattr(m, "replies", None)), None)
        base.update(
            available=True,
            views=max(views) if views else None,
            forwards=sum(m.forwards or 0 for m in msgs) if any(m.forwards is not None for m in msgs) else None,
            replies=replies,
            reactions=sum(r["count"] for r in reacts),
            _reactions=reacts,
        )
        return base

    async def snapshot(self, target: Any) -> dict[str, Any] | None:
        """Lê as métricas atuais de um destino para guardar antes de apagar a mensagem."""
        try:
            r = await asyncio.wait_for(self._target(target), timeout=SNAPSHOT_TIMEOUT)
        except Exception:  # noqa: BLE001 — sem métricas não impede a exclusão
            log.warning("Não foi possível ler as estatísticas finais do destino %s", target["id"])
            return None
        if not r["available"]:
            return None
        self._cache.clear()
        return {
            "views": r["views"],
            "forwards": r["forwards"],
            "replies": r["replies"],
            "reactions": r["reactions"],
            "reactionList": r["_reactions"],
            "capturedAt": now_iso(),
        }

    # ----------------------------------------------------------------- detalhes
    async def detail(self, post_id: int, chat_id: int, refresh: bool = False) -> dict[str, Any]:
        """Compartilhamentos públicos/privados e gráfico de visualizações de um destino."""
        key = (post_id, chat_id)
        hit = self._detail.get(key)
        if hit and not refresh and time.monotonic() - hit[0] < CACHE_TTL:
            return hit[1]
        client = self.telegram._require_ready()
        target = next((t for t in self.posts.target_rows(post_id) if t["chat_id"] == chat_id), None)
        chat = self.chats.get_row(chat_id)
        if target is None or chat is None:
            raise RpcError("not_found", _("Destino não encontrado neste post."))
        ids = json.loads(target["message_ids"] or "[]")
        out: dict[str, Any] = {
            "postId": post_id,
            "chatId": chat_id,
            "canViewStats": False,
            "publicForwards": None,
            "graph": [],
            "reason": None,
        }
        if chat["kind"] != "channel":
            out["reason"] = _("O Telegram só mostra estatísticas detalhadas de canais.")
        elif target["status"] not in LIVE or not ids:
            out["reason"] = _("Este post não está mais publicado neste canal.")
        else:
            peer = self.telegram._input_peer(chat_id)
            channel = tl.InputChannel(channel_id=peer.channel_id, access_hash=peer.access_hash)
            can, dc = await self._stats_access(client, channel)
            if not can:
                out["reason"] = _(
                    "O Telegram ainda não liberou estatísticas para este canal "
                    "(costuma exigir um número mínimo de inscritos e ser administrador)."
                )
            else:
                out["canViewStats"] = True
                msg_id = int(ids[0])
                try:
                    fwd = await self._stats_call(
                        client, dc, functions.stats.GetMessagePublicForwardsRequest(channel, msg_id, "", 1)
                    )
                    out["publicForwards"] = int(getattr(fwd, "count", 0) or 0)
                except Exception as exc:  # noqa: BLE001
                    log.info("Compartilhamentos públicos indisponíveis: %s", type(exc).__name__)
                try:
                    stats = await self._stats_call(
                        client, dc, functions.stats.GetMessageStatsRequest(channel, msg_id, dark=True)
                    )
                    out["graph"] = await self._graph(client, dc, stats.views_graph)
                except Exception as exc:  # noqa: BLE001
                    log.info("Gráfico indisponível: %s", type(exc).__name__)
                if out["publicForwards"] is None and not out["graph"]:
                    out["reason"] = _("O Telegram não retornou estatísticas deste post agora. Tente mais tarde.")
        self._detail[key] = (time.monotonic(), out)
        return out

    async def _stats_access(self, client: Any, channel: Any) -> tuple[bool, int | None]:
        cid = int(channel.channel_id)
        hit = self._full.get(cid)
        if hit and time.monotonic() - hit[0] < FULL_TTL:
            return hit[1], hit[2]
        try:
            full = await client(functions.channels.GetFullChannelRequest(channel))
        except Exception as exc:
            raise translate(exc) from exc
        fc = full.full_chat
        res = (bool(getattr(fc, "can_view_stats", False)), getattr(fc, "stats_dc", None))
        self._full[cid] = (time.monotonic(), *res)
        return res

    async def _stats_call(self, client: Any, dc: int | None, request: Any) -> Any:
        """Estatísticas ficam no datacenter do canal: usa uma conexão exportada se for outro."""
        if not dc or dc == client.session.dc_id:
            return await client(request)
        sender = await client._borrow_exported_sender(dc)
        try:
            return await client._call(sender, request)
        finally:
            await client._return_exported_sender(sender)

    async def _graph(self, client: Any, dc: int | None, graph: Any) -> list[list[float]]:
        for _attempt in range(2):
            if isinstance(graph, tl.StatsGraphAsync):
                graph = await self._stats_call(client, dc, functions.stats.LoadAsyncGraphRequest(graph.token))
                continue
            if isinstance(graph, tl.StatsGraph):
                return _graph_points(graph.json.data)
            break
        return []
