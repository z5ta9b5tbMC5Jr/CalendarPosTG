# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""test_storage_and_services — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

import os
from datetime import timedelta

import pytest
from PIL import Image

from calendarpos.config import Paths
from calendarpos.media.service import MediaService
from calendarpos.rpc.errors import RpcError
from calendarpos.security.vault import Vault, VaultError
from calendarpos.services.activity import ActivityService
from calendarpos.services.posts import PostService
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import (
    ActivityRepo,
    ChatsRepo,
    MediaRepo,
    PostsRepo,
    SecretsRepo,
    SettingsRepo,
)
from calendarpos.timeutil import to_iso, utcnow


@pytest.fixture()
def env(tmp_path):
    paths = Paths(tmp_path)
    paths.ensure()
    db = Database(paths.database)
    media_repo = MediaRepo(db)
    events = []
    emit = lambda e, d: events.append((e, d))  # noqa: E731
    settings = SettingsRepo(db)
    activity = ActivityService(ActivityRepo(db), settings, emit)
    chats = ChatsRepo(db)
    chats.replace_all([
        {"id": -1001, "raw_id": 1, "access_hash": 99, "kind": "channel", "title": "Canal", "username": None,
         "members": 10},
    ])
    media = MediaService(media_repo, paths)
    posts = PostsRepo(db, media_repo)
    svc = PostService(posts, chats, media_repo, media, activity, emit, lambda: None, lambda: False)
    yield {"svc": svc, "db": db, "media": media, "paths": paths, "events": events, "posts": posts}
    db.close()


def _payload(**kw):
    base = {
        "source": "**oi**",
        "html": "<b>oi</b>",
        "targets": [-1001],
        "mediaIds": [],
        "sendAt": to_iso(utcnow() + timedelta(hours=1)),
        "deleteAt": None,
        "options": {"silent": True},
    }
    base.update(kw)
    return base


def test_vault_roundtrip_and_wrong_key():
    k1, k2 = os.urandom(32), os.urandom(32)
    token = Vault(k1).encrypt("segredo")
    assert "segredo" not in token
    assert Vault(k1).decrypt(token) == "segredo"
    with pytest.raises(VaultError):
        Vault(k2).decrypt(token)


def test_secrets_are_encrypted_at_rest(env):
    repo = SecretsRepo(env["db"], Vault(os.urandom(32)))
    repo.set("api_hash", "0123456789abcdef0123456789abcdef")
    raw = env["db"].one("SELECT value FROM secrets WHERE key='api_hash'")["value"]
    assert "0123456789abcdef" not in raw
    assert repo.get("api_hash") == "0123456789abcdef0123456789abcdef"


def test_create_and_cancel_post(env):
    post = env["svc"].create(_payload())
    assert post["status"] == "scheduled"
    assert post["targets"][0]["chatTitle"] == "Canal"
    assert post["options"] == {"silent": True, "disablePreview": False, "pin": False}
    cancelled = env["svc"].cancel(post["id"])
    assert cancelled["status"] == "cancelled"


@pytest.mark.parametrize(
    "override, field",
    [
        ({"targets": [123]}, "targets"),
        ({"targets": []}, "targets"),
        ({"html": ""}, "html"),
        ({"html": "x" * 5000}, "html"),
        ({"sendAt": "2000-01-01T00:00:00Z"}, "sendAt"),
        ({"sendAt": "not a date"}, "sendAt"),
        ({"mediaIds": ["../../etc/passwd"]}, "mediaIds"),
    ],
)
def test_validation_rejects_bad_input(env, override, field):
    with pytest.raises(RpcError) as exc:
        env["svc"].create(_payload(**override))
    assert exc.value.data.get("field") == field


def test_delete_must_be_after_send(env):
    send = utcnow() + timedelta(hours=1)
    with pytest.raises(RpcError):
        env["svc"].create(_payload(sendAt=to_iso(send), deleteAt=to_iso(send)))


def test_media_import_strips_metadata_and_validates(env, tmp_path):
    src = tmp_path / "foto.jpg"
    img = Image.new("RGB", (200, 100), "red")
    exif = Image.Exif()
    exif[0x010F] = "CameraSecreta"
    img.save(src, "JPEG", exif=exif)

    item = env["media"].import_file(str(src))
    assert item["width"] == 200 and item["thumb"].startswith("data:image/jpeg;base64,")
    stored = env["media"].path_for(item["id"])
    with Image.open(stored) as out:
        assert not out.getexif()

    fake = tmp_path / "virus.png"
    fake.write_bytes(b"MZ\x90\x00 not an image")
    with pytest.raises(RpcError):
        env["media"].import_file(str(fake))

    # Caption com mídia: limite 1024
    with pytest.raises(RpcError):
        env["svc"].create(_payload(mediaIds=[item["id"]], html="a" * 1100))
    post = env["svc"].create(_payload(mediaIds=[item["id"]], html=""))
    assert post["media"][0]["id"] == item["id"]


def test_search_is_parameterized(env):
    env["svc"].create(_payload(source="promo 50% off"))
    assert len(env["posts"].list(search="50%")) == 1
    assert env["posts"].list(search="'; DROP TABLE posts; --") == []
    assert len(env["posts"].list()) == 1
