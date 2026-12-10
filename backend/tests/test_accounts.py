# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Várias contas: dados separados por conta, limite de 3, troca, remoção e preferências comuns.

Desenvolvido por: Bypass-dev
"""

import asyncio
import base64
import os

import pytest

from calendarpos import app as app_module
from calendarpos.rpc.errors import RpcError
from calendarpos.telegram.service import S_API_HASH, S_API_ID


class FakeTransport:
    def __init__(self):
        self.sent = []

    def send(self, payload):
        self.sent.append(payload)


@pytest.fixture(autouse=True)
def fake_transport(monkeypatch):
    monkeypatch.setattr(app_module, "StdioTransport", FakeTransport)


KEY = base64.b64encode(os.urandom(32)).decode()


async def boot(path):
    app = app_module.Application(path)
    await call(app, "system.init", {"key": KEY})
    await asyncio.sleep(0.05)
    return app


async def call(app, method, params=None):
    handler, _ = app.dispatcher._handlers[method]
    return await handler(params or {})


def events(app, name):
    return [m["data"] for m in app.transport.sent if m.get("event") == name]


def test_accounts_are_isolated_and_limited(tmp_path):
    async def run():
        app = await boot(tmp_path)
        app.ctx.secrets.set(S_API_ID, "12345")
        app.ctx.secrets.set(S_API_HASH, "a" * 32)
        await call(app, "templates.save", {"template": {"name": "Da conta 1", "source": "oi"}})
        assert (await call(app, "accounts.list"))["accounts"][0]["primary"] is True

        added = await call(app, "accounts.add")
        assert added["id"] == 2 and added["active"] is True
        assert added["state"] == "logged_out"  # API ID/hash reaproveitados
        assert await call(app, "templates.list") == []  # dados próprios
        assert (tmp_path / "accounts" / "2" / "calendarpos.db").exists()
        # Preferências são as mesmas para todas as contas
        assert app.contexts[2].settings is app.contexts[1].settings

        await call(app, "accounts.add")
        with pytest.raises(RpcError) as err:
            await call(app, "accounts.add")
        assert err.value.code == "limit"

        await call(app, "accounts.switch", {"id": 1})
        assert [t["name"] for t in await call(app, "templates.list")] == ["Da conta 1"]

        with pytest.raises(RpcError):
            await call(app, "accounts.remove", {"id": 1})
        left = await call(app, "accounts.remove", {"id": 2})
        assert [a["id"] for a in left["accounts"]] == [1, 3]
        assert not (tmp_path / "accounts" / "2").exists()
        await app.shutdown()

        # Ao reabrir o app, as contas e a ativa são lembradas
        again = await boot(tmp_path)
        info = await call(again, "accounts.list")
        assert [a["id"] for a in info["accounts"]] == [1, 3] and info["accounts"][0]["active"] is True
        await again.shutdown()

    asyncio.run(run())


def test_events_only_from_active_account_except_notifications(tmp_path):
    async def run():
        app = await boot(tmp_path)
        await call(app, "accounts.add")  # conta 2 ativa
        app.transport.sent.clear()
        app._emit_for(1)("post.updated", {"id": 1})
        app._emit_for(2)("post.updated", {"id": 2})
        app._emit_for(1)("notify", {"title": "Post publicado", "body": "ok", "postId": 9})
        assert events(app, "post.updated") == [{"id": 2}]
        assert events(app, "notify") == [{"title": "Conta 1 · Post publicado", "body": "ok", "postId": None}]
        await app.shutdown()

    asyncio.run(run())


def test_same_telegram_account_cannot_be_added_twice(tmp_path):
    async def run():
        app = await boot(tmp_path)
        await call(app, "accounts.add")
        app.contexts[1].telegram.user = {"id": 777, "firstName": "Ana"}
        app.contexts[2].telegram.user = {"id": 777, "firstName": "Ana"}
        logged_out = []

        async def fake_logout():
            logged_out.append(True)
            app.contexts[2].telegram.user = None

        app.contexts[2].telegram.logout = fake_logout
        with pytest.raises(RpcError) as err:
            await app._reject_duplicate(2)
        assert err.value.code == "duplicate_account" and logged_out
        await app.shutdown()

    asyncio.run(run())
