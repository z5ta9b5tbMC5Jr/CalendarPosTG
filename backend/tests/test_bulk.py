# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Ações em lote na tela Postagens: reagendar, exclusão, cancelar, remover.

Desenvolvido por: Bypass-dev
"""

import asyncio
from datetime import timedelta
from types import SimpleNamespace

import pytest

from calendarpos.config import Paths
from calendarpos.media.service import MediaService
from calendarpos.rpc.handlers import posts as posts_handler
from calendarpos.services.activity import ActivityService
from calendarpos.services.posts import PostService
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import ActivityRepo, ChatsRepo, MediaRepo, PostsRepo, SettingsRepo
from calendarpos.timeutil import parse_iso, to_iso, utcnow

A, B = -1001, -1002


@pytest.fixture()
def env(tmp_path):
    paths = Paths(tmp_path)
    paths.ensure()
    db = Database(paths.database)
    media_repo = MediaRepo(db)
    emit = lambda e, d: None  # noqa: E731
    chats = ChatsRepo(db)
    chats.replace_all([
        {"id": cid, "raw_id": i, "access_hash": 9, "kind": "channel", "title": f"Canal {i}", "username": None,
         "members": 1}
        for i, cid in enumerate((A, B), start=1)
    ])
    posts = PostsRepo(db, media_repo)
    svc = PostService(posts, chats, media_repo, MediaService(media_repo, paths),
                      ActivityService(ActivityRepo(db), SettingsRepo(db), emit), emit, lambda: None, lambda: False)
    handlers: dict = {}
    ctx = SimpleNamespace(post_service=svc, posts=posts, scheduler=None, draft_service=None)
    posts_handler.register(SimpleNamespace(register=lambda name, fn: handlers.__setitem__(name, fn)), ctx)

    def bulk(**p):
        return asyncio.run(handlers["posts.bulk"](p))

    yield {"svc": svc, "bulk": bulk, "db": db}
    db.close()


_BASE = {"now": utcnow().replace(microsecond=0)}


@pytest.fixture(autouse=True)
def _fixed_base():
    # Um "agora" só por teste: chamar utcnow() a cada at() falhava quando a virada de segundo
    # caía entre duas chamadas
    _BASE["now"] = utcnow().replace(microsecond=0)


def at(**delta):
    return _BASE["now"] + timedelta(**delta)


def new_post(svc, send, delete=None, schedules=None):
    return svc.create({"source": "oi", "html": "oi", "targets": [A, B], "mediaIds": [], "sendAt": to_iso(send),
                       "deleteAt": to_iso(delete), "options": {}, "schedules": schedules or []})


def times(post):
    return {t["chatId"]: (parse_iso(t["sendAt"]), t["deleteAt"] and parse_iso(t["deleteAt"])) for t in post["targets"]}


def test_shift_keeps_spacing_between_targets_and_delete_gap(env):
    svc = env["svc"]
    p = new_post(svc, at(hours=1), at(hours=3), schedules=[{"chatId": B, "sendAt": to_iso(at(hours=2))}])
    r = env["bulk"](ids=[p["id"]], action="reschedule", mode="shift", minutes=90)
    assert r == {"done": [p["id"]], "failed": []}
    t = times(svc.get(p["id"]))
    assert t[A][0] == at(hours=2, minutes=30) and t[B][0] == at(hours=3, minutes=30)
    assert t[A][1] == at(hours=4, minutes=30)  # exclusão acompanha o envio


def test_stagger_spreads_posts_in_given_order(env):
    svc = env["svc"]
    ids = [new_post(svc, at(hours=5))["id"] for _ in range(3)]
    start = at(days=1)
    env["bulk"](ids=ids, action="reschedule", mode="stagger", sendAt=to_iso(start), intervalMinutes=30)
    assert [svc.get(i)["sendAt"] for i in ids] == [to_iso(start + timedelta(minutes=30 * k)) for k in range(3)]


def test_cancelled_post_returns_to_queue_when_rescheduled(env):
    svc = env["svc"]
    p = new_post(svc, at(hours=1))
    svc.cancel(p["id"])
    env["bulk"](ids=[p["id"]], action="reschedule", mode="at", sendAt=to_iso(at(hours=6)))
    post = svc.get(p["id"])
    assert post["status"] == "scheduled" and all(t["status"] == "pending" for t in post["targets"])


def test_invalid_items_fail_alone(env):
    svc = env["svc"]
    ok = new_post(svc, at(hours=1))["id"]
    gone = new_post(svc, at(hours=1))["id"]
    svc.remove(gone)
    r = env["bulk"](ids=[ok, gone, 999], action="reschedule", mode="shift", minutes=-120)
    # Ir para o passado é recusado; inexistentes também; nada fica pela metade
    assert r["done"] == [] and {f["id"] for f in r["failed"]} == {ok, gone, 999}
    assert svc.get(ok)["sendAt"] == to_iso(at(hours=1))


def test_deletion_after_hours_counts_from_publication(env):
    svc = env["svc"]
    p = new_post(svc, at(hours=2))
    env["bulk"](ids=[p["id"]], action="setDeletion", afterHours=24)
    assert svc.get(p["id"])["deleteAt"] == to_iso(at(hours=26))
    env["bulk"](ids=[p["id"]], action="cancelDeletion")
    assert svc.get(p["id"])["deleteAt"] is None


def test_cancel_and_remove_in_bulk(env):
    svc = env["svc"]
    ids = [new_post(svc, at(hours=1))["id"] for _ in range(2)]
    assert env["bulk"](ids=ids, action="cancel")["done"] == ids
    assert all(svc.get(i)["status"] == "cancelled" for i in ids)
    assert env["bulk"](ids=ids, action="remove")["done"] == ids
    assert env["db"].one("SELECT COUNT(*) n FROM posts")["n"] == 0
