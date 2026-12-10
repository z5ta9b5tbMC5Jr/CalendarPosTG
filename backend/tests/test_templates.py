# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Modelos de post: salvar com imagens próprias, usar várias vezes, editar e apagar.

Desenvolvido por: Bypass-dev
"""

import sqlite3

import pytest
from PIL import Image

from calendarpos.config import Paths
from calendarpos.media.service import MediaService
from calendarpos.rpc.errors import RpcError
from calendarpos.services.activity import ActivityService
from calendarpos.services.posts import PostService
from calendarpos.services.templates import TemplateService
from calendarpos.storage import database
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import (
    ActivityRepo,
    ChatsRepo,
    MediaRepo,
    PostsRepo,
    SettingsRepo,
    TemplatesRepo,
)
from calendarpos.timeutil import to_iso, utcnow


@pytest.fixture()
def env(tmp_path):
    paths = Paths(tmp_path)
    paths.ensure()
    db = Database(paths.database)
    media_repo = MediaRepo(db)
    media = MediaService(media_repo, paths)
    emit = lambda e, d: None  # noqa: E731
    chats = ChatsRepo(db)
    chats.replace_all([{"id": -1001, "raw_id": 1, "access_hash": 9, "kind": "channel", "title": "Canal",
                        "username": None, "members": 1}])
    posts = PostService(PostsRepo(db, media_repo), chats, media_repo, media,
                        ActivityService(ActivityRepo(db), SettingsRepo(db), emit), emit, lambda: None, lambda: False)
    svc = TemplateService(TemplatesRepo(db, media_repo), media_repo, media)
    img = tmp_path / "a.png"
    Image.new("RGB", (64, 48), "purple").save(img)
    yield {"svc": svc, "media": media, "repo": media_repo, "posts": posts, "img": img, "db": db, "paths": paths}
    db.close()


def files(env):
    return {p.name for p in env["paths"].media.iterdir()} if env["paths"].media.exists() else set()


def test_template_keeps_its_own_copy_of_images(env):
    original = env["media"].import_file(str(env["img"]))
    t = env["svc"].save({"name": "  Anúncio   Black Friday ", "source": "**50% OFF**", "mediaIds": [original["id"]],
                         "targets": [-1001, -1001], "options": {"pin": True}})
    assert t["name"] == "Anúncio Black Friday" and t["targets"] == [-1001] and t["options"]["pin"] is True
    assert len(t["media"]) == 1 and t["media"][0]["id"] != original["id"]
    # A imagem original (sem dono) pode ser limpa; a do modelo nunca é órfã
    env["media"].discard_unattached(original["id"])
    env["db"].execute("UPDATE media SET created_at = '2000-01-01T00:00:00Z'")
    env["media"].cleanup_orphans()
    assert env["svc"].get(t["id"])["media"][0]["id"] == t["media"][0]["id"]
    assert env["repo"].get(t["media"][0]["id"]) is not None


def test_use_gives_fresh_copies_and_counts(env):
    img = env["media"].import_file(str(env["img"]))
    t = env["svc"].save({"name": "Promo", "source": "oi", "mediaIds": [img["id"]]})
    used = env["svc"].use(t["id"])
    assert used["media"][0]["id"] != t["media"][0]["id"]
    assert env["svc"].get(t["id"])["useCount"] == 1
    # O post criado com as cópias não mexe no modelo
    post = env["posts"].create({"source": "oi", "html": "oi", "targets": [-1001], "mediaIds": [used["media"][0]["id"]],
                                "sendAt": to_iso(utcnow()), "deleteAt": None, "options": {}})
    env["posts"].remove(post["id"])
    assert env["repo"].get(t["media"][0]["id"]) is not None


def test_posts_cannot_take_template_images_directly(env):
    img = env["media"].import_file(str(env["img"]))
    t = env["svc"].save({"name": "Promo", "source": "oi", "mediaIds": [img["id"]]})
    with pytest.raises(RpcError):
        env["posts"].create({"source": "oi", "html": "oi", "targets": [-1001], "mediaIds": [t["media"][0]["id"]],
                             "sendAt": to_iso(utcnow()), "deleteAt": None, "options": {}})
    env["media"].discard_unattached(t["media"][0]["id"])  # descarte avulso não apaga imagem do modelo
    assert env["repo"].get(t["media"][0]["id"]) is not None


def test_update_keeps_or_replaces_images(env):
    a = env["media"].import_file(str(env["img"]))
    b = env["media"].import_file(str(env["img"]))
    t = env["svc"].save({"name": "Promo", "source": "v1", "mediaIds": [a["id"]]})
    own = t["media"][0]["id"]
    t = env["svc"].save({"id": t["id"], "name": "Promo", "source": "v2", "mediaIds": [own]})
    assert t["source"] == "v2" and t["media"][0]["id"] == own
    t = env["svc"].save({"id": t["id"], "name": "Promo", "source": "v3", "mediaIds": [own, b["id"]]})
    assert [m["id"] for m in t["media"]][0] == own and len(t["media"]) == 2
    t = env["svc"].save({"id": t["id"], "name": "Promo", "source": "v4", "mediaIds": [b["id"]]})
    assert len(t["media"]) == 1 and env["repo"].get(own) is None  # imagem que saiu é apagada


def test_validation_rename_and_remove(env):
    with pytest.raises(RpcError):
        env["svc"].save({"name": "Vazio", "source": "   "})
    with pytest.raises(RpcError):
        env["svc"].save({"name": " ", "source": "oi"})
    img = env["media"].import_file(str(env["img"]))
    t = env["svc"].save({"name": "Promo", "source": "oi", "mediaIds": [img["id"]]})
    assert env["svc"].rename(t["id"], {"name": "Promo 2"})["name"] == "Promo 2"
    own = t["media"][0]["id"]
    assert env["svc"].remove(t["id"]) is True
    assert env["repo"].get(own) is None
    with pytest.raises(RpcError):
        env["svc"].get(t["id"])


def test_upgrade_v5_to_v6(tmp_path):
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    for script in database.MIGRATIONS[:5]:
        conn.executescript(script)
    conn.execute("PRAGMA user_version = 5")
    conn.commit()
    conn.close()
    db = Database(path)
    assert db.one("SELECT COUNT(*) n FROM templates")["n"] == 0
    assert "template_id" in {r["name"] for r in db.all("PRAGMA table_info(media)")}
    db.close()
