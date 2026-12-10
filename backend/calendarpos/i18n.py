# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Idioma das mensagens do serviço interno (erros, atividade e notificações).

O texto em português é a própria chave, igual à interface:

    _("Post #{id} publicado.", id=7)   → "Post #7 published." em inglês

Sem tradução, sai o texto original. A preferência vem das Configurações
("system" usa o idioma do sistema, informado pelo app em CALENDARPOS_SYSTEM_LANG).

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import os
from typing import Any

from .locales.en import EN

LANGS = ("pt-BR", "en")
_lang = "pt-BR"


def resolve(pref: str | None) -> str:
    if pref in LANGS:
        return str(pref)
    system = os.environ.get("CALENDARPOS_SYSTEM_LANG", "")
    return "en" if system == "en" else "pt-BR"


def set_language(pref: str | None) -> None:
    global _lang
    _lang = resolve(pref)


def current() -> str:
    return _lang


def _(text: str, **kw: Any) -> str:
    out = EN.get(text, text) if _lang == "en" else text
    if kw:
        try:
            return out.format(**kw)
        except (KeyError, IndexError, ValueError):
            return text.format(**kw)
    return out


def n_(count: int, one: str, many: str, **kw: Any) -> str:
    """Singular/plural já traduzido; {n} recebe a quantidade."""
    return _(one if count == 1 else many, n=count, **kw)
