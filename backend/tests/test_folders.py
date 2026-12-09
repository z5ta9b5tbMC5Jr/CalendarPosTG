# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Pastas locais de canais/grupos.

Desenvolvido por: Bypass-dev
"""

import pytest

from calendarpos.config import Paths
from calendarpos.rpc.errors import RpcError
from calendarpos.services.folders import FolderService
from calendarpos.storage.database import Database
from calendarpos.storage.repositories import ChatsRepo, FoldersRepo


@pytest.fixture()
def env(tmp_path):
    paths = Paths(tmp_path)
    paths.ensure()
    db = Database(paths.database)
    yield {"svc": FolderService(FoldersRepo(db)), "db": db, "chats": ChatsRepo(db)}
    db.close()


def test_create_edit_and_order(env):
    svc = env["svc"]
    a = svc.save({"name": "  Concursos   2026 ", "color": "emerald", "emoji": "📚", "chatIds": [-1, -2, -2]})
    assert a["name"] == "Concursos 2026"  # espaços normalizados
    assert a["chatIds"] == [-1, -2]  # sem duplicatas, na ordem escolhida
    b = svc.save({"name": "Vendas"})
    assert [f["id"] for f in svc.list()] == [a["id"], b["id"]]

    edited = svc.save({"id": a["id"], "name": "Concursos", "color": "rose", "chatIds": [-3]})
    assert edited["color"] == "rose" and edited["chatIds"] == [-3] and edited["emoji"] is None

    assert [f["id"] for f in svc.reorder({"ids": [b["id"], a["id"]]})] == [b["id"], a["id"]]


def test_membership_toggle(env):
    svc = env["svc"]
    f = svc.save({"name": "Grupos VIP"})
    f = svc.set_member({"folderId": f["id"], "chatId": -10, "member": True})
    f = svc.set_member({"folderId": f["id"], "chatId": -10, "member": True})  # idempotente
    f = svc.set_member({"folderId": f["id"], "chatId": -11, "member": True})
    assert f["chatIds"] == [-10, -11]
    f = svc.set_member({"folderId": f["id"], "chatId": -10, "member": False})
    assert f["chatIds"] == [-11]


@pytest.mark.parametrize(
    "payload",
    [
        {"name": ""},
        {"name": "   "},
        {"name": "x" * 41},
        {"name": "Ok", "color": "neon"},
        {"name": "Ok", "chatIds": ["abc"]},
    ],
)
def test_validation(env, payload):
    with pytest.raises(RpcError):
        env["svc"].save(payload)


def test_duplicate_names_are_rejected_case_insensitive(env):
    env["svc"].save({"name": "Canais"})
    with pytest.raises(RpcError):
        env["svc"].save({"name": "canais"})


def test_remove_deletes_memberships(env):
    f = env["svc"].save({"name": "Temp", "chatIds": [-1]})
    assert env["svc"].remove(f["id"]) is True
    assert env["db"].one("SELECT COUNT(*) n FROM folder_chats")["n"] == 0
    with pytest.raises(RpcError):
        env["svc"].remove(f["id"])


def test_folders_survive_logout(env):
    """Sair da conta limpa a lista de chats, mas as pastas continuam (voltam a valer ao entrar de novo)."""
    env["chats"].replace_all([{"id": -1, "raw_id": 1, "access_hash": 1, "kind": "channel", "title": "C",
                               "username": None, "members": 1}])
    f = env["svc"].save({"name": "Minha pasta", "chatIds": [-1]})
    env["chats"].clear()
    assert env["svc"].list()[0]["chatIds"] == [-1]
    assert f["id"] == env["svc"].list()[0]["id"]
