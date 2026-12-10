# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Números por destino (fila, publicados, último e próximo envio).

Desenvolvido por: Bypass-dev
"""

from calendarpos.storage.database import Database
from calendarpos.storage.repositories import POST_CANCELLED, ChatsRepo, MediaRepo, PostsRepo


def test_stats_per_chat(tmp_path):
    db = Database(tmp_path / "db.sqlite")
    chats, posts = ChatsRepo(db), PostsRepo(db, MediaRepo(db))

    def post(*targets):
        return posts.create("x", "x", {}, None, [(cid, f"C{cid}", at, None, None, None) for cid, at in targets], [])

    a = post((-1, "2030-01-02T10:00:00Z"), (-2, "2030-01-01T09:00:00Z"))
    post((-1, "2030-01-01T08:00:00Z"))
    c = post((-1, "2030-01-05T08:00:00Z"))
    posts.set_status(c, POST_CANCELLED)  # cancelado não conta na fila
    # O destino -2 do primeiro post já saiu
    t2 = next(t for t in posts.target_rows(a) if t["chat_id"] == -2)
    posts.mark_target_sent(t2["id"], [55])

    got = {s["chatId"]: s for s in chats.stats()}
    assert got[-1]["scheduled"] == 2 and got[-1]["published"] == 0
    assert got[-1]["nextSendAt"] == "2030-01-01T08:00:00Z"
    assert got[-2]["scheduled"] == 0 and got[-2]["published"] == 1 and got[-2]["lastSentAt"]
    db.close()
