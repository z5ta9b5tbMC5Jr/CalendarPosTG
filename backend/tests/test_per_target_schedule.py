# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Horário por destino: cada canal/grupo com o próprio envio e a própria exclusão.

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
from calendarpos.services.posts import PostService
from calendarpos.storage import database
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import ActivityRepo, ChatsRepo, MediaRepo, PostsRepo, SettingsRepo
from calendarpos.timeutil import to_iso, utcnow

A, B, C = -1001, -1002, -1003


class FakeTelegram:
    ready = True

    def __init__(self) -> None:
        self.sent: list[int] = []
        self.deleted: list[int] = []
        self._next = 100

    async def send_post(self, chat_id, html, media_paths, options, topic_id=None):
        self.sent.append(chat_id)
        self._next += 1
        return [self._next]

    async def delete_messages(self, chat_id, ids):
        self.deleted.append(chat_id)

    async def reconnect_if_needed(self):
        return None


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
    chats.replace_all([
        {"id": cid, "raw_id": i, "access_hash": 9, "kind": "channel", "title": f"Canal {i}", "username": None,
         "members": 1}
        for i, cid in enumerate((A, B, C), start=1)
    ])
    media = MediaService(media_repo, paths)
    posts = PostsRepo(db, media_repo)
    svc = PostService(posts, chats, media_repo, media, activity, emit, lambda: None, lambda: False)
    tg = FakeTelegram()
    sched = Scheduler(posts, media_repo, media, tg, activity, settings, emit)  # type: ignore[arg-type]
    yield {"svc": svc, "posts": posts, "db": db, "tg": tg, "sched": sched}
    db.close()


def iso(**delta):
    return to_iso(utcnow() + timedelta(**delta))


def payload(**kw):
    base = {"source": "oi", "html": "oi", "targets": [A, B], "mediaIds": [], "sendAt": iso(hours=1),
            "deleteAt": None, "options": {}}
    base.update(kw)
    return base


def tick(env):
    asyncio.run(env["sched"].tick())


def target(post, chat_id):
    return next(t for t in post["targets"] if t["chatId"] == chat_id)


def test_same_time_for_all_is_unchanged(env):
    send = iso(hours=2)
    post = env["svc"].create(payload(sendAt=send, deleteAt=iso(hours=5)))
    assert post["sendAt"] == send
    assert all(t["sendAt"] == send for t in post["targets"])
    assert all(t["deleteAt"] == post["deleteAt"] for t in post["targets"])


def test_each_target_is_sent_at_its_own_time(env):
    later = iso(hours=3)
    post = env["svc"].create(payload(
        sendAt=iso(minutes=-1),
        schedules=[{"chatId": B, "sendAt": later}],
    ))
    tick(env)
    post = env["posts"].get(post["id"])
    assert env["tg"].sent == [A]
    assert target(post, A)["status"] == "sent"
    assert target(post, B)["status"] == "pending"
    # Continua agendado, e o horário do post passa a ser o próximo envio
    assert post["status"] == "scheduled"
    assert post["sendAt"] == later

    # Chega a vez do segundo destino
    env["db"].execute("UPDATE post_targets SET send_at=? WHERE chat_id=?", (iso(minutes=-1), B))
    tick(env)
    post = env["posts"].get(post["id"])
    assert env["tg"].sent == [A, B]
    assert post["status"] == "sent"


def test_each_target_is_deleted_at_its_own_time(env):
    post = env["svc"].create(payload(
        sendAt=iso(minutes=-1),
        deleteAt=iso(hours=1),
        schedules=[{"chatId": B, "sendAt": iso(minutes=-1), "deleteAt": iso(hours=9)}],
    ))
    tick(env)
    pid = post["id"]
    assert env["posts"].get(pid)["deleteAt"] == target(env["posts"].get(pid), A)["deleteAt"]

    env["db"].execute("UPDATE post_targets SET delete_at=? WHERE chat_id=?", (iso(minutes=-1), A))
    tick(env)
    post = env["posts"].get(pid)
    assert env["tg"].deleted == [A]
    assert target(post, A)["status"] == "deleted"
    assert target(post, B)["status"] == "sent"
    assert post["status"] == "sent"  # ainda há mensagem publicada em B
    assert post["deleteAt"] == target(post, B)["deleteAt"]

    env["db"].execute("UPDATE post_targets SET delete_at=? WHERE chat_id=?", (iso(minutes=-1), B))
    tick(env)
    post = env["posts"].get(pid)
    assert env["tg"].deleted == [A, B]
    assert post["status"] == "deleted"


def test_missed_is_decided_per_target(env):
    post = env["svc"].create(payload(sendAt=iso(minutes=-1)))
    # B venceu há muito tempo (app fechado): passa da tolerância padrão de 60 min
    env["db"].execute("UPDATE post_targets SET send_at=? WHERE chat_id=?", (iso(hours=-5), B))
    tick(env)
    post = env["posts"].get(post["id"])
    assert env["tg"].sent == [A]
    assert target(post, B)["status"] == "missed"
    assert post["status"] == "partial"


def test_interrupted_send_keeps_future_targets(env):
    post = env["svc"].create(payload(sendAt=iso(minutes=-1), schedules=[{"chatId": B, "sendAt": iso(hours=2)}]))
    env["posts"].set_status(post["id"], "sending")  # o app fechou no meio do envio
    env["sched"]._recover_interrupted()
    post = env["posts"].get(post["id"])
    assert target(post, A)["status"] == "failed"
    assert target(post, B)["status"] == "pending"
    assert post["status"] == "scheduled"


def test_cancel_after_partial_publication_keeps_what_was_sent(env):
    post = env["svc"].create(payload(sendAt=iso(minutes=-1), schedules=[{"chatId": B, "sendAt": iso(hours=2)}]))
    tick(env)
    post = env["svc"].cancel(post["id"])
    assert post["status"] == "partial"
    assert target(post, A)["status"] == "sent"
    assert target(post, B)["status"] == "cancelled"


def test_partially_published_post_cannot_be_edited(env):
    post = env["svc"].create(payload(sendAt=iso(minutes=-1), schedules=[{"chatId": B, "sendAt": iso(hours=2)}]))
    tick(env)
    with pytest.raises(RpcError) as exc:
        env["svc"].update(post["id"], payload())
    assert exc.value.code == "not_editable"


def test_send_now_moves_every_pending_target(env):
    post = env["svc"].create(payload(schedules=[{"chatId": B, "sendAt": iso(hours=5)}]))
    env["svc"].send_now(post["id"])
    tick(env)
    assert sorted(env["tg"].sent) == sorted([A, B])
    assert env["posts"].get(post["id"])["status"] == "sent"


@pytest.mark.parametrize(
    ("schedules", "field"),
    [
        ([{"chatId": C, "sendAt": iso(hours=1)}], "schedules"),  # destino não selecionado
        ([{"chatId": B, "sendAt": iso(hours=-3)}], "sendAt"),  # já passou
        ([{"chatId": B, "sendAt": iso(hours=2), "deleteAt": iso(hours=1)}], "deleteAt"),  # apaga antes de enviar
    ],
)
def test_per_target_validation(env, schedules, field):
    with pytest.raises(RpcError) as exc:
        env["svc"].create(payload(schedules=schedules))
    assert exc.value.data["field"] == field


def test_per_target_error_names_the_destination(env):
    with pytest.raises(RpcError) as exc:
        env["svc"].create(payload(schedules=[{"chatId": B, "sendAt": iso(hours=-3)}]))
    assert "Canal 2" in exc.value.message


def test_target_can_opt_out_of_default_deletion(env):
    post = env["svc"].create(payload(deleteAt=iso(hours=4), schedules=[{"chatId": B, "deleteAt": None}]))
    assert target(post, A)["deleteAt"] is not None
    assert target(post, B)["deleteAt"] is None


def test_migration_v3_copies_post_times_to_targets(tmp_path):
    path = tmp_path / "calendarpos.db"
    conn = sqlite3.connect(path)
    conn.executescript("BEGIN;" + ";".join(database.MIGRATIONS[:2]) + ";PRAGMA user_version = 2;COMMIT;")
    conn.execute(
        "INSERT INTO posts(id, source, html, send_at, delete_at, status, created_at, updated_at) "
        "VALUES(1, 'x', 'x', '2027-01-01T10:00:00Z', '2027-01-02T10:00:00Z', 'scheduled', 'n', 'n')"
    )
    conn.execute("INSERT INTO post_targets(post_id, chat_id, chat_title, status) VALUES(1, -1001, 'Canal', 'pending')")
    conn.commit()
    conn.close()

    db = Database(path)
    row = db.one("SELECT send_at, delete_at FROM post_targets WHERE post_id = 1")
    assert row["send_at"] == "2027-01-01T10:00:00Z"
    assert row["delete_at"] == "2027-01-02T10:00:00Z"
    assert list((tmp_path / "backups").glob("calendarpos-v2-*.db"))  # backup antes de migrar
    db.close()


def test_final_stats_are_saved_before_deleting(env):
    order: list[str] = []

    async def snap(t):
        order.append("snapshot")
        return {"views": 42, "forwards": 1, "replies": 0, "reactions": 0, "reactionList": [], "capturedAt": iso()}

    original = env["tg"].delete_messages

    async def delete(chat_id, ids):
        order.append("delete")
        await original(chat_id, ids)

    env["tg"].delete_messages = delete
    env["sched"].snapshot = snap
    post = env["svc"].create(payload(sendAt=iso(minutes=-1), deleteAt=iso(hours=1)))
    tick(env)
    env["db"].execute("UPDATE post_targets SET delete_at=?", (iso(minutes=-1),))
    tick(env)
    rows = env["posts"].target_rows(post["id"])
    assert order[:2] == ["snapshot", "delete"]
    assert all(r["status"] == "deleted" and '"views": 42' in r["final_stats"] for r in rows)
