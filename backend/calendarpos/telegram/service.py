# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Cliente Telegram (conta de usuário, MTProto via Telethon).

- A sessão é uma StringSession guardada CRIPTOGRAFADA no banco (SecretsRepo).
- api_id/api_hash são fornecidos pelo próprio usuário (my.telegram.org) e
  também ficam criptografados. Nada disso é logado ou enviado à interface.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import base64
import logging
import platform
from collections.abc import Callable
from pathlib import Path
from typing import Any

from telethon import TelegramClient, utils
from telethon import errors as te
from telethon.sessions import StringSession
from telethon.tl import functions
from telethon.tl import types as tl

from .. import __version__
from ..config import APP_NAME, Paths
from ..i18n import _
from ..rpc.errors import RpcError
from ..storage.repositories import ChatsRepo, SecretsRepo
from .errors import translate
from .formatting import parse_html

log = logging.getLogger(__name__)

GENERAL_TOPIC_ID = 1
MAX_TOPIC_PAGES = 10

S_API_ID = "api_id"
S_API_HASH = "api_hash"
S_SESSION = "session"

STATE_UNCONFIGURED = "unconfigured"  # sem api_id/api_hash
STATE_LOGGED_OUT = "logged_out"
STATE_CONNECTING = "connecting"
STATE_READY = "ready"
STATE_OFFLINE = "offline"


class TelegramService:
    def __init__(
        self,
        secrets: SecretsRepo,
        chats: ChatsRepo,
        paths: Paths,
        emit: Callable[[str, Any], None],
    ) -> None:
        self.secrets = secrets
        self.chats = chats
        self.paths = paths
        self.emit = emit
        self.client: TelegramClient | None = None
        self.user: dict[str, Any] | None = None
        self.state = STATE_UNCONFIGURED
        self._phone: str | None = None
        self._phone_code_hash: str | None = None
        self._lock = asyncio.Lock()
        self._send_lock = asyncio.Lock()

    # ------------------------------------------------------------------ estado
    def _set_state(self, state: str) -> None:
        if state != self.state:
            self.state = state
            self.emit("telegram.state", self.status())

    def status(self) -> dict[str, Any]:
        return {
            "state": self.state,
            "configured": self._has_credentials(),
            # Offline com sessão salva continua "autorizado" (sem internet ≠ deslogado)
            "authorized": self.state == STATE_READY
            or (self.state in (STATE_OFFLINE, STATE_CONNECTING) and self._has_session()),
            "user": self.user,
        }

    @property
    def ready(self) -> bool:
        return self.state == STATE_READY and self.client is not None

    def _has_session(self) -> bool:
        try:
            return bool(self.secrets.get(S_SESSION))
        except Exception:  # noqa: BLE001
            return False

    def _has_credentials(self) -> bool:
        try:
            return bool(self.secrets.get(S_API_ID) and self.secrets.get(S_API_HASH))
        except Exception:  # noqa: BLE001
            return False

    # ------------------------------------------------------------------ cliente
    async def _build_client(self) -> TelegramClient:
        api_id = self.secrets.get(S_API_ID)
        api_hash = self.secrets.get(S_API_HASH)
        if not api_id or not api_hash:
            raise RpcError("not_configured", _("Configure seu API ID e API Hash primeiro."))
        session = StringSession(self.secrets.get(S_SESSION) or None)
        client = TelegramClient(
            session,
            int(api_id),
            api_hash,
            device_model=f"{APP_NAME} Desktop",
            system_version=f"{platform.system()} {platform.release()}",
            app_version=__version__,
            lang_code="pt",
            system_lang_code="pt-BR",
            receive_updates=False,
            flood_sleep_threshold=30,
            request_retries=3,
            connection_retries=3,
            auto_reconnect=True,
        )
        # IMPORTANTE: desliga o parse_mode padrão (markdown) — sempre enviamos
        # texto puro + entidades já sanitizadas por formatting.parse_html.
        client.parse_mode = None
        return client

    async def _ensure_connected(self) -> TelegramClient:
        if self.client is None:
            self.client = await self._build_client()
        if not self.client.is_connected():
            try:
                await self.client.connect()
            except Exception as exc:
                raise translate(exc) from exc
        return self.client

    def _save_session(self) -> None:
        if self.client is not None:
            saved = self.client.session.save()
            if saved:
                self.secrets.set(S_SESSION, saved)

    async def start(self) -> None:
        """Tenta restaurar a sessão salva ao iniciar o app."""
        if not self._has_credentials():
            self._set_state(STATE_UNCONFIGURED)
            return
        if not self.secrets.get(S_SESSION):
            self._set_state(STATE_LOGGED_OUT)
            return
        self._set_state(STATE_CONNECTING)
        try:
            client = await self._ensure_connected()
            if await client.is_user_authorized():
                await self._load_me()
                self._set_state(STATE_READY)
            else:
                self.secrets.delete(S_SESSION)
                self._set_state(STATE_LOGGED_OUT)
        except RpcError as err:
            log.warning("Não foi possível conectar ao Telegram: %s", err.code)
            self._set_state(STATE_OFFLINE)

    async def reconnect_if_needed(self) -> None:
        if self.state == STATE_OFFLINE:
            await self.start()

    async def stop(self) -> None:
        if self.client is not None:
            try:
                self._save_session()
                await self.client.disconnect()
            except Exception:  # noqa: BLE001
                log.exception("Erro ao desconectar")
            self.client = None

    # ------------------------------------------------------------------ login
    async def set_credentials(self, api_id: int, api_hash: str) -> dict[str, Any]:
        async with self._lock:
            await self.stop()
            self.secrets.set(S_API_ID, str(api_id))
            self.secrets.set(S_API_HASH, api_hash)
            self.secrets.delete(S_SESSION)
            self.user = None
            self._set_state(STATE_LOGGED_OUT)
            return self.status()

    async def reset_credentials(self) -> dict[str, Any]:
        async with self._lock:
            await self.stop()
            self.secrets.delete(S_API_ID, S_API_HASH, S_SESSION)
            self.user = None
            self._set_state(STATE_UNCONFIGURED)
            return self.status()

    async def send_code(self, phone: str) -> dict[str, Any]:
        async with self._lock:
            client = await self._ensure_connected()
            try:
                sent = await client.send_code_request(phone)
            except Exception as exc:
                raise translate(exc) from exc
            self._phone = phone
            self._phone_code_hash = sent.phone_code_hash
            kind = type(sent.type).__name__.replace("SentCodeType", "").lower()
            return {"codeType": kind, "timeout": getattr(sent, "timeout", None)}

    async def sign_in(self, code: str) -> dict[str, Any]:
        async with self._lock:
            if not self._phone or not self._phone_code_hash:
                raise RpcError("no_code", _("Solicite o código primeiro."))
            client = await self._ensure_connected()
            try:
                await client.sign_in(phone=self._phone, code=code, phone_code_hash=self._phone_code_hash)
            except te.SessionPasswordNeededError:
                hint = None
                try:
                    pwd = await client(functions.account.GetPasswordRequest())
                    hint = pwd.hint
                except Exception as exc:  # noqa: BLE001
                    log.debug("Dica de senha indisponível: %s", type(exc).__name__)
                return {"status": "password", "hint": hint}
            except Exception as exc:
                raise translate(exc) from exc
            return await self._after_login()

    async def check_password(self, password: str) -> dict[str, Any]:
        async with self._lock:
            client = await self._ensure_connected()
            try:
                await client.sign_in(password=password)
            except Exception as exc:
                raise translate(exc) from exc
            return await self._after_login()

    async def _after_login(self) -> dict[str, Any]:
        self._phone = None
        self._phone_code_hash = None
        self._save_session()
        await self._load_me()
        self._set_state(STATE_READY)
        return {"status": "ok", "user": self.user}

    async def logout(self) -> dict[str, Any]:
        async with self._lock:
            if self.client is not None:
                try:
                    await self._ensure_connected()
                    await self.client.log_out()
                except Exception:  # noqa: BLE001
                    log.warning("Falha ao encerrar sessão remotamente; limpando localmente.")
                self.client = None
            self.secrets.delete(S_SESSION)
            self.chats.clear()
            self.user = None
            self._set_state(STATE_LOGGED_OUT if self._has_credentials() else STATE_UNCONFIGURED)
            return self.status()

    async def _load_me(self) -> None:
        assert self.client is not None
        me = await self.client.get_me()
        avatar = None
        try:
            data = await self.client.download_profile_photo(me, file=bytes, download_big=False)
            if data:
                avatar = "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")
        except Exception as exc:  # noqa: BLE001
            log.debug("Foto de perfil indisponível: %s", type(exc).__name__)
        phone = me.phone or ""
        self.user = {
            "id": me.id,
            "firstName": me.first_name or "",
            "lastName": me.last_name or "",
            "username": me.username,
            # Exibimos só o final do número na interface
            "phoneMasked": ("•••• " + phone[-4:]) if len(phone) >= 4 else None,
            "premium": bool(getattr(me, "premium", False)),
            "avatar": avatar,
        }

    def _require_ready(self) -> TelegramClient:
        if not self.ready or self.client is None:
            raise RpcError("not_ready", _("Conta do Telegram não conectada."))
        return self.client

    # ------------------------------------------------------------------ chats
    async def fetch_chats(self) -> list[dict[str, Any]]:
        client = self._require_ready()
        out: list[dict[str, Any]] = []
        me = self.user or {}
        out.append(
            {
                "id": int(me.get("id", 0)),
                "raw_id": int(me.get("id", 0)),
                "access_hash": None,
                "kind": "self",
                "title": _("Mensagens salvas"),
                "username": None,
                "members": None,
            }
        )
        try:
            async for dialog in client.iter_dialogs(ignore_migrated=True):
                ent = dialog.entity
                kind = _postable_kind(ent)
                if kind is None:
                    continue
                out.append(
                    {
                        "id": utils.get_peer_id(ent),
                        "raw_id": ent.id,
                        "access_hash": getattr(ent, "access_hash", None),
                        "kind": kind,
                        "title": (getattr(ent, "title", None) or _("Sem título"))[:255],
                        "username": getattr(ent, "username", None),
                        "members": getattr(ent, "participants_count", None),
                        # Supergrupo com tópicos: o post precisa ir para um tópico específico
                        "forum": bool(kind == "megagroup" and getattr(ent, "forum", False)),
                        "owner": bool(getattr(ent, "creator", False)),
                    }
                )
        except Exception as exc:
            raise translate(exc) from exc
        return out

    async def fetch_topics(self, chat_id: int) -> list[dict[str, Any]]:
        """Tópicos de um grupo-fórum (fixados primeiro). O "Geral" tem id 1."""
        client = self._require_ready()
        row = self.chats.get_row(chat_id)
        if row is None or not row["forum"]:
            raise RpcError("not_forum", _("Este grupo não usa tópicos."))
        peer = self._input_peer(chat_id)
        topics: list[dict[str, Any]] = []
        offset_date, offset_id, offset_topic = None, 0, 0
        try:
            for _page in range(MAX_TOPIC_PAGES):
                res = await client(
                    functions.messages.GetForumTopicsRequest(
                        peer=peer, offset_date=offset_date, offset_id=offset_id, offset_topic=offset_topic, limit=100
                    )
                )
                page = [t for t in res.topics if isinstance(t, tl.ForumTopic)]
                for t in page:
                    if getattr(t, "hidden", False) and t.id != GENERAL_TOPIC_ID:
                        continue
                    topics.append({
                        "id": t.id,
                        "title": (t.title or _("Sem título"))[:128],
                        "iconColor": t.icon_color,
                        "closed": bool(t.closed),
                        "pinned": bool(t.pinned),
                    })
                if len(page) < 100 or len(topics) >= res.count:
                    break
                last = page[-1]
                offset_date, offset_id, offset_topic = last.date, last.top_message, last.id
        except Exception as exc:
            raise translate(exc) from exc
        unique = {t["id"]: t for t in topics}
        return sorted(unique.values(), key=lambda t: (not t["pinned"], t["id"] != GENERAL_TOPIC_ID))

    def _input_peer(self, chat_id: int) -> Any:
        row = self.chats.get_row(chat_id)
        if row is None:
            raise RpcError("chat_unknown", _("Destino não encontrado. Atualize a lista de canais."))
        kind = row["kind"]
        if kind == "self":
            return tl.InputPeerSelf()
        if kind == "group":
            return tl.InputPeerChat(chat_id=row["raw_id"])
        if row["access_hash"] is None:
            raise RpcError("chat_unknown", _("Dados do canal incompletos. Atualize a lista de canais."))
        return tl.InputPeerChannel(channel_id=row["raw_id"], access_hash=row["access_hash"])

    async def avatar(self, chat_id: int) -> str | None:
        cache = self.paths.avatars / f"{int(chat_id)}.jpg"
        if cache.exists():
            return "data:image/jpeg;base64," + base64.b64encode(cache.read_bytes()).decode("ascii")
        if not self.ready:
            return None
        client = self._require_ready()
        try:
            peer = self._input_peer(chat_id)
            data = await client.download_profile_photo(peer, file=bytes, download_big=False)
        except Exception:  # noqa: BLE001
            return None
        if not data:
            return None
        cache.write_bytes(data)
        return "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")

    def clear_avatar_cache(self) -> None:
        for f in self.paths.avatars.glob("*.jpg"):
            f.unlink(missing_ok=True)

    # ------------------------------------------------------------------ envio
    async def send_post(
        self,
        chat_id: int,
        html: str,
        media_paths: list[Path],
        options: dict[str, Any],
        topic_id: int | None = None,
    ) -> list[int]:
        client = self._require_ready()
        text, entities = parse_html(html)
        peer = self._input_peer(chat_id)
        # Tópico: responde à mensagem-raiz dele. O "Geral" (id 1) recebe sem resposta.
        reply_to = topic_id if topic_id and topic_id != GENERAL_TOPIC_ID else None
        silent = bool(options.get("silent"))
        async with self._send_lock:
            try:
                if media_paths:
                    files = [str(p) for p in media_paths]
                    if len(files) == 1:
                        res = await client.send_file(
                            peer, files[0], caption=text, formatting_entities=entities, silent=silent,
                            reply_to=reply_to,
                        )
                    else:
                        # Álbum: legenda vai na primeira imagem; entidades como lista de listas
                        captions = [text] + [""] * (len(files) - 1)
                        ents = [entities] + [[] for _f in files[1:]]
                        res = await client.send_file(
                            peer, files, caption=captions, formatting_entities=ents, silent=silent,
                            reply_to=reply_to,
                        )
                else:
                    res = await client.send_message(
                        peer,
                        text,
                        formatting_entities=entities,
                        link_preview=not bool(options.get("disablePreview")),
                        silent=silent,
                        reply_to=reply_to,
                    )
            except Exception as exc:
                raise translate(exc) from exc

            messages = res if isinstance(res, list) else [res]
            ids = [m.id for m in messages if m is not None]
            if options.get("pin") and ids:
                try:
                    await client.pin_message(peer, ids[0], notify=False)
                except Exception:  # noqa: BLE001
                    log.warning("Post enviado, mas não foi possível fixar.")
            return ids

    async def delete_messages(self, chat_id: int, message_ids: list[int]) -> None:
        client = self._require_ready()
        peer = self._input_peer(chat_id)
        try:
            await client.delete_messages(peer, message_ids, revoke=True)
        except Exception as exc:
            raise translate(exc) from exc


def _postable_kind(ent: Any) -> str | None:
    """Retorna o tipo se o usuário pode postar no chat; senão None."""
    if isinstance(ent, tl.Channel):
        if getattr(ent, "left", False):
            return None
        if ent.broadcast:
            rights = ent.admin_rights
            if ent.creator or (rights is not None and rights.post_messages):
                return "channel"
            return None
        # Supergrupo
        if ent.creator or ent.admin_rights is not None:
            return "megagroup"
        banned = ent.banned_rights or ent.default_banned_rights
        if banned is not None and banned.send_messages:
            return None
        return "megagroup"
    if isinstance(ent, tl.Chat):
        if getattr(ent, "deactivated", False) or getattr(ent, "left", False):
            return None
        dbr = getattr(ent, "default_banned_rights", None)
        if dbr is not None and dbr.send_messages and not (ent.creator or ent.admin_rights):
            return None
        return "group"
    return None
