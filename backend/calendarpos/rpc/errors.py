# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Erros expostos à interface. A mensagem é amigável e NUNCA contém segredos.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import Any

from ..i18n import _


class RpcError(Exception):
    def __init__(self, code: str, message: str, data: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.data = data or {}

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {"code": self.code, "message": self.message}
        if self.data:
            out["data"] = self.data
        return out


def invalid(message: str, field: str | None = None) -> RpcError:
    return RpcError("invalid_params", message, {"field": field} if field else None)


def not_found(what: str | None = None) -> RpcError:
    """`what` já traduzido, ex.: not_found(_("Pasta")) → "Pasta não encontrado."."""
    return RpcError("not_found", _("{what} não encontrado.", what=what or _("Registro")))
