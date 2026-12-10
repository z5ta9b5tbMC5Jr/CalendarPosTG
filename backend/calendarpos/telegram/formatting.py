# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Conversão do HTML restrito gerado pelo editor em (texto, entidades) do Telegram.

Atua também como SANITIZADOR: só um conjunto fechado de tags vira formatação;
qualquer outra tag é descartada (o texto interno é mantido como texto puro) e
links só aceitam esquemas seguros. Como enviamos texto + entidades (e não HTML
bruto) ao Telegram, nada do HTML de entrada é repassado literalmente.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from html.parser import HTMLParser
from urllib.parse import urlparse

from telethon import helpers
from telethon.tl import types as tl

SAFE_URL_SCHEMES = {"http", "https", "tg", "mailto"}
MAX_URL_LENGTH = 2048
MAX_NESTING = 32

_SIMPLE_TAGS: dict[str, type] = {
    "b": tl.MessageEntityBold,
    "strong": tl.MessageEntityBold,
    "i": tl.MessageEntityItalic,
    "em": tl.MessageEntityItalic,
    "u": tl.MessageEntityUnderline,
    "ins": tl.MessageEntityUnderline,
    "s": tl.MessageEntityStrike,
    "strike": tl.MessageEntityStrike,
    "del": tl.MessageEntityStrike,
    "tg-spoiler": tl.MessageEntitySpoiler,
}


def is_safe_url(url: str) -> bool:
    if not url or len(url) > MAX_URL_LENGTH or any(c in url for c in "\r\n\t\x00"):
        return False
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme.lower() not in SAFE_URL_SCHEMES:
        return False
    if parsed.scheme.lower() in {"http", "https"} and not parsed.netloc:
        return False
    return True


class _Parser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.text = ""
        self.entities: list = []
        self._stack: list[tuple[str, object | None]] = []

    # O texto é acumulado já com surrogates (cada unidade UTF-16 = 1 char),
    # de modo que os offsets batem com o que o Telegram espera.
    def handle_data(self, data: str) -> None:
        self.text += data

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "br":
            self.text += "\n"

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "br":
            self.text += "\n"
            return
        if len(self._stack) >= MAX_NESTING:
            self._stack.append((tag, None))
            return

        a = {k: (v or "") for k, v in attrs}
        offset = len(self.text)
        entity: object | None = None

        if tag in _SIMPLE_TAGS:
            entity = _SIMPLE_TAGS[tag](offset=offset, length=0)
        elif tag == "span" and a.get("class") == "tg-spoiler":
            entity = tl.MessageEntitySpoiler(offset=offset, length=0)
        elif tag == "code":
            # <pre><code class="language-x"> vira um único Pre com linguagem
            if self._stack and self._stack[-1][0] == "pre" and isinstance(self._stack[-1][1], tl.MessageEntityPre):
                cls = a.get("class", "")
                if cls.startswith("language-"):
                    self._stack[-1][1].language = cls[len("language-") :][:32]
                entity = None
            else:
                entity = tl.MessageEntityCode(offset=offset, length=0)
        elif tag == "pre":
            entity = tl.MessageEntityPre(offset=offset, length=0, language="")
        elif tag == "blockquote":
            entity = tl.MessageEntityBlockquote(offset=offset, length=0, collapsed="expandable" in a or None)
        elif tag == "tg-emoji":
            # Emoji Premium: o texto interno é o emoji comum usado como reserva
            eid = a.get("emoji-id", "").strip()
            if eid.isdigit() and len(eid) <= 20 and 0 < int(eid) < 2**63:
                entity = tl.MessageEntityCustomEmoji(offset=offset, length=0, document_id=int(eid))
        elif tag == "a":
            href = a.get("href", "").strip()
            if is_safe_url(href):
                entity = tl.MessageEntityTextUrl(offset=offset, length=0, url=href)

        self._stack.append((tag, entity))

    def handle_endtag(self, tag: str) -> None:
        # Fecha até encontrar a tag correspondente (tolerante a HTML malformado)
        for i in range(len(self._stack) - 1, -1, -1):
            if self._stack[i][0] == tag:
                while len(self._stack) > i:
                    _tag, entity = self._stack.pop()
                    self._close(entity)
                return

    def _close(self, entity: object | None) -> None:
        if entity is None:
            return
        length = len(self.text) - entity.offset  # type: ignore[attr-defined]
        if length > 0:
            entity.length = length  # type: ignore[attr-defined]
            self.entities.append(entity)

    def finish(self) -> None:
        while self._stack:
            _tag, entity = self._stack.pop()
            self._close(entity)


def parse_html(html: str) -> tuple[str, list]:
    """Retorna (texto, entidades) prontos para `formatting_entities`."""
    parser = _Parser()
    parser.feed(helpers.add_surrogate(html or ""))
    parser.close()
    parser.finish()
    text, entities = helpers.strip_text(parser.text, parser.entities), parser.entities
    entities.sort(key=lambda e: (e.offset, -e.length))
    return helpers.del_surrogate(text), entities


def utf16_length(text: str) -> int:
    return len(text.encode("utf-16-le")) // 2
