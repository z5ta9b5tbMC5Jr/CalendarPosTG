# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Repositórios: única camada que escreve SQL. Sempre com parâmetros ligados.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import json
import sqlite3
from typing import Any

from ..config import SETTINGS_SCHEMA
from ..security.vault import Vault
from ..timeutil import now_iso
from .database import Database

# --------------------------------------------------------------------------- #
# Status
# --------------------------------------------------------------------------- #
POST_SCHEDULED = "scheduled"
POST_SENDING = "sending"
POST_SENT = "sent"
POST_PARTIAL = "partial"
POST_FAILED = "failed"
POST_CANCELLED = "cancelled"
POST_MISSED = "missed"
POST_DELETED = "deleted"

EDITABLE_STATUSES = (POST_SCHEDULED, POST_FAILED, POST_CANCELLED, POST_MISSED)

T_PENDING = "pending"
T_SENT = "sent"
T_FAILED = "failed"
T_DELETED = "deleted"
T_DELETE_FAILED = "delete_failed"
T_CANCELLED = "cancelled"
T_MISSED = "missed"


class SettingsRepo:
    def __init__(self, db: Database) -> None:
        self.db = db

    def all(self) -> dict[str, Any]:
        out = {k: default for k, (default, _) in SETTINGS_SCHEMA.items()}
        for row in self.db.all("SELECT key, value FROM settings"):
            if row["key"] in SETTINGS_SCHEMA:
                try:
                    out[row["key"]] = json.loads(row["value"])
                except json.JSONDecodeError:
                    pass
        return out

    def get(self, key: str) -> Any:
        return self.all().get(key)

    def set_many(self, values: dict[str, Any]) -> None:
        with self.db.transaction():
            for key, value in values.items():
                self.db.execute(
                    "INSERT INTO settings(key, value) VALUES(?, ?) "
                    "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (key, json.dumps(value)),
                )


class SecretsRepo:
    """Armazena segredos SEMPRE criptografados com o Vault."""

    def __init__(self, db: Database, vault: Vault) -> None:
        self.db = db
        self.vault = vault

    def get(self, key: str) -> str | None:
        row = self.db.one("SELECT value FROM secrets WHERE key = ?", (key,))
        return self.vault.decrypt(row["value"]) if row else None

    def set(self, key: str, value: str) -> None:
        self.db.execute(
            "INSERT INTO secrets(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, self.vault.encrypt(value)),
        )

    def delete(self, *keys: str) -> None:
        for key in keys:
            self.db.execute("DELETE FROM secrets WHERE key = ?", (key,))


class ChatsRepo:
    def __init__(self, db: Database) -> None:
        self.db = db

    @staticmethod
    def to_dict(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "kind": row["kind"],
            "title": row["title"],
            "username": row["username"],
            "members": row["members"],
            "favorite": bool(row["favorite"]),
            "available": bool(row["available"]),
        }

    def list(self, include_unavailable: bool = False) -> list[dict[str, Any]]:
        sql = "SELECT * FROM chats"
        if not include_unavailable:
            sql += " WHERE available = 1"
        sql += " ORDER BY favorite DESC, CASE kind WHEN 'self' THEN 1 ELSE 0 END, title COLLATE NOCASE"
        return [self.to_dict(r) for r in self.db.all(sql)]

    def get_row(self, chat_id: int) -> sqlite3.Row | None:
        return self.db.one("SELECT * FROM chats WHERE id = ?", (chat_id,))

    def replace_all(self, chats: list[dict[str, Any]]) -> None:
        now = now_iso()
        with self.db.transaction():
            self.db.execute("UPDATE chats SET available = 0")
            for c in chats:
                self.db.execute(
                    """
                    INSERT INTO chats(id, raw_id, access_hash, kind, title, username, members, available, updated_at)
                    VALUES(:id, :raw_id, :access_hash, :kind, :title, :username, :members, 1, :now)
                    ON CONFLICT(id) DO UPDATE SET
                        raw_id = excluded.raw_id, access_hash = excluded.access_hash, kind = excluded.kind,
                        title = excluded.title, username = excluded.username, members = excluded.members,
                        available = 1, updated_at = excluded.updated_at
                    """,
                    {**c, "now": now},
                )

    def set_favorite(self, chat_id: int, favorite: bool) -> None:
        self.db.execute("UPDATE chats SET favorite = ? WHERE id = ?", (int(favorite), chat_id))

    def clear(self) -> None:
        self.db.execute("DELETE FROM chats")


class MediaRepo:
    def __init__(self, db: Database) -> None:
        self.db = db

    @staticmethod
    def to_dict(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "mime": row["mime"],
            "size": row["size"],
            "width": row["width"],
            "height": row["height"],
            "position": row["position"],
        }

    def insert(self, media_id: str, filename: str, mime: str, size: int, width: int, height: int) -> None:
        self.db.execute(
            "INSERT INTO media(id, filename, mime, size, width, height, created_at) VALUES(?,?,?,?,?,?,?)",
            (media_id, filename, mime, size, width, height, now_iso()),
        )

    def get(self, media_id: str) -> sqlite3.Row | None:
        return self.db.one("SELECT * FROM media WHERE id = ?", (media_id,))

    def for_post(self, post_id: int) -> list[sqlite3.Row]:
        return self.db.all("SELECT * FROM media WHERE post_id = ? ORDER BY position", (post_id,))

    def attach(self, post_id: int, media_ids: list[str]) -> None:
        self.db.execute("UPDATE media SET post_id = NULL WHERE post_id = ?", (post_id,))
        for pos, mid in enumerate(media_ids):
            self.db.execute("UPDATE media SET post_id = ?, position = ? WHERE id = ?", (post_id, pos, mid))

    def for_draft(self, draft_id: int) -> list[sqlite3.Row]:
        return self.db.all("SELECT * FROM media WHERE draft_id = ? ORDER BY position", (draft_id,))

    def attach_draft(self, draft_id: int, media_ids: list[str]) -> None:
        self.db.execute("UPDATE media SET draft_id = NULL WHERE draft_id = ?", (draft_id,))
        for pos, mid in enumerate(media_ids):
            self.db.execute("UPDATE media SET draft_id = ?, position = ? WHERE id = ?", (draft_id, pos, mid))

    def orphans_older_than(self, iso: str) -> list[sqlite3.Row]:
        return self.db.all(
            "SELECT * FROM media WHERE post_id IS NULL AND draft_id IS NULL AND created_at < ?", (iso,)
        )

    def delete(self, media_id: str) -> None:
        self.db.execute("DELETE FROM media WHERE id = ?", (media_id,))


class DraftsRepo:
    """Rascunhos: conteúdo parcial, sem validação de publicação. Nunca vistos pelo agendador."""

    def __init__(self, db: Database, media: MediaRepo) -> None:
        self.db = db
        self.media = media

    def to_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "source": row["source"],
            "targets": json.loads(row["targets"] or "[]"),
            "options": json.loads(row["options"] or "{}"),
            "schedule": json.loads(row["schedule"] or "{}"),
            "note": row["note"],
            "media": [MediaRepo.to_dict(m) for m in self.media.for_draft(row["id"])],
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
        }

    def get_row(self, draft_id: int) -> sqlite3.Row | None:
        return self.db.one("SELECT * FROM drafts WHERE id = ?", (draft_id,))

    def get(self, draft_id: int) -> dict[str, Any] | None:
        row = self.get_row(draft_id)
        return self.to_dict(row) if row else None

    def list(self) -> list[dict[str, Any]]:
        return [self.to_dict(r) for r in self.db.all("SELECT * FROM drafts ORDER BY updated_at DESC, id DESC")]

    def count(self) -> int:
        return int(self.db.one("SELECT COUNT(*) AS n FROM drafts")["n"])  # type: ignore[index]

    def save(
        self,
        draft_id: int | None,
        source: str,
        targets: list[int],
        options: dict[str, Any],
        schedule: dict[str, Any],
        note: str | None,
        media_ids: list[str],
    ) -> int:
        now = now_iso()
        values = (source, json.dumps(targets), json.dumps(options), json.dumps(schedule), note)
        with self.db.transaction():
            if draft_id is None:
                cur = self.db.execute(
                    "INSERT INTO drafts(source, targets, options, schedule, note, created_at, updated_at) "
                    "VALUES(?,?,?,?,?,?,?)",
                    (*values, now, now),
                )
                draft_id = int(cur.lastrowid or 0)
            else:
                self.db.execute(
                    "UPDATE drafts SET source=?, targets=?, options=?, schedule=?, note=?, updated_at=? WHERE id=?",
                    (*values, now, draft_id),
                )
            self.media.attach_draft(draft_id, media_ids)
        return draft_id

    def delete(self, draft_id: int) -> list[sqlite3.Row]:
        """Apaga o rascunho e devolve as mídias que ficaram sem dono (para remover os arquivos)."""
        with self.db.transaction():
            loose = [m for m in self.media.for_draft(draft_id) if m["post_id"] is None]
            for m in loose:
                self.media.delete(m["id"])
            self.db.execute("DELETE FROM drafts WHERE id = ?", (draft_id,))
        return loose


class ActivityRepo:
    def __init__(self, db: Database) -> None:
        self.db = db

    def add(self, level: str, kind: str, message: str, post_id: int | None = None) -> dict[str, Any]:
        ts = now_iso()
        cur = self.db.execute(
            "INSERT INTO activity(ts, level, kind, message, post_id) VALUES(?,?,?,?,?)",
            (ts, level, kind, message[:2000], post_id),
        )
        # Mantém o histórico enxuto
        self.db.execute("DELETE FROM activity WHERE id <= ?", ((cur.lastrowid or 0) - 5000,))
        return {"id": cur.lastrowid, "ts": ts, "level": level, "kind": kind, "message": message, "postId": post_id}

    def list(self, limit: int = 100, before_id: int | None = None) -> list[dict[str, Any]]:
        if before_id:
            rows = self.db.all(
                "SELECT * FROM activity WHERE id < ? ORDER BY id DESC LIMIT ?", (before_id, limit)
            )
        else:
            rows = self.db.all("SELECT * FROM activity ORDER BY id DESC LIMIT ?", (limit,))
        return [
            {
                "id": r["id"],
                "ts": r["ts"],
                "level": r["level"],
                "kind": r["kind"],
                "message": r["message"],
                "postId": r["post_id"],
            }
            for r in rows
        ]

    def clear(self) -> None:
        self.db.execute("DELETE FROM activity")


class PostsRepo:
    def __init__(self, db: Database, media: MediaRepo) -> None:
        self.db = db
        self.media = media

    # ---------------------------------------------------------------- leitura
    def _targets(self, post_id: int) -> list[dict[str, Any]]:
        rows = self.db.all("SELECT * FROM post_targets WHERE post_id = ? ORDER BY id", (post_id,))
        return [
            {
                "id": r["id"],
                "chatId": r["chat_id"],
                "chatTitle": r["chat_title"],
                "status": r["status"],
                "messageIds": json.loads(r["message_ids"] or "[]"),
                "error": r["error"],
                "sentAt": r["sent_at"],
                "deletedAt": r["deleted_at"],
            }
            for r in rows
        ]

    def to_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "source": row["source"],
            "html": row["html"],
            "options": json.loads(row["options"] or "{}"),
            "note": row["note"],
            "sendAt": row["send_at"],
            "deleteAt": row["delete_at"],
            "status": row["status"],
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
            "targets": self._targets(row["id"]),
            "media": [MediaRepo.to_dict(m) for m in self.media.for_post(row["id"])],
        }

    def get_row(self, post_id: int) -> sqlite3.Row | None:
        return self.db.one("SELECT * FROM posts WHERE id = ?", (post_id,))

    def get(self, post_id: int) -> dict[str, Any] | None:
        row = self.get_row(post_id)
        return self.to_dict(row) if row else None

    def list(
        self,
        statuses: list[str] | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        search: str | None = None,
        limit: int = 200,
        offset: int = 0,
        order: str = "asc",
    ) -> list[dict[str, Any]]:
        where: list[str] = []
        params: list[Any] = []
        if statuses:
            where.append(f"status IN ({','.join('?' * len(statuses))})")
            params.extend(statuses)
        if date_from:
            where.append("(send_at >= ? OR (delete_at IS NOT NULL AND delete_at >= ?))")
            params.extend([date_from, date_from])
        if date_to:
            where.append("send_at < ?")
            params.append(date_to)
        if search:
            where.append("(source LIKE ? ESCAPE '\\' OR note LIKE ? ESCAPE '\\')")
            like = "%" + search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
            params.extend([like, like])
        sql = "SELECT * FROM posts"
        if where:
            sql += " WHERE " + " AND ".join(where)
        sql += f" ORDER BY send_at {'DESC' if order == 'desc' else 'ASC'}, id LIMIT ? OFFSET ?"
        params.extend([limit, offset])
        return [self.to_dict(r) for r in self.db.all(sql, params)]

    def due_for_send(self, now: str) -> list[sqlite3.Row]:
        return self.db.all(
            "SELECT * FROM posts WHERE status = ? AND send_at <= ? ORDER BY send_at", (POST_SCHEDULED, now)
        )

    def due_for_delete(self, now: str) -> list[sqlite3.Row]:
        return self.db.all(
            "SELECT * FROM posts WHERE status IN (?, ?) AND delete_at IS NOT NULL AND delete_at <= ? "
            "ORDER BY delete_at",
            (POST_SENT, POST_PARTIAL, now),
        )

    def stats(self, now: str) -> dict[str, Any]:
        counts = {r["status"]: r["n"] for r in self.db.all("SELECT status, COUNT(*) n FROM posts GROUP BY status")}
        nxt = self.db.one(
            "SELECT * FROM posts WHERE status = ? AND send_at >= ? ORDER BY send_at LIMIT 1",
            (POST_SCHEDULED, now),
        )
        pending_deletes = self.db.one(
            "SELECT COUNT(*) n FROM posts WHERE status IN (?, ?) AND delete_at IS NOT NULL",
            (POST_SENT, POST_PARTIAL),
        )
        return {
            "counts": counts,
            "next": self.to_dict(nxt) if nxt else None,
            "pendingDeletes": pending_deletes["n"] if pending_deletes else 0,
        }

    def stuck_sending(self) -> list[sqlite3.Row]:
        return self.db.all("SELECT * FROM posts WHERE status = ?", (POST_SENDING,))

    # ---------------------------------------------------------------- escrita
    def create(
        self,
        source: str,
        html: str,
        options: dict[str, Any],
        note: str | None,
        send_at: str,
        delete_at: str | None,
        targets: list[tuple[int, str]],
        media_ids: list[str],
    ) -> int:
        now = now_iso()
        with self.db.transaction():
            cur = self.db.execute(
                "INSERT INTO posts(source, html, options, note, send_at, delete_at, status, created_at, updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?)",
                (source, html, json.dumps(options), note, send_at, delete_at, POST_SCHEDULED, now, now),
            )
            post_id = int(cur.lastrowid or 0)
            self._replace_targets(post_id, targets)
            self.media.attach(post_id, media_ids)
        return post_id

    def update_content(
        self,
        post_id: int,
        source: str,
        html: str,
        options: dict[str, Any],
        note: str | None,
        send_at: str,
        delete_at: str | None,
        targets: list[tuple[int, str]],
        media_ids: list[str],
    ) -> None:
        with self.db.transaction():
            self.db.execute(
                "UPDATE posts SET source=?, html=?, options=?, note=?, send_at=?, delete_at=?, status=?, updated_at=? "
                "WHERE id=?",
                (source, html, json.dumps(options), note, send_at, delete_at, POST_SCHEDULED, now_iso(), post_id),
            )
            self._replace_targets(post_id, targets)
            self.media.attach(post_id, media_ids)

    def _replace_targets(self, post_id: int, targets: list[tuple[int, str]]) -> None:
        self.db.execute("DELETE FROM post_targets WHERE post_id = ?", (post_id,))
        for chat_id, title in targets:
            self.db.execute(
                "INSERT INTO post_targets(post_id, chat_id, chat_title, status) VALUES(?,?,?,?)",
                (post_id, chat_id, title, T_PENDING),
            )

    def set_status(self, post_id: int, status: str) -> None:
        self.db.execute("UPDATE posts SET status=?, updated_at=? WHERE id=?", (status, now_iso(), post_id))

    def set_send_at(self, post_id: int, send_at: str) -> None:
        self.db.execute("UPDATE posts SET send_at=?, updated_at=? WHERE id=?", (send_at, now_iso(), post_id))

    def set_delete_at(self, post_id: int, delete_at: str | None) -> None:
        self.db.execute("UPDATE posts SET delete_at=?, updated_at=? WHERE id=?", (delete_at, now_iso(), post_id))

    def set_targets_status(self, post_id: int, status: str, only: tuple[str, ...] | None = None) -> None:
        if only:
            # Somente placeholders "?" são interpolados; os valores vão como parâmetros.
            marks = ",".join("?" * len(only))
            self.db.execute(
                f"UPDATE post_targets SET status=? WHERE post_id=? AND status IN ({marks})",  # noqa: S608
                (status, post_id, *only),
            )
        else:
            self.db.execute("UPDATE post_targets SET status=? WHERE post_id=?", (status, post_id))

    def target_rows(self, post_id: int) -> list[sqlite3.Row]:
        return self.db.all("SELECT * FROM post_targets WHERE post_id = ? ORDER BY id", (post_id,))

    def mark_target_sent(self, target_id: int, message_ids: list[int]) -> None:
        self.db.execute(
            "UPDATE post_targets SET status=?, message_ids=?, error=NULL, sent_at=? WHERE id=?",
            (T_SENT, json.dumps(message_ids), now_iso(), target_id),
        )

    def mark_target_failed(self, target_id: int, error: str) -> None:
        self.db.execute(
            "UPDATE post_targets SET status=?, error=? WHERE id=?", (T_FAILED, error[:500], target_id)
        )

    def mark_target_deleted(self, target_id: int) -> None:
        self.db.execute(
            "UPDATE post_targets SET status=?, error=NULL, deleted_at=? WHERE id=?", (T_DELETED, now_iso(), target_id)
        )

    def mark_target_delete_failed(self, target_id: int, error: str) -> None:
        self.db.execute(
            "UPDATE post_targets SET status=?, error=? WHERE id=?", (T_DELETE_FAILED, error[:500], target_id)
        )

    def delete(self, post_id: int) -> list[sqlite3.Row]:
        """Remove o registro; devolve as mídias para limpeza de arquivos."""
        media = self.media.for_post(post_id)
        with self.db.transaction():
            for m in media:
                self.media.delete(m["id"])
            self.db.execute("DELETE FROM posts WHERE id = ?", (post_id,))
        return media
