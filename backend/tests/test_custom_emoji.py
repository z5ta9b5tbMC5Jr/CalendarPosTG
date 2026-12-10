# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Emojis Premium: entidade no envio, pacotes da conta e cache dos arquivos.

Desenvolvido por: Bypass-dev
"""

import asyncio
import gzip
from types import SimpleNamespace

import pytest
from telethon.tl import types as tl

from calendarpos.config import Paths
from calendarpos.rpc.errors import RpcError
from calendarpos.telegram.emoji import CustomEmojiService
from calendarpos.telegram.formatting import parse_html

BIG_ID = 5368324170671202286  # > 2^53: precisa trafegar como texto


def test_tg_emoji_becomes_custom_emoji_entity():
    text, ents = parse_html(f'<b>Oferta <tg-emoji emoji-id="{BIG_ID}">🔥</tg-emoji></b> hoje')
    assert text == "Oferta 🔥 hoje"
    emoji = [e for e in ents if isinstance(e, tl.MessageEntityCustomEmoji)]
    assert len(emoji) == 1 and emoji[0].document_id == BIG_ID
    assert emoji[0].offset == 7 and emoji[0].length == 2  # 🔥 ocupa 2 unidades UTF-16


@pytest.mark.parametrize("bad", ["abc", "-5", "0", "9" * 25, ""])
def test_invalid_emoji_id_is_plain_text(bad):
    text, ents = parse_html(f'<tg-emoji emoji-id="{bad}">🔥</tg-emoji>')
    assert text == "🔥" and not ents


def doc(i, mime="application/x-tgsticker", alt="😎"):
    return SimpleNamespace(id=i, mime_type=mime, attributes=[tl.DocumentAttributeCustomEmoji(alt=alt, stickerset=None)])


class FakeClient:
    def __init__(self):
        self.downloads = 0
        self.sets = [
            tl.StickerSet(id=10, access_hash=1, title="Neon", short_name="neon", count=2, hash=0, emojis=True,
                          thumb_document_id=BIG_ID),
            tl.StickerSet(id=11, access_hash=1, title="Velho", short_name="old", count=1, hash=0, archived=True),
        ]

    async def __call__(self, req):
        name = type(req).__name__
        if name == "GetEmojiStickersRequest":
            return SimpleNamespace(sets=self.sets)
        if name == "GetStickerSetRequest":
            return SimpleNamespace(documents=[doc(BIG_ID), doc(7, "image/webp", "💎")])
        if name == "GetCustomEmojiDocumentsRequest":
            return [doc(i, "video/webm") for i in req.document_id]
        raise AssertionError(name)

    async def download_media(self, d, file=bytes):
        self.downloads += 1
        return gzip.compress(b'{"v":"5"}') if d.mime_type == "application/x-tgsticker" else b"RAW"


@pytest.fixture()
def svc(tmp_path):
    paths = Paths(tmp_path)
    paths.ensure()
    client = FakeClient()
    tg = SimpleNamespace(user={"premium": True}, ready=True, _require_ready=lambda: client)
    return CustomEmojiService(tg, paths), client, tg


def test_packs_and_files_with_cache(svc):
    s, client, _ = svc
    packs = asyncio.run(s.packs())
    assert packs == [{"id": "10", "title": "Neon", "shortName": "neon", "count": 2, "thumbId": str(BIG_ID)}]
    items = asyncio.run(s.pack(10))
    assert items[0] == {"id": str(BIG_ID), "alt": "😎", "kind": "tgs"} and items[1]["kind"] == "image"
    files = {f["id"]: f for f in asyncio.run(s.files([BIG_ID, 7, 99]))}
    assert files[str(BIG_ID)]["data"] == '{"v":"5"}'  # TGS já descompactado para o lottie
    assert files["7"]["data"].startswith("data:image/webp;base64,")
    assert files["99"]["data"].startswith("data:video/webm;base64,")  # buscado por id (post salvo)
    n = client.downloads
    asyncio.run(s.files([BIG_ID, 7, 99]))
    assert client.downloads == n  # segunda vez vem do cache em disco
    s.clear_cache()
    assert not list(s.paths.emoji.iterdir())


def test_requires_premium(svc):
    s, _, tg = svc
    tg.user = {"premium": False}
    with pytest.raises(RpcError):
        asyncio.run(s.packs())
