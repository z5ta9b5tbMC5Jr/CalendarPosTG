# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""auth — CalendarPosTG.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import re
from typing import TYPE_CHECKING, Any

from ...i18n import _
from .. import validation as v
from ..errors import invalid

if TYPE_CHECKING:
    from ...app import Context
    from ..server import Dispatcher

PHONE_RE = re.compile(r"^\+?[1-9]\d{6,14}$")
API_HASH_RE = re.compile(r"^[0-9a-fA-F]{32}$")


def register(d: Dispatcher, ctx: Context) -> None:
    tg = ctx.telegram

    async def status(_p: dict[str, Any]) -> Any:
        return tg.status()

    async def set_credentials(p: dict[str, Any]) -> Any:
        api_id = v.req_int(p, "apiId", min_v=1, max_v=2**31 - 1)
        api_hash = v.req_str(p, "apiHash", min_len=32, max_len=32)
        if not API_HASH_RE.match(api_hash):
            raise invalid(_("API Hash deve ter 32 caracteres hexadecimais."), "apiHash")
        return await tg.set_credentials(api_id, api_hash.lower())

    async def reset_credentials(_p: dict[str, Any]) -> Any:
        return await tg.reset_credentials()

    async def send_code(p: dict[str, Any]) -> Any:
        phone = re.sub(r"[\s().-]", "", v.req_str(p, "phone", max_len=32))
        if not PHONE_RE.match(phone):
            raise invalid(_("Telefone inválido. Use o formato internacional, ex.: +55 11 91234-5678."), "phone")
        return await tg.send_code(phone if phone.startswith("+") else "+" + phone)

    async def sign_in(p: dict[str, Any]) -> Any:
        code = re.sub(r"\D", "", v.req_str(p, "code", max_len=16))
        if not (4 <= len(code) <= 8):
            raise invalid(_("Código inválido."), "code")
        result = await tg.sign_in(code)
        if result.get("status") == "ok":
            await ctx.refresh_chats_safely()
        return result

    async def check_password(p: dict[str, Any]) -> Any:
        pwd = v.req_str(p, "password", max_len=256, strip=False)
        result = await tg.check_password(pwd)
        await ctx.refresh_chats_safely()
        return result

    async def logout(_p: dict[str, Any]) -> Any:
        tg.clear_avatar_cache()
        ctx.emoji.clear_cache()
        ctx.analytics.clear()
        return await tg.logout()

    d.register("auth.status", status)
    d.register("auth.setCredentials", set_credentials)
    d.register("auth.resetCredentials", reset_credentials)
    d.register("auth.sendCode", send_code)
    d.register("auth.signIn", sign_in)
    d.register("auth.checkPassword", check_password)
    d.register("auth.logout", logout)
