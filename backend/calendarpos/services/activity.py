# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Registro de atividades + notificações para a interface.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from ..storage.repositories import ActivityRepo, SettingsRepo


class ActivityService:
    def __init__(self, repo: ActivityRepo, settings: SettingsRepo, emit: Callable[[str, Any], None]) -> None:
        self.repo = repo
        self.settings = settings
        self.emit = emit

    def log(self, level: str, kind: str, message: str, post_id: int | None = None) -> None:
        entry = self.repo.add(level, kind, message, post_id)
        self.emit("activity.added", entry)

    def notify(self, title: str, body: str, level: str = "info", post_id: int | None = None) -> None:
        if self.settings.get("notifications"):
            self.emit("notify", {"title": title, "body": body, "level": level, "postId": post_id})
