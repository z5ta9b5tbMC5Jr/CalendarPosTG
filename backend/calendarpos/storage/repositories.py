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

# Destinos cujas mensagens ainda existem no Telegram (podem ser apagadas)
T_LIVE = (T_SENT, T_DELETE_FAILED)

# (chat_id, título, envio ISO, exclusão ISO | None)
# (chat_id, título, envio, exclusão, id do tópico, título do tópico)
TargetSpec = tuple[int, str, str, str | None, int | None, str | None]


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
            "forum": bool(row["forum"]),
            "owner": bool(row["owner"]),
            "defaultTopicId": row["default_topic_id"],
            "defaultTopicTitle": row["default_topic_title"],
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
                    INSERT INTO chats(id, raw_id, access_hash, kind, title, username, members, forum, owner,
                                      available, updated_at)
                    VALUES(:id, :raw_id, :access_hash, :kind, :title, :username, :members, :forum, :owner, 1,
                           :now)
                    ON CONFLICT(id) DO UPDATE SET
                        raw_id = excluded.raw_id, access_hash = excluded.access_hash, kind = excluded.kind,
                        title = excluded.title, username = excluded.username, members = excluded.members,
                        forum = excluded.forum, owner = excluded.owner, available = 1, updated_at = excluded.updated_at
                    """,
                    {**c, "forum": int(bool(c.get("forum"))), "owner": int(bool(c.get("owner"))), "now": now},
                )

    def set_default_topic(self, chat_id: int, topic_id: int | None, topic_title: str | None) -> None:
        self.db.execute(
            "UPDATE chats SET default_topic_id = ?, default_topic_title = ? WHERE id = ?",
            (topic_id, topic_title if topic_id is not None else None, chat_id),
        )

    def stats(self) -> list[dict[str, Any]]:
        """Números de cada destino: posts na fila, publicados e datas do último e do próximo envio."""
        rows = self.db.all(
            """
            SELECT t.chat_id,
                   SUM(CASE WHEN t.status = :pending AND p.status = :scheduled THEN 1 ELSE 0 END) AS scheduled,
                   SUM(CASE WHEN t.status IN (:sent, :delete_failed, :deleted) THEN 1 ELSE 0 END) AS published,
                   MAX(CASE WHEN t.status IN (:sent, :delete_failed, :deleted) THEN t.sent_at END) AS last_sent_at,
                   MIN(CASE WHEN t.status = :pending AND p.status = :scheduled THEN t.send_at END) AS next_send_at
              FROM post_targets t JOIN posts p ON p.id = t.post_id
             GROUP BY t.chat_id
            """,
            {
                "pending": T_PENDING, "scheduled": POST_SCHEDULED, "sent": T_SENT,
                "delete_failed": T_DELETE_FAILED, "deleted": T_DELETED,
            },
        )
        return [
            {
                "chatId": r["chat_id"],
                "scheduled": int(r["scheduled"] or 0),
                "published": int(r["published"] or 0),
                "lastSentAt": r["last_sent_at"],
                "nextSendAt": r["next_send_at"],
            }
            for r in rows
        ]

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

    def for_template(self, template_id: int) -> list[sqlite3.Row]:
        return self.db.all("SELECT * FROM media WHERE template_id = ? ORDER BY position", (template_id,))

    def attach_template(self, template_id: int, media_ids: list[str]) -> None:
        for pos, mid in enumerate(media_ids):
            self.db.execute("UPDATE media SET template_id = ?, position = ? WHERE id = ?", (template_id, pos, mid))

    def orphans_older_than(self, iso: str) -> list[sqlite3.Row]:
        return self.db.all(
            "SELECT * FROM media WHERE post_id IS NULL AND draft_id IS NULL AND template_id IS NULL"
            " AND created_at < ?",
            (iso,),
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


class TemplatesRepo:
    """Modelos de post: conteúdo pronto para reutilizar. Nunca vistos pelo agendador."""

    def __init__(self, db: Database, media: MediaRepo) -> None:
        self.db = db
        self.media = media

    def to_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "source": row["source"],
            "options": json.loads(row["options"] or "{}"),
            "note": row["note"],
            "targets": json.loads(row["targets"] or "[]"),
            "topics": json.loads(row["topics"] or "[]"),
            "media": [MediaRepo.to_dict(m) for m in self.media.for_template(row["id"])],
            "useCount": row["use_count"],
            "lastUsedAt": row["last_used_at"],
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
        }

    def get_row(self, template_id: int) -> sqlite3.Row | None:
        return self.db.one("SELECT * FROM templates WHERE id = ?", (template_id,))

    def get(self, template_id: int) -> dict[str, Any] | None:
        row = self.get_row(template_id)
        return self.to_dict(row) if row else None

    def list(self) -> list[dict[str, Any]]:
        rows = self.db.all("SELECT * FROM templates ORDER BY COALESCE(last_used_at, created_at) DESC, id DESC")
        return [self.to_dict(r) for r in rows]

    def count(self) -> int:
        return int(self.db.one("SELECT COUNT(*) AS n FROM templates")["n"])  # type: ignore[index]

    def save(self, template_id: int | None, data: dict[str, Any], media_ids: list[str] | None) -> tuple[int, list]:
        """Grava o modelo. Com media_ids, troca as imagens e devolve as antigas (para apagar os arquivos)."""
        now = now_iso()
        values = (
            data["name"], data["source"], json.dumps(data["options"]), data["note"],
            json.dumps(data["targets"]), json.dumps(data["topics"]),
        )
        old: list = []
        with self.db.transaction():
            if template_id is None:
                cur = self.db.execute(
                    "INSERT INTO templates(name, source, options, note, targets, topics, created_at, updated_at)"
                    " VALUES(?,?,?,?,?,?,?,?)",
                    (*values, now, now),
                )
                template_id = int(cur.lastrowid or 0)
            else:
                self.db.execute(
                    "UPDATE templates SET name=?, source=?, options=?, note=?, targets=?, topics=?, updated_at=?"
                    " WHERE id=?",
                    (*values, now, template_id),
                )
            if media_ids is not None:
                old = [r for r in self.media.for_template(template_id) if r["id"] not in media_ids]
                for row in old:
                    self.db.execute("DELETE FROM media WHERE id = ?", (row["id"],))
                self.media.attach_template(template_id, media_ids)
        return template_id, old

    def rename(self, template_id: int, name: str) -> None:
        self.db.execute("UPDATE templates SET name=?, updated_at=? WHERE id=?", (name, now_iso(), template_id))

    def mark_used(self, template_id: int) -> None:
        self.db.execute(
            "UPDATE templates SET use_count = use_count + 1, last_used_at = ? WHERE id = ?", (now_iso(), template_id)
        )

    def delete(self, template_id: int) -> list[sqlite3.Row]:
        """Remove o modelo e devolve as imagens dele (para apagar os arquivos)."""
        rows = self.media.for_template(template_id)
        with self.db.transaction():
            for row in rows:
                self.db.execute("DELETE FROM media WHERE id = ?", (row["id"],))
            self.db.execute("DELETE FROM templates WHERE id = ?", (template_id,))
        return rows


class FoldersRepo:
    """Pastas locais de chats: só organização dentro do app."""

    def __init__(self, db: Database) -> None:
        self.db = db

    def _chat_ids(self, folder_id: int) -> list[int]:
        rows = self.db.all(
            "SELECT chat_id FROM folder_chats WHERE folder_id = ? ORDER BY position, chat_id", (folder_id,)
        )
        return [r["chat_id"] for r in rows]

    def to_dict(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "color": row["color"],
            "emoji": row["emoji"],
            "position": row["position"],
            "chatIds": self._chat_ids(row["id"]),
            "shareKey": row["share_key"] if "share_key" in row.keys() else None,
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
        }

    def get(self, folder_id: int) -> dict[str, Any] | None:
        row = self.db.one("SELECT * FROM folders WHERE id = ?", (folder_id,))
        return self.to_dict(row) if row else None

    def list(self) -> list[dict[str, Any]]:
        return [self.to_dict(r) for r in self.db.all("SELECT * FROM folders ORDER BY position, id")]

    def count(self) -> int:
        return int(self.db.one("SELECT COUNT(*) AS n FROM folders")["n"])  # type: ignore[index]

    def name_taken(self, name: str, exclude_id: int | None) -> bool:
        row = self.db.one(
            "SELECT 1 FROM folders WHERE name = ? COLLATE NOCASE AND id IS NOT ?", (name, exclude_id)
        )
        return row is not None

    def save(self, folder_id: int | None, name: str, color: str, emoji: str | None, chat_ids: list[int]) -> int:
        now = now_iso()
        with self.db.transaction():
            if folder_id is None:
                pos = self.db.one("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM folders")["p"]  # type: ignore[index]
                cur = self.db.execute(
                    "INSERT INTO folders(name, color, emoji, position, created_at, updated_at) VALUES(?,?,?,?,?,?)",
                    (name, color, emoji, pos, now, now),
                )
                folder_id = int(cur.lastrowid or 0)
            else:
                self.db.execute(
                    "UPDATE folders SET name=?, color=?, emoji=?, updated_at=? WHERE id=?",
                    (name, color, emoji, now, folder_id),
                )
            self.db.execute("DELETE FROM folder_chats WHERE folder_id = ?", (folder_id,))
            for pos, chat_id in enumerate(chat_ids):
                self.db.execute(
                    "INSERT INTO folder_chats(folder_id, chat_id, position) VALUES(?,?,?)", (folder_id, chat_id, pos)
                )
        return folder_id

    def set_member(self, folder_id: int, chat_id: int, member: bool) -> None:
        with self.db.transaction():
            if member:
                pos = self.db.one(
                    "SELECT COALESCE(MAX(position), -1) + 1 AS p FROM folder_chats WHERE folder_id = ?", (folder_id,)
                )["p"]  # type: ignore[index]
                self.db.execute(
                    "INSERT OR IGNORE INTO folder_chats(folder_id, chat_id, position) VALUES(?,?,?)",
                    (folder_id, chat_id, pos),
                )
            else:
                self.db.execute("DELETE FROM folder_chats WHERE folder_id = ? AND chat_id = ?", (folder_id, chat_id))
            self.db.execute("UPDATE folders SET updated_at=? WHERE id=?", (now_iso(), folder_id))

    def reorder(self, ids: list[int]) -> None:
        with self.db.transaction():
            for pos, folder_id in enumerate(ids):
                self.db.execute("UPDATE folders SET position=? WHERE id=?", (pos, folder_id))

    def delete(self, folder_id: int) -> None:
        self.db.execute("DELETE FROM folders WHERE id = ?", (folder_id,))

    def by_share_key(self, key: str) -> dict[str, Any] | None:
        row = self.db.one("SELECT * FROM folders WHERE share_key = ?", (key,))
        return self.to_dict(row) if row else None

    def by_name(self, name: str) -> dict[str, Any] | None:
        row = self.db.one("SELECT * FROM folders WHERE name = ? COLLATE NOCASE", (name,))
        return self.to_dict(row) if row else None

    def set_share_key(self, folder_id: int, key: str | None) -> None:
        self.db.execute("UPDATE folders SET share_key=? WHERE id=?", (key, folder_id))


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
                "sendAt": r["send_at"],
                "deleteAt": r["delete_at"],
                "topicId": r["topic_id"],
                "topicTitle": r["topic_title"],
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
        """Posts agendados com ao menos um destino pendente cujo horário chegou."""
        return self.db.all(
            "SELECT p.* FROM posts p WHERE p.status = ? AND EXISTS ("
            " SELECT 1 FROM post_targets t WHERE t.post_id = p.id AND t.status = ? AND t.send_at <= ?)"
            " ORDER BY p.send_at",
            (POST_SCHEDULED, T_PENDING, now),
        )

    def due_for_delete(self, now: str) -> list[sqlite3.Row]:
        """Posts com mensagens publicadas cuja exclusão (por destino) venceu.

        Inclui posts ainda "agendados": com horário por destino, uns já podem ter sido
        publicados (e precisar ser apagados) enquanto outros aguardam o envio.
        """
        return self.db.all(
            "SELECT p.* FROM posts p WHERE p.status IN (?, ?, ?) AND EXISTS ("
            " SELECT 1 FROM post_targets t WHERE t.post_id = p.id AND t.status IN (?, ?)"
            " AND t.delete_at IS NOT NULL AND t.delete_at <= ?)"
            " ORDER BY p.delete_at",
            (POST_SENT, POST_PARTIAL, POST_SCHEDULED, *T_LIVE, now),
        )

    def stats(self, now: str) -> dict[str, Any]:
        counts = {r["status"]: r["n"] for r in self.db.all("SELECT status, COUNT(*) n FROM posts GROUP BY status")}
        nxt = self.db.one(
            "SELECT * FROM posts WHERE status = ? AND send_at >= ? ORDER BY send_at LIMIT 1",
            (POST_SCHEDULED, now),
        )
        pending_deletes = self.db.one(
            "SELECT COUNT(*) n FROM posts WHERE status IN (?, ?, ?) AND delete_at IS NOT NULL",
            (POST_SENT, POST_PARTIAL, POST_SCHEDULED),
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
        targets: list[TargetSpec],
        media_ids: list[str],
    ) -> int:
        now = now_iso()
        send_at, delete_at = _summary(targets)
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
        targets: list[TargetSpec],
        media_ids: list[str],
    ) -> None:
        send_at, delete_at = _summary(targets)
        with self.db.transaction():
            self.db.execute(
                "UPDATE posts SET source=?, html=?, options=?, note=?, send_at=?, delete_at=?, status=?, updated_at=? "
                "WHERE id=?",
                (source, html, json.dumps(options), note, send_at, delete_at, POST_SCHEDULED, now_iso(), post_id),
            )
            self._replace_targets(post_id, targets)
            self.media.attach(post_id, media_ids)

    def _replace_targets(self, post_id: int, targets: list[TargetSpec]) -> None:
        self.db.execute("DELETE FROM post_targets WHERE post_id = ?", (post_id,))
        for chat_id, title, send_at, delete_at, topic_id, topic_title in targets:
            self.db.execute(
                "INSERT INTO post_targets(post_id, chat_id, chat_title, status, send_at, delete_at, topic_id,"
                " topic_title) VALUES(?,?,?,?,?,?,?,?)",
                (post_id, chat_id, title, T_PENDING, send_at, delete_at, topic_id, topic_title),
            )

    def set_status(self, post_id: int, status: str) -> None:
        self.db.execute("UPDATE posts SET status=?, updated_at=? WHERE id=?", (status, now_iso(), post_id))

    def sync_schedule(self, post_id: int) -> None:
        """Recalcula o horário-resumo do post a partir dos destinos.

        send_at   = próximo envio pendente (ou o primeiro envio, se nada estiver pendente)
        delete_at = próxima exclusão de mensagens ainda vivas ou por enviar (ou nenhuma)
        """
        row = self.db.one(
            "SELECT"
            " (SELECT MIN(send_at) FROM post_targets WHERE post_id = :id AND status = :pending) AS next_send,"
            " (SELECT MIN(send_at) FROM post_targets WHERE post_id = :id) AS first_send,"
            " (SELECT MIN(delete_at) FROM post_targets WHERE post_id = :id AND delete_at IS NOT NULL"
            "   AND status IN (:pending, :sent, :delete_failed)) AS next_delete",
            {"id": post_id, "pending": T_PENDING, "sent": T_SENT, "delete_failed": T_DELETE_FAILED},
        )
        if row is None:
            return
        send_at = row["next_send"] or row["first_send"]
        if send_at:
            self.db.execute(
                "UPDATE posts SET send_at=?, delete_at=?, updated_at=? WHERE id=?",
                (send_at, row["next_delete"], now_iso(), post_id),
            )

    def set_pending_send_at(self, post_id: int, send_at: str) -> None:
        """Muda o envio de todos os destinos pendentes (ex.: "enviar agora", "tentar de novo")."""
        self.db.execute(
            "UPDATE post_targets SET send_at=? WHERE post_id=? AND status=?", (send_at, post_id, T_PENDING)
        )
        self.sync_schedule(post_id)

    def set_delete_at(self, post_id: int, delete_at: str | None) -> None:
        """Define (ou remove) a exclusão de todos os destinos cujas mensagens ainda existem ou virão."""
        self.db.execute(
            "UPDATE post_targets SET delete_at=? WHERE post_id=? AND status IN (?, ?, ?)",
            (delete_at, post_id, T_PENDING, *T_LIVE),
        )
        self.db.execute("UPDATE posts SET delete_at=?, updated_at=? WHERE id=?", (delete_at, now_iso(), post_id))
        self.sync_schedule(post_id)

    def reschedule_targets(self, post_id: int, changes: list[tuple[int, str, str | None]]) -> None:
        """Novo envio/exclusão de destinos (que voltam a ficar pendentes) e post de volta à fila."""
        with self.db.transaction():
            for target_id, send_at, delete_at in changes:
                self.db.execute(
                    "UPDATE post_targets SET status=?, send_at=?, delete_at=?, error=NULL WHERE id=? AND post_id=?",
                    (T_PENDING, send_at, delete_at, target_id, post_id),
                )
            self.db.execute("UPDATE posts SET status=?, updated_at=? WHERE id=?", (POST_SCHEDULED, now_iso(), post_id))
        self.sync_schedule(post_id)

    def set_target_delete_at(self, target_id: int, delete_at: str | None) -> None:
        self.db.execute("UPDATE post_targets SET delete_at=? WHERE id=?", (delete_at, target_id))

    def has_published(self, post_id: int) -> bool:
        """Algum destino já recebeu a mensagem (publicada ou já apagada)?"""
        row = self.db.one(
            "SELECT 1 FROM post_targets WHERE post_id=? AND status IN (?, ?, ?) LIMIT 1",
            (post_id, T_SENT, T_DELETE_FAILED, T_DELETED),
        )
        return row is not None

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

    def mark_target_missed(self, target_id: int) -> None:
        self.db.execute("UPDATE post_targets SET status=? WHERE id=?", (T_MISSED, target_id))

    def mark_target_failed(self, target_id: int, error: str) -> None:
        self.db.execute(
            "UPDATE post_targets SET status=?, error=? WHERE id=?", (T_FAILED, error[:500], target_id)
        )

    def mark_target_deleted(self, target_id: int) -> None:
        self.db.execute(
            "UPDATE post_targets SET status=?, error=NULL, deleted_at=? WHERE id=?", (T_DELETED, now_iso(), target_id)
        )

    def save_target_stats(self, target_id: int, stats: dict[str, Any]) -> None:
        """Guarda as métricas finais do destino (lidas logo antes de apagar a mensagem)."""
        self.db.execute("UPDATE post_targets SET final_stats=? WHERE id=?", (json.dumps(stats), target_id))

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


def _summary(targets: list[TargetSpec]) -> tuple[str, str | None]:
    """Horário-resumo do post: primeiro envio e primeira exclusão entre os destinos."""
    send_at = min(t[2] for t in targets)
    deletes = [t[3] for t in targets if t[3]]
    return send_at, (min(deletes) if deletes else None)
