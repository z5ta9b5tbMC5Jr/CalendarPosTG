# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Grupos com tópicos: tópico obrigatório, tópico padrão e envio para o tópico certo.

Desenvolvido por: Bypass-dev
"""

import asyncio
import sqlite3
from datetime import timedelta

import pytest

from calendarpos.config import Paths
from calendarpos.media.service import MediaService
from calendarpos.rpc.errors import RpcError
from calendarpos.scheduler import engine as engine_mod
from calendarpos.scheduler.engine import Scheduler
from calendarpos.services.activity import ActivityService
from calendarpos.services.drafts import DraftService
from calendarpos.services.posts import PostService
from calendarpos.storage import database
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import ActivityRepo, ChatsRepo, DraftsRepo, MediaRepo, PostsRepo, SettingsRepo
from calendarpos.timeutil import to_iso, utcnow

CANAL, FORUM = -1001, -1002


class FakeTelegram:
    ready = True

    def __init__(self) -> None:
        self.sent: list[tuple[int, int | None]] = []

    async def send_post(self, chat_id, html, media_paths, options, topic_id=None):
        self.sent.append((chat_id, topic_id))
        return [len(self.sent)]

    async def delete_messages(self, chat_id, ids):
        return None

    async def reconnect_if_needed(self):
        return None


def chat(cid, i, forum):
    return {"id": cid, "raw_id": i, "access_hash": 9, "kind": "megagroup" if forum else "channel",
            "title": f"Chat {i}", "username": None, "members": 1, "forum": forum}


@pytest.fixture()
def env(tmp_path, monkeypatch):
    monkeypatch.setattr(engine_mod, "DELAY_BETWEEN_TARGETS_SECONDS", 0)
    paths = Paths(tmp_path)
    paths.ensure()
    db = Database(paths.database)
    media_repo = MediaRepo(db)
    emit = lambda e, d: None  # noqa: E731
    settings = SettingsRepo(db)
    activity = ActivityService(ActivityRepo(db), settings, emit)
    chats = ChatsRepo(db)
    chats.replace_all([chat(CANAL, 1, False), chat(FORUM, 2, True)])
    media = MediaService(media_repo, paths)
    posts = PostsRepo(db, media_repo)
    svc = PostService(posts, chats, media_repo, media, activity, emit, lambda: None, lambda: False)
    tg = FakeTelegram()
    sched = Scheduler(posts, media_repo, media, tg, activity, settings, emit)  # type: ignore[arg-type]
    drafts = DraftService(DraftsRepo(db, media_repo), media_repo, media)
    yield {"svc": svc, "chats": chats, "tg": tg, "sched": sched, "drafts": drafts, "db": db}
    db.close()


def payload(**kw):
    base = {"source": "oi", "html": "oi", "targets": [CANAL, FORUM], "mediaIds": [],
            "sendAt": to_iso(utcnow() + timedelta(minutes=-1)), "deleteAt": None, "options": {}}
    base.update(kw)
    return base


def test_forum_flag_and_default_topic(env):
    chats = {c["id"]: c for c in env["chats"].list()}
    assert chats[FORUM]["forum"] is True and chats[CANAL]["forum"] is False
    env["chats"].set_default_topic(FORUM, 7, "Avisos")
    # Sincronizar de novo não perde o tópico padrão
    env["chats"].replace_all([chat(CANAL, 1, False), chat(FORUM, 2, True)])
    forum = next(c for c in env["chats"].list() if c["id"] == FORUM)
    assert (forum["defaultTopicId"], forum["defaultTopicTitle"]) == (7, "Avisos")


def test_topic_is_required_for_forum_groups(env):
    with pytest.raises(RpcError) as err:
        env["svc"].create(payload())
    assert "tópico" in err.value.message


def test_post_goes_to_chosen_topic(env):
    post = env["svc"].create(payload(topics=[
        {"chatId": FORUM, "topicId": 7, "topicTitle": "Avisos"},
        {"chatId": CANAL, "topicId": 3, "topicTitle": "ignorado"},  # canal não tem tópicos
    ]))
    t = {x["chatId"]: x for x in post["targets"]}
    assert (t[FORUM]["topicId"], t[FORUM]["topicTitle"]) == (7, "Avisos")
    assert t[CANAL]["topicId"] is None
    asyncio.run(env["sched"].tick())
    assert sorted(env["tg"].sent) == sorted([(CANAL, None), (FORUM, 7)])


def test_draft_keeps_topics(env):
    topics = [{"chatId": FORUM, "topicId": 1, "topicTitle": "Geral"}]
    d = env["drafts"].save({"source": "x", "targets": [FORUM], "schedule": {"topics": topics}})
    assert env["drafts"].get(d["id"])["schedule"]["topics"] == topics


def test_upgrade_v4_to_v5_keeps_chats(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    for script in database.MIGRATIONS[:4]:
        conn.executescript(script)
    conn.execute("PRAGMA user_version = 4")
    conn.execute(
        "INSERT INTO chats(id, raw_id, kind, title, favorite, updated_at) VALUES(-5, 5, 'channel', 'X', 1, 'x')"
    )
    conn.commit()
    conn.close()
    db = Database(path)
    row = db.one("SELECT * FROM chats WHERE id = -5")
    assert row["favorite"] == 1 and row["forum"] == 0 and row["default_topic_id"] is None
    db.close()
