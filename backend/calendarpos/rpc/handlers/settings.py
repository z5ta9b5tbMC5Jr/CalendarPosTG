# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""settings — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from ...config import SETTINGS_SCHEMA
from ...i18n import _, set_language
from ..errors import invalid

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher


def _validate(key: str, value: Any) -> Any:
    if key not in SETTINGS_SCHEMA:
        raise invalid(_("Configuração desconhecida: {key}", key=key))
    _default, rule = SETTINGS_SCHEMA[key]
    if rule is bool:
        if not isinstance(value, bool):
            raise invalid(_("'{key}' deve ser verdadeiro/falso.", key=key), key)
    elif isinstance(rule, tuple) and len(rule) == 2 and all(isinstance(x, int) for x in rule):
        lo, hi = rule
        if isinstance(value, bool) or not isinstance(value, int) or not (lo <= value <= hi):
            raise invalid(_("'{key}' deve estar entre {min} e {max}.", key=key, min=lo, max=hi), key)
    elif isinstance(rule, tuple):
        if value not in rule:
            raise invalid(_("Valor inválido para '{key}'.", key=key), key)
    return value


def register(d: Dispatcher, ctx: Context) -> None:
    async def get(_p: dict[str, Any]) -> Any:
        return ctx.settings.all()

    async def set_(p: dict[str, Any]) -> Any:
        values = p.get("values")
        if not isinstance(values, dict) or not values or len(values) > len(SETTINGS_SCHEMA):
            raise invalid(_("Informe as configurações a alterar."))
        clean = {k: _validate(k, v) for k, v in values.items()}
        ctx.settings.set_many(clean)
        if "language" in clean:
            set_language(clean["language"])
        result = ctx.settings.all()
        d.emit("settings.changed", result)
        ctx.scheduler.wake()
        return result

    d.register("settings.get", get)
    d.register("settings.set", set_)
