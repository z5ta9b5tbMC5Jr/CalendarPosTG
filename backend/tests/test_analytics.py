# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Estatísticas dos posts publicados.

Desenvolvido por: Bypass-dev
"""

import asyncio
import json
from types import SimpleNamespace as NS

from telethon.tl import types as tl

from calendarpos.rpc.errors import RpcError
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import ChatsRepo, MediaRepo, PostsRepo
from calendarpos.telegram.analytics import PostAnalyticsService, _graph_points


def _msg(views, forwards, reactions=(), replies=None):
    results = [tl.ReactionCount(reaction=r, count=c) for r, c in reactions]
    return NS(views=views, forwards=forwards,
              reactions=NS(results=results) if results else None,
              replies=NS(replies=replies) if replies is not None else None)


class FakeTelegram:
    def __init__(self, messages):
        self.messages = messages  # (chat_id, msg_id) -> mensagem
        self.calls = 0

    def _require_ready(self):
        return self

    def _input_peer(self, chat_id):
        return chat_id

    async def get_messages(self, peer, ids):
        self.calls += 1
        return [self.messages.get((peer, i)) for i in ids]


def _env(tmp_path, messages):
    db = Database(tmp_path / "db.sqlite")
    chats, posts = ChatsRepo(db), PostsRepo(db, MediaRepo(db))
    chats.replace_all([
        {"id": -1, "raw_id": 1, "access_hash": 1, "kind": "channel", "title": "Canal", "username": None, "members": 9},
        {"id": -2, "raw_id": 2, "access_hash": 1, "kind": "megagroup", "title": "Grupo", "username": None,
         "members": 9},
    ])
    pid = posts.create("x", "x", {}, None, [(-1, "Canal", "2030-01-01T00:00:00Z", None, None, None),
                                            (-2, "Grupo", "2030-01-01T00:00:00Z", None, None, None)], [])
    for t in posts.target_rows(pid):
        posts.mark_target_sent(t["id"], [10, 11] if t["chat_id"] == -1 else [20])
    tg = FakeTelegram(messages)
    return db, PostAnalyticsService(tg, posts, chats), pid, tg


def test_overview_sums_destinations_and_album(tmp_path):
    fire, heart = tl.ReactionEmoji("🔥"), tl.ReactionEmoji("❤")
    custom = tl.ReactionCustomEmoji(document_id=5368324170671202286)
    db, svc, pid, tg = _env(tmp_path, {
        # Álbum no canal: mesmas visualizações em cada imagem; o resto é somado
        (-1, 10): _msg(133, 2, [(fire, 3), (custom, 1)], replies=4),
        (-1, 11): _msg(133, 1, [(fire, 1)]),
        # Grupo: sem contador de visualizações
        (-2, 20): _msg(None, None, [(heart, 2)]),
    })
    data = asyncio.run(svc.overview(pid))
    assert data["totals"] == {"views": 133, "forwards": 3, "reactions": 7, "replies": 4}
    by_chat = {t["chatId"]: t for t in data["targets"]}
    assert by_chat[-1]["views"] == 133 and by_chat[-1]["reactions"] == 5
    assert by_chat[-2]["views"] is None and by_chat[-2]["available"]
    top = data["reactions"][0]
    assert top["emoji"] == "🔥" and top["count"] == 4
    assert any(r["customEmojiId"] == "5368324170671202286" for r in data["reactions"])  # id como texto
    # Cache curto: não consulta o Telegram de novo
    asyncio.run(svc.overview(pid))
    assert tg.calls == 2
    asyncio.run(svc.overview(pid, refresh=True))
    assert tg.calls == 4
    db.close()


def test_deleted_message_is_reported(tmp_path):
    db, svc, pid, _ = _env(tmp_path, {(-2, 20): _msg(None, 0)})
    data = asyncio.run(svc.overview(pid))
    canal = next(t for t in data["targets"] if t["chatId"] == -1)
    assert not canal["available"] and "apagada" in canal["error"]
    db.close()


def test_unknown_post(tmp_path):
    db, svc, _, _ = _env(tmp_path, {})
    try:
        asyncio.run(svc.overview(999))
        raise AssertionError("devia falhar")
    except RpcError as err:
        assert err.code == "not_found"
    db.close()


def test_graph_points():
    raw = json.dumps({"columns": [["x", 1000, 2000, 3000], ["y0", 5, 9, 12], ["y1", 0, 1, 1]],
                      "names": {"y0": "Views", "y1": "Shares"}})
    assert _graph_points(raw) == [[1000.0, 5.0], [2000.0, 9.0], [3000.0, 12.0]]
    assert _graph_points("não é json") == []


def test_final_stats_survive_deletion(tmp_path):
    """Antes de apagar, as métricas são guardadas; depois a tela mostra os números finais."""
    fire = tl.ReactionEmoji("🔥")
    db, svc, pid, tg = _env(tmp_path, {
        (-1, 10): _msg(500, 7, [(fire, 3)], replies=2),
        (-1, 11): _msg(500, 1),
        (-2, 20): _msg(None, None),
    })
    posts = svc.posts
    canal = next(t for t in posts.target_rows(pid) if t["chat_id"] == -1)
    saved = asyncio.run(svc.snapshot(canal))
    assert saved["views"] == 500 and saved["forwards"] == 8 and saved["reactions"] == 3
    posts.save_target_stats(canal["id"], saved)
    posts.mark_target_deleted(canal["id"])
    tg.messages.clear()  # no Telegram a mensagem não existe mais

    data = asyncio.run(svc.overview(pid, refresh=True))
    row = next(t for t in data["targets"] if t["chatId"] == -1)
    assert row["available"] and row["archived"] and row["capturedAt"]
    assert row["views"] == 500 and row["replies"] == 2
    assert data["totals"]["views"] == 500 and data["totals"]["reactions"] == 3
    assert data["reactions"][0]["emoji"] == "🔥"
    db.close()


def test_snapshot_failure_returns_none(tmp_path):
    db, svc, pid, _ = _env(tmp_path, {})  # mensagens já sumiram
    canal = next(t for t in svc.posts.target_rows(pid) if t["chat_id"] == -1)
    assert asyncio.run(svc.snapshot(canal)) is None
    db.close()
