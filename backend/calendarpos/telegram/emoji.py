# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Emojis Premium (custom emoji) dos pacotes adicionados à conta do usuário.

Lista os pacotes, os emojis de cada um e baixa os arquivos (TGS animado, WEBM
ou imagem) para a prévia e o seletor. Os arquivos ficam num cache descartável.
Ids de emoji são enviados como texto: passam de 2^53 e o JavaScript os corromperia.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import base64
import gzip
import logging
import time
from typing import TYPE_CHECKING, Any

from telethon.tl import functions
from telethon.tl import types as tl

from ..config import Paths
from ..i18n import _
from ..rpc.errors import RpcError

if TYPE_CHECKING:
    from .service import TelegramService

log = logging.getLogger(__name__)

PACKS_TTL = 600  # s
MAX_PACKS = 200
MAX_FILES_PER_CALL = 60
MAX_FILE_BYTES = 1024 * 1024
FALLBACK_ALT = "⭐"
DOWNLOAD_CONCURRENCY = 10
KINDS = {"application/x-tgsticker": "tgs", "video/webm": "webm"}


def _kind(doc: Any) -> str:
    return KINDS.get(getattr(doc, "mime_type", ""), "image")


def _alt(doc: Any) -> str:
    for attr in getattr(doc, "attributes", []) or []:
        if isinstance(attr, tl.DocumentAttributeCustomEmoji) and attr.alt:
            return attr.alt
    return FALLBACK_ALT


class CustomEmojiService:
    def __init__(self, telegram: TelegramService, paths: Paths) -> None:
        self.telegram = telegram
        self.paths = paths
        self._packs: tuple[float, list[dict[str, Any]], dict[int, Any]] | None = None
        self._docs: dict[int, Any] = {}
        self._sem = asyncio.Semaphore(DOWNLOAD_CONCURRENCY)
        # Downloads em andamento: o mesmo emoji nunca é baixado duas vezes ao mesmo tempo
        self._inflight: dict[int, asyncio.Task[dict[str, Any] | None]] = {}

    def _client(self) -> Any:
        client = self.telegram._require_ready()
        if not (self.telegram.user or {}).get("premium"):
            raise RpcError("premium", _("Emojis Premium exigem uma conta com Telegram Premium."))
        return client

    async def packs(self, refresh: bool = False) -> list[dict[str, Any]]:
        client = self._client()
        if self._packs and not refresh and time.monotonic() - self._packs[0] < PACKS_TTL:
            return self._packs[1]
        res = await client(functions.messages.GetEmojiStickersRequest(hash=0))
        sets = [s for s in getattr(res, "sets", []) if not s.archived][:MAX_PACKS]
        out = [
            {
                "id": str(s.id),
                "title": s.title,
                "shortName": s.short_name,
                "count": s.count,
                "thumbId": str(s.thumb_document_id) if s.thumb_document_id else None,
            }
            for s in sets
        ]
        self._packs = (time.monotonic(), out, {s.id: s for s in sets})
        return out

    async def pack(self, pack_id: int) -> list[dict[str, Any]]:
        client = self._client()
        if self._packs is None:
            await self.packs()
        assert self._packs is not None
        sset = self._packs[2].get(pack_id)
        if sset is None:
            raise RpcError("not_found", _("Pacote de emojis não encontrado. Atualize a lista."))
        res = await client(
            functions.messages.GetStickerSetRequest(
                stickerset=tl.InputStickerSetID(id=sset.id, access_hash=sset.access_hash), hash=0
            )
        )
        out = []
        for doc in res.documents:
            self._docs[doc.id] = doc
            out.append({"id": str(doc.id), "alt": _alt(doc), "kind": _kind(doc)})
        # Já começa a baixar o pacote inteiro (na ordem da grade) enquanto a tela abre
        for doc in res.documents:
            if self._cached(doc.id) is None:
                self._fetch(client, doc)
        return out

    def _cached(self, doc_id: int) -> dict[str, Any] | None:
        for kind, ext in (("tgs", "json"), ("webm", "webm"), ("image", "webp")):
            f = self.paths.emoji / f"{doc_id}.{ext}"
            if f.exists():
                return self._encode(doc_id, kind, f.read_bytes())
        return None

    @staticmethod
    def _encode(doc_id: int, kind: str, raw: bytes) -> dict[str, Any]:
        if kind == "tgs":
            data = raw.decode("utf-8")
        elif kind == "webm":
            data = "data:video/webm;base64," + base64.b64encode(raw).decode("ascii")
        else:
            data = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")
        return {"id": str(doc_id), "kind": kind, "data": data}

    async def _download(self, client: Any, doc: Any) -> dict[str, Any] | None:
        async with self._sem:
            try:
                raw = await client.download_media(doc, file=bytes)
            except Exception as exc:  # noqa: BLE001
                log.debug("Emoji %s indisponível: %s", doc.id, type(exc).__name__)
                return None
        if not raw or len(raw) > MAX_FILE_BYTES:
            return None
        kind = _kind(doc)
        if kind == "tgs":
            try:
                raw = gzip.decompress(raw)
            except OSError:
                return None
            if len(raw) > MAX_FILE_BYTES * 4:
                return None
        ext = {"tgs": "json", "webm": "webm"}.get(kind, "webp")
        (self.paths.emoji / f"{doc.id}.{ext}").write_bytes(raw)
        return self._encode(doc.id, kind, raw)

    async def files(self, ids: list[int]) -> list[dict[str, Any]]:
        """Arquivos para exibir (do cache, ou baixados do Telegram)."""
        ids = list(dict.fromkeys(ids))[:MAX_FILES_PER_CALL]
        out: list[dict[str, Any]] = []
        missing: list[int] = []
        for doc_id in ids:
            hit = self._cached(doc_id)
            if hit:
                out.append(hit)
            else:
                missing.append(doc_id)
        if not missing or not self.telegram.ready:
            return out
        client = self.telegram._require_ready()  # para exibir basta estar conectado
        unknown = [i for i in missing if i not in self._docs]
        if unknown:
            try:
                for doc in await client(functions.messages.GetCustomEmojiDocumentsRequest(document_id=unknown)):
                    self._docs[doc.id] = doc
            except Exception as exc:  # noqa: BLE001
                log.debug("Falha ao buscar emojis: %s", type(exc).__name__)
        docs = [self._docs[i] for i in missing if i in self._docs]
        results = await asyncio.gather(*(self._fetch(client, d) for d in docs))
        out.extend(r for r in results if r)
        return out

    def _fetch(self, client: Any, doc: Any) -> asyncio.Task[dict[str, Any] | None]:
        task = self._inflight.get(doc.id)
        if task is None:
            task = asyncio.ensure_future(self._download(client, doc))
            self._inflight[doc.id] = task
            task.add_done_callback(lambda _t, i=doc.id: self._inflight.pop(i, None))
        return task

    def clear_cache(self) -> None:
        """Ao sair da conta: esquece os pacotes dela e apaga os arquivos baixados."""
        self._packs = None
        self._docs.clear()
        for task in self._inflight.values():
            task.cancel()
        self._inflight.clear()
        for f in self.paths.emoji.glob("*"):
            f.unlink(missing_ok=True)
