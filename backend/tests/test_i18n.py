# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Idioma das mensagens do serviço interno (português por padrão, inglês opcional).

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from collections.abc import Iterator

import pytest

from calendarpos import i18n
from calendarpos.i18n import _, n_, resolve, set_language
from calendarpos.locales.en import EN
from calendarpos.rpc import validation as v
from calendarpos.rpc.errors import RpcError, not_found
from calendarpos.telegram.errors import translate


@pytest.fixture(autouse=True)
def _reset_language() -> Iterator[None]:
    set_language("pt-BR")
    yield
    set_language("pt-BR")


def test_default_is_portuguese() -> None:
    assert i18n.current() == "pt-BR"
    assert _("Conta não encontrada.") == "Conta não encontrada."


def test_english_after_set_language() -> None:
    set_language("en")
    assert i18n.current() == "en"
    assert _("Conta não encontrada.") == "Account not found."


def test_placeholders_in_both_languages() -> None:
    assert _("Post #{id} atualizado.", id=7) == "Post #7 atualizado."
    set_language("en")
    assert _("Post #{id} atualizado.", id=7) == "Post #7 updated."


def test_plural() -> None:
    one, many = "{n} post agendado.", "{n} posts agendados."
    assert n_(1, one, many) == "1 post agendado."
    assert n_(3, one, many) == "3 posts agendados."


def test_unknown_key_falls_back_to_original() -> None:
    set_language("en")
    assert _("Texto sem tradução {x}.", x=1) == "Texto sem tradução 1."


def test_resolve_system_uses_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CALENDARPOS_SYSTEM_LANG", "en")
    assert resolve("system") == "en"
    monkeypatch.setenv("CALENDARPOS_SYSTEM_LANG", "pt-BR")
    assert resolve("system") == "pt-BR"
    monkeypatch.delenv("CALENDARPOS_SYSTEM_LANG", raising=False)
    assert resolve("system") == "pt-BR"
    assert resolve("en") == "en"


def test_validation_error_in_english() -> None:
    with pytest.raises(RpcError) as pt:
        v.req_str({}, "name")
    assert pt.value.message == "Campo 'name' é obrigatório."
    set_language("en")
    with pytest.raises(RpcError) as en:
        v.req_str({}, "name")
    assert en.value.message == "Field 'name' is required."


def test_not_found_and_telegram_errors_in_english() -> None:
    assert not_found(_("Pasta")).message == "Pasta não encontrado."
    set_language("en")
    assert not_found(_("Pasta")).message == "Folder not found."
    assert translate(ConnectionError()).message == "No connection to Telegram. Check your internet."


def test_translations_keep_placeholders() -> None:
    import re

    for pt, en in EN.items():
        assert set(re.findall(r"\{(\w+)\}", pt)) == set(re.findall(r"\{(\w+)\}", en)), pt
