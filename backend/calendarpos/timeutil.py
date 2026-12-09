# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Datas sempre em UTC no backend; a interface converte para o fuso local.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from datetime import UTC, datetime

_FMT = "%Y-%m-%dT%H:%M:%SZ"


def utcnow() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def to_iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC).strftime(_FMT)


def parse_iso(value: str) -> datetime:
    """Aceita ISO-8601 (ex.: saída de Date.toISOString()) e devolve UTC aware."""
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    dt = datetime.fromisoformat(text)
    if dt.tzinfo is None:
        raise ValueError("Data sem fuso horário")
    return dt.astimezone(UTC).replace(microsecond=0)


def now_iso() -> str:
    return to_iso(utcnow())  # type: ignore[return-value]
