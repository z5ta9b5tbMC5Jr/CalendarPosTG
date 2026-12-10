# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Validação estrita dos parâmetros que chegam pelo RPC.

Nenhum handler confia no que vem da interface: tipos, tamanhos e faixas são
sempre verificados aqui antes de qualquer acesso a disco, banco ou Telegram.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from ..i18n import _
from ..timeutil import parse_iso
from .errors import invalid

_MISSING = object()


def as_obj(params: Any) -> dict[str, Any]:
    if params is None:
        return {}
    if not isinstance(params, dict):
        raise invalid(_("Parâmetros devem ser um objeto."))
    return params


def req_str(p: dict[str, Any], key: str, *, min_len: int = 1, max_len: int = 1000, strip: bool = True) -> str:
    v = p.get(key, _MISSING)
    if not isinstance(v, str):
        raise invalid(_("Campo '{key}' é obrigatório.", key=key), key)
    if strip:
        v = v.strip()
    if not (min_len <= len(v) <= max_len):
        raise invalid(
            _("Campo '{key}' deve ter entre {min} e {max} caracteres.", key=key, min=min_len, max=max_len), key
        )
    return v


def opt_str(p: dict[str, Any], key: str, *, max_len: int = 1000) -> str | None:
    v = p.get(key)
    if v is None or v == "":
        return None
    return req_str(p, key, min_len=0, max_len=max_len)


def req_int(p: dict[str, Any], key: str, *, min_v: int | None = None, max_v: int | None = None) -> int:
    v = p.get(key, _MISSING)
    if isinstance(v, bool) or not isinstance(v, int):
        raise invalid(_("Campo '{key}' deve ser um número inteiro.", key=key), key)
    if (min_v is not None and v < min_v) or (max_v is not None and v > max_v):
        raise invalid(_("Campo '{key}' fora do intervalo permitido.", key=key), key)
    return v


def opt_int(p: dict[str, Any], key: str, default: int, *, min_v: int | None = None, max_v: int | None = None) -> int:
    if p.get(key) is None:
        return default
    return req_int(p, key, min_v=min_v, max_v=max_v)


def opt_bool(p: dict[str, Any], key: str, default: bool = False) -> bool:
    v = p.get(key, default)
    if not isinstance(v, bool):
        raise invalid(_("Campo '{key}' deve ser verdadeiro/falso.", key=key), key)
    return v


def req_datetime(p: dict[str, Any], key: str) -> datetime:
    v = p.get(key)
    if not isinstance(v, str) or len(v) > 40:
        raise invalid(_("Campo '{key}' deve ser uma data ISO-8601.", key=key), key)
    try:
        return parse_iso(v)
    except ValueError as exc:
        raise invalid(_("Data inválida em '{key}'.", key=key), key) from exc


def opt_datetime(p: dict[str, Any], key: str) -> datetime | None:
    if p.get(key) in (None, ""):
        return None
    return req_datetime(p, key)


def req_list(p: dict[str, Any], key: str, *, min_len: int = 0, max_len: int = 100) -> list[Any]:
    v = p.get(key, _MISSING)
    if not isinstance(v, list):
        raise invalid(_("Campo '{key}' deve ser uma lista.", key=key), key)
    if not (min_len <= len(v) <= max_len):
        raise invalid(_("Campo '{key}' deve ter entre {min} e {max} itens.", key=key, min=min_len, max=max_len), key)
    return v


def int_list(p: dict[str, Any], key: str, *, min_len: int = 0, max_len: int = 100) -> list[int]:
    items = req_list(p, key, min_len=min_len, max_len=max_len)
    out: list[int] = []
    for it in items:
        if isinstance(it, bool) or not isinstance(it, int):
            raise invalid(_("Itens de '{key}' devem ser inteiros.", key=key), key)
        if it not in out:
            out.append(it)
    return out


def media_id_list(p: dict[str, Any], key: str, *, max_len: int) -> list[str]:
    items = req_list(p, key, max_len=max_len)
    out: list[str] = []
    for it in items:
        if not isinstance(it, str) or len(it) != 32 or not all(c in "0123456789abcdef" for c in it):
            raise invalid(_("Identificador de mídia inválido."), key)
        if it not in out:
            out.append(it)
    return out


def one_of(p: dict[str, Any], key: str, choices: tuple[str, ...], default: str | None = None) -> str:
    v = p.get(key, default)
    if v not in choices:
        raise invalid(_("Valor inválido para '{key}'.", key=key), key)
    return v  # type: ignore[return-value]
