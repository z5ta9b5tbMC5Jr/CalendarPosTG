# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""test_drafts — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from datetime import timedelta

import pytest
from PIL import Image

from calendarpos.config import Paths
from calendarpos.media.service import MediaService
from calendarpos.rpc.errors import RpcError
from calendarpos.services.activity import ActivityService
from calendarpos.services.drafts import DraftService
from calendarpos.services.posts import PostService
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import ActivityRepo, ChatsRepo, DraftsRepo, MediaRepo, PostsRepo, SettingsRepo
from calendarpos.timeutil import to_iso, utcnow


@pytest.fixture()
def env(tmp_path):
    paths = Paths(tmp_path)
    paths.ensure()
    db = Database(paths.database)
    media_repo = MediaRepo(db)
    emit = lambda e, d: None  # noqa: E731
    chats = ChatsRepo(db)
    chats.replace_all([{"id": -1001, "raw_id": 1, "access_hash": 9, "kind": "channel", "title": "Canal",
                        "username": None, "members": 1}])
    media = MediaService(media_repo, paths)
    posts = PostService(PostsRepo(db, media_repo), chats, media_repo, media,
                        ActivityService(ActivityRepo(db), SettingsRepo(db), emit), emit, lambda: None, lambda: False)
    drafts = DraftService(DraftsRepo(db, media_repo), media_repo, media)
    img = tmp_path / "a.png"
    Image.new("RGB", (64, 48), "purple").save(img)
    yield {"drafts": drafts, "posts": posts, "media": media, "repo": media_repo, "img": img, "db": db}
    db.close()


def test_multiple_drafts_partial_content(env):
    d = env["drafts"]
    a = d.save({"source": "", "targets": []})
    b = d.save({"source": "**segundo**", "targets": [-1001, -1001], "schedule": {"deleteOn": True}})
    assert b["targets"] == [-1001]  # sem duplicatas
    assert b["schedule"]["deleteOn"] is True
    assert {x["id"] for x in d.list()} == {a["id"], b["id"]}
    env["db"].execute("UPDATE drafts SET updated_at = '2000-01-01T00:00:00Z'")
    updated = d.save({"id": a["id"], "source": "editado", "targets": [-1001]})
    assert updated["id"] == a["id"] and updated["source"] == "editado"
    assert d.list()[0]["id"] == a["id"]  # mais recente primeiro


def test_draft_media_survives_orphan_cleanup_and_is_removed_with_draft(env):
    m = env["media"].import_file(str(env["img"]))
    draft = env["drafts"].save({"source": "x", "mediaIds": [m["id"]]})
    assert [x["id"] for x in draft["media"]] == [m["id"]]
    env["db"].execute("UPDATE media SET created_at = '2000-01-01T00:00:00Z'")
    assert env["media"].cleanup_orphans() == 0  # pertence a um rascunho
    env["media"].discard_unattached(m["id"])
    assert env["repo"].get(m["id"]) is not None
    env["drafts"].remove(draft["id"])
    assert env["repo"].get(m["id"]) is None


def test_media_cannot_be_shared_between_drafts(env):
    m = env["media"].import_file(str(env["img"]))
    env["drafts"].save({"source": "a", "mediaIds": [m["id"]]})
    with pytest.raises(RpcError):
        env["drafts"].save({"source": "b", "mediaIds": [m["id"]]})


def test_draft_becomes_post_and_keeps_media(env):
    m = env["media"].import_file(str(env["img"]))
    draft = env["drafts"].save({"source": "oi", "targets": [-1001], "mediaIds": [m["id"]]})
    post = env["posts"].create({
        "source": "oi", "html": "oi", "targets": [-1001], "mediaIds": [m["id"]],
        "sendAt": to_iso(utcnow() + timedelta(hours=1)), "options": {},
    })
    env["drafts"].consume(draft["id"])
    assert env["drafts"].list() == []
    assert [x["id"] for x in post["media"]] == [m["id"]]
    assert env["repo"].get(m["id"]) is not None


def test_draft_keeps_per_target_times(env):
    timing = {"chatId": -1001, "sendAt": "2030-01-01T10:00:00Z", "deleteMode": "at", "deleteAt": "2030-01-02T10:00:00Z"}
    d = env["drafts"].save({"source": "x", "targets": [-1001], "schedule": {"perTarget": True, "targets": [timing]}})
    again = env["drafts"].get(d["id"])
    assert again["schedule"]["perTarget"] is True
    assert again["schedule"]["targets"] == [timing]
    with pytest.raises(RpcError):
        env["drafts"].save({"source": "", "schedule": {"targets": [{"chatId": 1, "deleteMode": "talvez"}]}})


def test_invalid_schedule_rejected(env):
    with pytest.raises(RpcError):
        env["drafts"].save({"source": "", "schedule": {"mode": "ontem"}})


def test_upgrade_from_v1_keeps_existing_data(tmp_path):
    """Banco criado pela versão anterior (só a migração v1) deve migrar sem perder nada."""
    import sqlite3

    from calendarpos.storage import database

    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.executescript(f"BEGIN;{database.MIGRATIONS[0]};PRAGMA user_version = 1;COMMIT;")
    conn.execute(
        "INSERT INTO media(id, filename, mime, size, width, height, created_at) "
        "VALUES('m1', 'm1.jpg', 'image/jpeg', 1, 1, 1, 'x')"
    )
    conn.commit()
    conn.close()

    db = Database(path)
    assert db.one("PRAGMA user_version")[0] == len(database.MIGRATIONS)
    row = db.one("SELECT id, draft_id FROM media WHERE id = 'm1'")
    assert row["id"] == "m1" and row["draft_id"] is None
    assert db.one("SELECT COUNT(*) AS n FROM drafts")["n"] == 0
    db.close()
