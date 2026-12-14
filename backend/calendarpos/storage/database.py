# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Conexão SQLite e migrações versionadas (PRAGMA user_version).

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import logging
import sqlite3
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

log = logging.getLogger(__name__)

#: Quantos backups automáticos (feitos antes de migrar o banco) são mantidos.
KEEP_BACKUPS = 5


class DatabaseTooNewError(Exception):
    """O banco foi criado por uma versão MAIS NOVA do app (ex.: o usuário voltou para uma versão antiga).

    Abrir assim arriscaria corromper dados: o app se recusa e pede para instalar a versão atual.
    """

    def __init__(self, found: int, supported: int) -> None:
        super().__init__(f"Banco na versão {found}; este app entende até a versão {supported}.")
        self.found = found
        self.supported = supported

MIGRATIONS: list[str] = [
    # v1 — esquema inicial
    """
    CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );

    CREATE TABLE secrets (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );

    CREATE TABLE chats (
        id          INTEGER PRIMARY KEY,      -- peer id "marcado" (Telethon)
        raw_id      INTEGER NOT NULL,
        access_hash INTEGER,
        kind        TEXT NOT NULL,            -- channel | megagroup | group | self
        title       TEXT NOT NULL,
        username    TEXT,
        members     INTEGER,
        favorite    INTEGER NOT NULL DEFAULT 0,
        available   INTEGER NOT NULL DEFAULT 1,
        updated_at  TEXT NOT NULL
    );

    CREATE TABLE posts (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        source      TEXT NOT NULL,
        html        TEXT NOT NULL,
        options     TEXT NOT NULL DEFAULT '{}',
        note        TEXT,
        send_at     TEXT NOT NULL,
        delete_at   TEXT,
        status      TEXT NOT NULL,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
    );
    CREATE INDEX idx_posts_status_send ON posts(status, send_at);
    CREATE INDEX idx_posts_delete ON posts(delete_at);

    CREATE TABLE post_targets (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
        chat_id     INTEGER NOT NULL,
        chat_title  TEXT NOT NULL,
        status      TEXT NOT NULL,
        message_ids TEXT NOT NULL DEFAULT '[]',
        error       TEXT,
        sent_at     TEXT,
        deleted_at  TEXT
    );
    CREATE INDEX idx_targets_post ON post_targets(post_id);

    CREATE TABLE media (
        id          TEXT PRIMARY KEY,
        post_id     INTEGER REFERENCES posts(id) ON DELETE SET NULL,
        filename    TEXT NOT NULL,
        mime        TEXT NOT NULL,
        size        INTEGER NOT NULL,
        width       INTEGER NOT NULL,
        height      INTEGER NOT NULL,
        position    INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL
    );
    CREATE INDEX idx_media_post ON media(post_id);

    CREATE TABLE activity (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        ts       TEXT NOT NULL,
        level    TEXT NOT NULL,
        kind     TEXT NOT NULL,
        message  TEXT NOT NULL,
        post_id  INTEGER
    );
    CREATE INDEX idx_activity_ts ON activity(ts);
    """,
    # v2 — rascunhos (vários, persistentes) e vínculo de mídia com rascunho
    """
    CREATE TABLE drafts (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        source      TEXT NOT NULL DEFAULT '',
        targets     TEXT NOT NULL DEFAULT '[]',
        options     TEXT NOT NULL DEFAULT '{}',
        schedule    TEXT NOT NULL DEFAULT '{}',
        note        TEXT,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
    );
    CREATE INDEX idx_drafts_updated ON drafts(updated_at);
    ALTER TABLE media ADD COLUMN draft_id INTEGER REFERENCES drafts(id) ON DELETE SET NULL;
    CREATE INDEX idx_media_draft ON media(draft_id);
    """,
    # v3 — horário por destino: cada destino tem o próprio envio e a própria exclusão.
    # Os posts existentes herdam o horário do post (comportamento idêntico ao de antes).
    """
    ALTER TABLE post_targets ADD COLUMN send_at TEXT;
    ALTER TABLE post_targets ADD COLUMN delete_at TEXT;
    UPDATE post_targets SET
        send_at   = (SELECT p.send_at   FROM posts p WHERE p.id = post_targets.post_id),
        delete_at = (SELECT p.delete_at FROM posts p WHERE p.id = post_targets.post_id);
    CREATE INDEX idx_targets_due ON post_targets(status, send_at);
    CREATE INDEX idx_targets_delete ON post_targets(status, delete_at);
    """,
    # v4 — pastas locais de canais/grupos (só organização no app; nada muda na conta do Telegram).
    # folder_chats guarda só o id do chat (sem FK): as pastas sobrevivem a sair/entrar na conta.
    """
    CREATE TABLE folders (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT NOT NULL,
        color       TEXT NOT NULL DEFAULT 'violet',
        emoji       TEXT,
        position    INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
    );
    CREATE TABLE folder_chats (
        folder_id   INTEGER NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
        chat_id     INTEGER NOT NULL,
        position    INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (folder_id, chat_id)
    );
    CREATE INDEX idx_folder_chats_chat ON folder_chats(chat_id);
    """,
    # v5 — grupos com tópicos (fóruns): tópico padrão por grupo e tópico de cada destino do post
    """
    ALTER TABLE chats ADD COLUMN forum INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE chats ADD COLUMN default_topic_id INTEGER;
    ALTER TABLE chats ADD COLUMN default_topic_title TEXT;
    ALTER TABLE post_targets ADD COLUMN topic_id INTEGER;
    ALTER TABLE post_targets ADD COLUMN topic_title TEXT;
    """,
    # v6 — modelos de post (copy + imagens prontas para reutilizar). Têm cópias próprias das imagens.
    """
    CREATE TABLE templates (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        name          TEXT NOT NULL,
        source        TEXT NOT NULL DEFAULT '',
        options       TEXT NOT NULL DEFAULT '{}',
        note          TEXT,
        targets       TEXT NOT NULL DEFAULT '[]',
        topics        TEXT NOT NULL DEFAULT '[]',
        use_count     INTEGER NOT NULL DEFAULT 0,
        last_used_at  TEXT,
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
    );
    ALTER TABLE media ADD COLUMN template_id INTEGER REFERENCES templates(id) ON DELETE SET NULL;
    CREATE INDEX idx_media_template ON media(template_id);
    """,
]

# Colunas extras que não exigem nova versão do banco: versões antigas do app simplesmente as
# ignoram (sempre listam as colunas que usam), então abrir os dados com elas continua funcionando.
COMPATIBLE_COLUMNS: list[tuple[str, str, str]] = [
    ("chats", "owner", "INTEGER NOT NULL DEFAULT 0"),  # a conta é dona (criadora) do chat
    ("post_targets", "final_stats", "TEXT"),  # estatísticas salvas logo antes de apagar a mensagem
    ("folders", "share_key", "TEXT"),  # pastas compartilhadas entre as contas do app têm a mesma chave
]


class Database:
    def __init__(self, path: Path) -> None:
        self.path = path
        # Todo acesso acontece na thread do event loop; o flag permite apenas
        # o fechamento seguro a partir do handler de encerramento.
        self.conn = sqlite3.connect(str(path), check_same_thread=False, isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.conn.execute("PRAGMA journal_mode = WAL")
        self.conn.execute("PRAGMA synchronous = NORMAL")
        self.conn.execute("PRAGMA secure_delete = ON")
        try:
            self._migrate()
            self._ensure_columns()
        except BaseException:
            self.conn.close()
            raise

    @property
    def schema_version(self) -> int:
        return int(self.conn.execute("PRAGMA user_version").fetchone()[0])

    def _backup_before_migration(self, current: int) -> Path | None:
        """Cópia consistente do banco (API de backup do SQLite) antes de alterá-lo."""
        if current == 0:
            return None  # banco novo: nada a proteger
        folder = self.path.parent / "backups"
        folder.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
        target = folder / f"calendarpos-v{current}-{stamp}.db"
        dest = sqlite3.connect(str(target))
        try:
            self.conn.backup(dest)
        finally:
            dest.close()
        log.info("Backup do banco criado antes da migração: %s", target.name)
        for old in sorted(folder.glob("calendarpos-v*.db"), key=lambda p: p.stat().st_mtime)[:-KEEP_BACKUPS]:
            old.unlink(missing_ok=True)
        return target

    def _ensure_columns(self) -> None:
        for table, column, decl in COMPATIBLE_COLUMNS:
            existing = {r["name"] for r in self.conn.execute(f"PRAGMA table_info({table})")}
            if column not in existing:
                self.conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {decl}")

    def _migrate(self) -> None:
        current = self.schema_version
        latest = len(MIGRATIONS)
        if current > latest:
            raise DatabaseTooNewError(current, latest)
        if current < latest:
            self._backup_before_migration(current)
        for version, script in enumerate(MIGRATIONS, start=1):
            if version <= current:
                continue
            log.info("Aplicando migração v%s", version)
            # executescript faz COMMIT implícito antes de rodar; por isso o
            # BEGIN/COMMIT ficam dentro do próprio script (atômico).
            try:
                self.conn.executescript(f"BEGIN;{script};PRAGMA user_version = {int(version)};COMMIT;")
            except sqlite3.Error:
                if self.conn.in_transaction:
                    self.conn.execute("ROLLBACK")
                raise

    @contextmanager
    def transaction(self) -> Iterator[sqlite3.Connection]:
        self.conn.execute("BEGIN")
        try:
            yield self.conn
        except BaseException:
            self.conn.execute("ROLLBACK")
            raise
        else:
            self.conn.execute("COMMIT")

    def execute(self, sql: str, params: Iterable[Any] | dict[str, Any] = ()) -> sqlite3.Cursor:
        return self.conn.execute(sql, params)

    def one(self, sql: str, params: Iterable[Any] | dict[str, Any] = ()) -> sqlite3.Row | None:
        return self.conn.execute(sql, params).fetchone()

    def all(self, sql: str, params: Iterable[Any] | dict[str, Any] = ()) -> list[sqlite3.Row]:
        return self.conn.execute(sql, params).fetchall()

    def close(self) -> None:
        try:
            self.conn.close()
        except sqlite3.Error:
            pass
