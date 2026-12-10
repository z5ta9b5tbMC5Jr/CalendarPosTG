# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Marca de "dono" dos chats, sem mudar a versão do banco.

Desenvolvido por: Bypass-dev
"""

import sqlite3

from calendarpos.storage.database import MIGRATIONS, Database
from calendarpos.storage.repositories import ChatsRepo


def _chat(cid: int, **extra):
    return {"id": cid, "raw_id": abs(cid), "access_hash": 1, "kind": "channel", "title": f"C{cid}",
            "username": None, "members": 10, **extra}


def test_owner_is_saved_and_updated(tmp_path):
    db = Database(tmp_path / "db.sqlite")
    chats = ChatsRepo(db)
    chats.replace_all([_chat(-1, owner=True), _chat(-2)])  # sem "owner" = não é dono
    got = {c["id"]: c["owner"] for c in chats.list()}
    assert got == {-1: True, -2: False}
    chats.replace_all([_chat(-1, owner=False), _chat(-2, owner=True)])  # posse transferida
    assert {c["id"]: c["owner"] for c in chats.list()} == {-1: False, -2: True}
    db.close()


def test_column_does_not_bump_schema_version(tmp_path):
    path = tmp_path / "db.sqlite"
    db = Database(path)
    assert db.schema_version == len(MIGRATIONS)  # versões antigas continuam abrindo os dados
    db.close()
    # Banco sem a coluna (gravado por uma versão anterior): ela é acrescentada ao abrir
    conn = sqlite3.connect(path)
    conn.execute("ALTER TABLE chats DROP COLUMN owner")
    conn.close()
    db = Database(path)
    cols = {r["name"] for r in db.conn.execute("PRAGMA table_info(chats)")}
    assert "owner" in cols
    db.close()
