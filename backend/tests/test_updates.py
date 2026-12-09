# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Garantias de atualização: os dados do usuário sobrevivem a upgrades e downgrades.

Desenvolvido por: Bypass-dev
"""

import asyncio
import sqlite3

import pytest

from calendarpos.storage import database
from calendarpos.storage.database import Database, DatabaseTooNewError


def _old_db(path, version=1):
    conn = sqlite3.connect(path)
    script = ";".join(database.MIGRATIONS[:version])
    conn.executescript(f"BEGIN;{script};PRAGMA user_version = {version};COMMIT;")
    conn.execute("INSERT INTO settings(key, value) VALUES('theme', '\"light\"')")
    conn.commit()
    conn.close()


def test_backup_is_created_before_migrating(tmp_path):
    path = tmp_path / "calendarpos.db"
    _old_db(path)
    db = Database(path)
    backups = list((tmp_path / "backups").glob("calendarpos-v1-*.db"))
    assert len(backups) == 1
    old = sqlite3.connect(backups[0])
    assert old.execute("PRAGMA user_version").fetchone()[0] == 1
    assert old.execute("SELECT value FROM settings WHERE key='theme'").fetchone()[0] == '"light"'
    old.close()
    assert db.one("SELECT value FROM settings WHERE key='theme'")["value"] == '"light"'
    db.close()


def test_no_backup_for_fresh_or_current_db(tmp_path):
    path = tmp_path / "calendarpos.db"
    Database(path).close()  # banco novo
    Database(path).close()  # já atualizado
    assert not (tmp_path / "backups").exists()


def test_only_last_backups_are_kept(tmp_path):
    folder = tmp_path / "backups"
    folder.mkdir()
    for i in range(8):
        (folder / f"calendarpos-v1-2026010{i}.db").write_bytes(b"x")
    path = tmp_path / "calendarpos.db"
    _old_db(path)
    Database(path).close()
    assert len(list(folder.glob("calendarpos-v*.db"))) == database.KEEP_BACKUPS


def test_newer_database_is_refused_and_untouched(tmp_path):
    path = tmp_path / "calendarpos.db"
    Database(path).close()
    conn = sqlite3.connect(path)
    conn.execute(f"PRAGMA user_version = {len(database.MIGRATIONS) + 1}")
    conn.commit()
    conn.close()
    before = path.read_bytes()
    with pytest.raises(DatabaseTooNewError):
        Database(path)
    assert path.read_bytes() == before


def test_scheduler_drain_waits_for_work_in_progress():
    from calendarpos.scheduler.engine import Scheduler

    async def scenario():
        sched = Scheduler.__new__(Scheduler)  # só o mecanismo de pausa/lock
        sched._work = asyncio.Lock()
        sched._paused = False
        sched._wake = asyncio.Event()
        await sched._work.acquire()  # simula um envio em andamento
        asyncio.get_running_loop().call_later(0.2, sched._work.release)
        assert await sched.drain(timeout=2) is True
        assert sched._paused is True
        await sched._work.acquire()
        assert await sched.drain(timeout=0.1) is False  # ainda ocupado
        sched._work.release()
        sched.resume()
        assert sched._paused is False

    asyncio.run(scenario())
