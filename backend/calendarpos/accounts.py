# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Registro das contas do Telegram conectadas ao app (até MAX_ACCOUNTS).

Cada conta tem a própria pasta de dados (banco, imagens, sessão, cache). A conta 1
usa a pasta de dados original, então quem atualiza o app não perde nada.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path

log = logging.getLogger(__name__)

MAX_ACCOUNTS = 3
PRIMARY = 1


class AccountRegistry:
    def __init__(self, base: Path) -> None:
        self.base = base
        self.file = base / "accounts.json"
        self.slots: list[int] = [PRIMARY]
        self.active = PRIMARY
        self._load()

    def _load(self) -> None:
        try:
            raw = json.loads(self.file.read_text("utf-8"))
        except FileNotFoundError:
            return
        except (OSError, ValueError):
            log.warning("accounts.json ilegível: usando só a conta principal.")
            return
        slots = [s for s in raw.get("slots", []) if isinstance(s, int) and 1 <= s <= 99]
        slots = sorted(set([PRIMARY, *slots]))[:MAX_ACCOUNTS]
        # Só vale a conta cuja pasta existe (a principal sempre existe)
        self.slots = [s for s in slots if s == PRIMARY or self.root_for(s).is_dir()]
        active = raw.get("active")
        self.active = active if active in self.slots else PRIMARY

    def save(self) -> None:
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps({"slots": self.slots, "active": self.active}), "utf-8")
        os.replace(tmp, self.file)

    def root_for(self, slot: int) -> Path:
        return self.base if slot == PRIMARY else self.base / "accounts" / str(slot)

    def next_slot(self) -> int | None:
        if len(self.slots) >= MAX_ACCOUNTS:
            return None
        return next(i for i in range(2, 100) if i not in self.slots)
