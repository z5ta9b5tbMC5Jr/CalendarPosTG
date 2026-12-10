# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Constantes e caminhos do backend.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

APP_NAME = "CalendarPosTG"

# Limites do Telegram (contas não-premium)
TEXT_LIMIT = 4096
CAPTION_LIMIT = 1024
MAX_MEDIA_PER_POST = 10
MAX_TARGETS_PER_POST = 500  # uma pasta inteira cabe num post (envio em fila, respeitando o Telegram)
MAX_DRAFTS = 500
MAX_FOLDERS = 100
MAX_TEMPLATES = 300
MAX_CHATS_PER_FOLDER = 1000
FOLDER_COLORS = ("violet", "blue", "cyan", "emerald", "amber", "orange", "rose", "pink", "slate")

# Limites de entrada (defesa contra abuso / DoS local)
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
MAX_HTML_LENGTH = 64 * 1024
MAX_SOURCE_LENGTH = 64 * 1024
MAX_RPC_LINE_BYTES = 4 * 1024 * 1024
THUMB_SIZE = (720, 720)

SCHEDULER_TICK_SECONDS = 5
DELAY_BETWEEN_TARGETS_SECONDS = 1.5
MIN_DELETE_GAP_SECONDS = 60
ORPHAN_MEDIA_MAX_AGE_HOURS = 24

# Valor padrão + validador de cada configuração exposta à interface.
SETTINGS_SCHEMA: dict[str, tuple[Any, Any]] = {
    "theme": ("dark", ("dark", "light", "system")),
    "accent": ("violet", ("violet", "blue", "emerald", "rose", "amber", "cyan")),
    "confirmLevel": ("triple", ("single", "double", "triple")),
    "closeToTray": (True, bool),
    "launchAtStartup": (False, bool),
    "notifications": (True, bool),
    "missedGraceMinutes": (60, (1, 24 * 60)),
    "defaultSilent": (False, bool),
    "defaultDisablePreview": (False, bool),
    "reduceMotion": (False, bool),
    "autoUpdate": (True, bool),
    "language": ("system", ("system", "pt-BR", "en")),
}


@dataclass(frozen=True)
class Paths:
    root: Path

    @property
    def database(self) -> Path:
        return self.root / "calendarpos.db"

    @property
    def media(self) -> Path:
        return self.root / "media"

    @property
    def avatars(self) -> Path:
        return self.root / "cache" / "avatars"

    @property
    def emoji(self) -> Path:
        """Cache dos emojis Premium baixados (pode ser apagado à vontade)."""
        return self.root / "cache" / "emoji"

    @property
    def logs(self) -> Path:
        return self.root / "logs"

    def ensure(self) -> None:
        for p in (self.root, self.media, self.avatars, self.emoji, self.logs):
            p.mkdir(parents=True, exist_ok=True)
