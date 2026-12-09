# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Configuração de logs com redação de dados sensíveis.

stdout é reservado EXCLUSIVAMENTE para o protocolo JSON-RPC; logs vão para
stderr (capturado pelo Electron) e para um arquivo rotativo local.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import logging
import re
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

_PATTERNS = [
    (re.compile(r"\b[0-9a-f]{32}\b", re.I), "<redacted-hash>"),  # api_hash
    (re.compile(r"\+?\d{10,15}\b"), "<redacted-number>"),  # telefones
    (re.compile(r"(1[A-Za-z0-9_-]{200,})"), "<redacted-session>"),  # StringSession
]


def redact(text: str) -> str:
    for pattern, repl in _PATTERNS:
        text = pattern.sub(repl, text)
    return text


class RedactingFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        try:
            msg = record.getMessage()
        except Exception:  # noqa: BLE001
            return True
        record.msg = redact(msg)
        record.args = ()
        return True


def setup_logging(log_dir: Path | None = None, level: int = logging.INFO) -> None:
    root = logging.getLogger()
    root.setLevel(level)
    for h in list(root.handlers):
        root.removeHandler(h)

    fmt = logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    redactor = RedactingFilter()

    err = logging.StreamHandler(sys.stderr)
    err.setFormatter(fmt)
    err.addFilter(redactor)
    root.addHandler(err)

    if log_dir is not None:
        log_dir.mkdir(parents=True, exist_ok=True)
        fh = RotatingFileHandler(log_dir / "backend.log", maxBytes=2_000_000, backupCount=3, encoding="utf-8")
        fh.setFormatter(fmt)
        fh.addFilter(redactor)
        root.addHandler(fh)

    # Telethon é verboso em DEBUG; mantemos em WARNING.
    logging.getLogger("telethon").setLevel(logging.WARNING)
