# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Pastas compartilhadas entre as contas do app.

Desenvolvido por: Bypass-dev
"""

import asyncio

import pytest

from calendarpos.rpc.errors import RpcError
from tests.test_accounts import boot, call, fake_transport  # noqa: F401 — fixture reaproveitada

A, B, C, D = -1001, -1002, -1003, -1004


def _chats(ctx, ids):
    ctx.chats.replace_all([
        {"id": cid, "raw_id": abs(cid), "access_hash": 1, "kind": "channel", "title": f"Canal {abs(cid)}",
         "username": None, "members": 10}
        for cid in ids
    ])


async def _setup(tmp_path):
    app = await boot(tmp_path)
    _chats(app.ctx, [A, B, C])
    await call(app, "accounts.add")  # conta 2 (ativa)
    _chats(app.ctx, [A, B, D])  # a conta 2 não está no C
    await call(app, "accounts.switch", {"id": 1})
    folder = await call(app, "folders.save", {"folder": {"name": "CTA", "color": "orange", "emoji": "📢",
                                                          "chatIds": [A, B, C]}})
    return app, folder


def test_share_copies_only_destinations_the_other_account_has(tmp_path):
    async def run():
        app, folder = await _setup(tmp_path)
        info = await call(app, "folders.shareInfo", {"id": folder["id"]})
        acc = info["accounts"][0]
        assert acc["id"] == 2 and acc["available"] == 2 and acc["missingCount"] == 1
        assert acc["missing"][0]["title"] == "Canal 1003" and not acc["shared"]

        res = await call(app, "folders.share", {"id": folder["id"], "accounts": [2]})
        assert res["accounts"] == [{"id": 2, "added": 2, "missing": 1}]
        assert res["folder"]["shareKey"]
        copy = app.contexts[2].folders.by_share_key(res["folder"]["shareKey"])
        assert copy["name"] == "CTA" and copy["color"] == "orange" and copy["emoji"] == "📢"
        assert copy["chatIds"] == [A, B]
        assert (await call(app, "folders.shareInfo", {"id": folder["id"]}))["accounts"][0]["shared"]
        await app.shutdown()

    asyncio.run(run())


def test_changes_are_mirrored_without_losing_each_accounts_extras(tmp_path):
    async def run():
        app, folder = await _setup(tmp_path)
        key = (await call(app, "folders.share", {"id": folder["id"], "accounts": [2]}))["folder"]["shareKey"]
        copy2 = app.contexts[2].folders.by_share_key(key)

        # Conta 1 tira o B e renomeia: a conta 2 acompanha
        await call(app, "folders.save", {"folder": {"id": folder["id"], "name": "Ofertas", "color": "rose",
                                                    "chatIds": [A, C]}})
        copy2 = app.contexts[2].folders.by_share_key(key)
        assert copy2["name"] == "Ofertas" and copy2["color"] == "rose" and copy2["chatIds"] == [A]

        # Conta 2 adiciona o D (que a conta 1 não tem): a conta 1 mantém o C dela
        await call(app, "accounts.switch", {"id": 2})
        await call(app, "folders.setMember", {"folderId": copy2["id"], "chatId": D, "member": True})
        await call(app, "folders.setMember", {"folderId": copy2["id"], "chatId": B, "member": True})
        own = app.contexts[1].folders.get(folder["id"])
        assert own["chatIds"] == [A, C, B]
        await app.shutdown()

    asyncio.run(run())


def test_same_name_folder_is_adopted_and_unshare_keeps_copies(tmp_path):
    async def run():
        app, folder = await _setup(tmp_path)
        await call(app, "accounts.switch", {"id": 2})
        existing = await call(app, "folders.save", {"folder": {"name": "cta", "color": "violet", "chatIds": [D]}})
        await call(app, "accounts.switch", {"id": 1})
        info = await call(app, "folders.shareInfo", {"id": folder["id"]})
        assert info["accounts"][0]["replaces"] == "cta"

        await call(app, "folders.share", {"id": folder["id"], "accounts": [2]})
        adopted = app.contexts[2].folders.get(existing["id"])
        assert adopted["shareKey"] and adopted["chatIds"] == [D, A, B]
        assert app.contexts[2].folders.count() == 1  # não duplicou

        await call(app, "folders.unshare", {"id": folder["id"]})
        assert app.contexts[1].folders.get(folder["id"])["shareKey"] is None
        assert app.contexts[2].folders.get(existing["id"])["shareKey"] is None
        # Agora são independentes
        await call(app, "folders.save", {"folder": {"id": folder["id"], "name": "Só minha", "color": "violet",
                                                    "chatIds": [A]}})
        assert app.contexts[2].folders.get(existing["id"])["name"] == "CTA"
        await app.shutdown()

    asyncio.run(run())


def test_share_needs_another_account(tmp_path):
    async def run():
        app, folder = await _setup(tmp_path)
        with pytest.raises(RpcError):
            await call(app, "folders.share", {"id": folder["id"], "accounts": [1]})
        with pytest.raises(RpcError):
            await call(app, "folders.share", {"id": folder["id"], "accounts": [9]})
        await app.shutdown()

    asyncio.run(run())
