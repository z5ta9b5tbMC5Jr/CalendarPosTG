# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Composição da aplicação: cria serviços e registra os métodos RPC.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import base64
import logging
import platform
import shutil
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from . import CREDITS, __author__, __version__
from .accounts import MAX_ACCOUNTS, PRIMARY, AccountRegistry
from .config import Paths
from .i18n import _, set_language
from .logging_setup import setup_logging
from .media.service import MediaService
from .rpc import handlers
from .rpc import validation as v
from .rpc.errors import RpcError
from .rpc.server import Dispatcher, StdioTransport
from .scheduler.engine import Scheduler
from .security.vault import Vault, VaultError
from .services.activity import ActivityService
from .services.drafts import DraftService
from .services.folder_share import FolderSharing
from .services.folders import FolderService
from .services.posts import PostService
from .services.templates import TemplateService
from .storage.database import Database, DatabaseTooNewError
from .storage.repositories import (
    ActivityRepo,
    ChatsRepo,
    DraftsRepo,
    FoldersRepo,
    MediaRepo,
    PostsRepo,
    SecretsRepo,
    SettingsRepo,
    TemplatesRepo,
)
from .telegram.analytics import PostAnalyticsService
from .telegram.emoji import CustomEmojiService
from .telegram.service import S_API_HASH, S_API_ID, TelegramService

log = logging.getLogger(__name__)


class Context:
    """Contêiner dos serviços (injeção de dependência simples)."""

    def __init__(
        self, paths: Paths, vault: Vault, emit: Callable[[str, Any], None], settings: SettingsRepo | None = None
    ) -> None:
        self.paths = paths
        self.emit = emit
        self.db = Database(paths.database)
        # Preferências do app são uma só para todas as contas (ficam na conta principal)
        self.settings = settings or SettingsRepo(self.db)
        if settings is None:  # conta principal: as configurações (e o idioma) valem para todas
            set_language(self.settings.get("language"))
        self.secrets = SecretsRepo(self.db, vault)
        self.chats = ChatsRepo(self.db)
        self.media_repo = MediaRepo(self.db)
        self.posts = PostsRepo(self.db, self.media_repo)
        self.activity_repo = ActivityRepo(self.db)
        self.drafts = DraftsRepo(self.db, self.media_repo)
        self.folders = FoldersRepo(self.db)
        self.templates = TemplatesRepo(self.db, self.media_repo)

        self.activity = ActivityService(self.activity_repo, self.settings, emit)
        self.media = MediaService(self.media_repo, paths)
        self.telegram = TelegramService(self.secrets, self.chats, paths, emit)
        self.emoji = CustomEmojiService(self.telegram, paths)
        self.analytics = PostAnalyticsService(self.telegram, self.posts, self.chats)
        self.scheduler = Scheduler(
            self.posts, self.media_repo, self.media, self.telegram, self.activity, self.settings, emit
        )
        self.scheduler.snapshot = self.analytics.snapshot
        self.post_service = PostService(
            self.posts,
            self.chats,
            self.media_repo,
            self.media,
            self.activity,
            emit,
            self.scheduler.wake,
            lambda: bool((self.telegram.user or {}).get("premium")),
        )
        self.draft_service = DraftService(self.drafts, self.media_repo, self.media)
        self.folder_service = FolderService(self.folders)
        self.template_service = TemplateService(self.templates, self.media_repo, self.media)

    async def refresh_chats_safely(self) -> None:
        try:
            if self.telegram.ready:
                self.chats.replace_all(await self.telegram.fetch_chats())
        except Exception:  # noqa: BLE001
            log.warning("Não foi possível atualizar a lista de chats agora.")

    async def start(self) -> None:
        removed = self.media.cleanup_orphans()
        if removed:
            log.info("%s mídia(s) órfã(s) removida(s)", removed)
        self.scheduler.start()
        await self.telegram.start()
        if self.telegram.ready and not self.chats.list():
            await self.refresh_chats_safely()

    async def stop(self) -> None:
        await self.scheduler.stop()
        await self.telegram.stop()
        self.db.close()


class _HandlerTable:
    """Coleta os métodos RPC de uma conta (mesma interface de registro do Dispatcher)."""

    def __init__(self, emit: Callable[[str, Any], None]) -> None:
        self.handlers: dict[str, Any] = {}
        self.emit = emit

    def register(self, method: str, handler: Any, *, before_init: bool = False) -> None:
        self.handlers[method] = handler


class Application:
    """Processo do backend: até MAX_ACCOUNTS contas rodando ao mesmo tempo.

    Todas as contas ficam conectadas e com o agendador ativo (posts saem no horário
    mesmo com outra conta aberta na tela). Os métodos RPC vão para a conta ativa.
    """

    def __init__(self, data_dir: Path) -> None:
        self.paths = Paths(data_dir)
        self.transport = StdioTransport()
        self.dispatcher = Dispatcher(self.transport)
        self.registry: AccountRegistry | None = None
        self.vault: Vault | None = None
        self.contexts: dict[int, Context] = {}
        self.tables: dict[int, _HandlerTable] = {}
        self.sharing = FolderSharing(self.contexts, self._label)
        self._stopped = False
        self._register_system()

    @property
    def ctx(self) -> Context:
        """Contexto da conta aberta na tela."""
        assert self.registry is not None
        return self.contexts[self.registry.active]

    def _label(self, slot: int) -> str:
        ctx = self.contexts.get(slot)
        user = ctx.telegram.user if ctx else None
        return (user or {}).get("firstName") or _("Conta {slot}", slot=slot)

    def _emit_for(self, slot: int) -> Callable[[str, Any], None]:
        def emit(event: str, data: Any = None) -> None:
            active = self.registry.active if self.registry else PRIMARY
            if event == "notify" and slot != active and isinstance(data, dict):
                # Avisos de outra conta também aparecem, com o nome da conta
                data = {**data, "title": f"{self._label(slot)} · {data.get('title', '')}", "postId": None}
                self.dispatcher.emit(event, data)
            elif slot == active:
                self.dispatcher.emit(event, data)

        return emit

    def _open(self, slot: int) -> Context:
        assert self.registry is not None and self.vault is not None
        paths = Paths(self.registry.root_for(slot))
        paths.ensure()
        shared = self.contexts[PRIMARY].settings if slot != PRIMARY else None
        try:
            ctx = Context(paths, self.vault, self._emit_for(slot), shared)
        except DatabaseTooNewError as exc:
            raise RpcError(
                "db_too_new",
                _(
                    "Seus dados foram criados por uma versão mais nova do CalendarPosTG. "
                    "Instale a versão mais recente para continuar — nada foi alterado."
                ),
                {"found": exc.found, "supported": exc.supported},
            ) from exc
        table = _HandlerTable(self._emit_for(slot))
        for module in handlers.ALL:
            module.register(table, ctx)  # type: ignore[arg-type]
        self.contexts[slot] = ctx
        self.tables[slot] = table
        self.sharing.attach(slot, ctx)
        return ctx

    def _route(self, method: str) -> Any:
        async def route(p: dict[str, Any]) -> Any:
            assert self.registry is not None
            slot = self.registry.active
            result = await self.tables[slot].handlers[method](p)
            if method in ("auth.signIn", "auth.checkPassword"):
                await self._reject_duplicate(slot)
            return result

        return route

    async def _reject_duplicate(self, slot: int) -> None:
        ctx = self.contexts[slot]
        uid = (ctx.telegram.user or {}).get("id")
        if not uid:
            return
        for other, octx in self.contexts.items():
            if other != slot and (octx.telegram.user or {}).get("id") == uid:
                await ctx.telegram.logout()
                raise RpcError(
                    "duplicate_account", _("Essa conta do Telegram já está conectada no app. Entre com outra conta.")
                )

    def _account_info(self, slot: int) -> dict[str, Any]:
        assert self.registry is not None
        ctx = self.contexts[slot]
        row = ctx.db.one("SELECT COUNT(*) AS n FROM posts WHERE status = 'scheduled'")
        return {
            "id": slot,
            "active": slot == self.registry.active,
            "primary": slot == PRIMARY,
            "state": ctx.telegram.status()["state"],
            "user": ctx.telegram.user,
            "scheduled": int(row["n"]) if row else 0,
        }

    def _register_system(self) -> None:
        d = self.dispatcher

        async def init(p: dict[str, Any]) -> Any:
            if d.initialized:
                raise RpcError("already_initialized", _("Backend já inicializado."))
            key_b64 = v.req_str(p, "key", min_len=40, max_len=64)
            try:
                key = base64.b64decode(key_b64, validate=True)
                self.vault = Vault(key)
            except (ValueError, VaultError) as exc:
                raise RpcError("invalid_key", _("Chave de criptografia inválida.")) from exc

            self.paths.ensure()
            setup_logging(self.paths.logs)
            log.info("CalendarPosTG %s — %s", __version__, CREDITS)
            self.registry = AccountRegistry(self.paths.root)
            for slot in self.registry.slots:  # a principal primeiro (as outras usam as preferências dela)
                self._open(slot)
            for method in self.tables[PRIMARY].handlers:
                d.register(method, self._route(method))
            d.initialized = True
            asyncio.create_task(self._start_services())
            return {
                "version": __version__,
                "python": platform.python_version(),
                "schema": self.ctx.db.schema_version,
                "author": __author__,
            }

        async def ping(_p: dict[str, Any]) -> Any:
            return {"pong": True, "version": __version__}

        async def prepare_update(p: dict[str, Any]) -> Any:
            """Antes de instalar uma atualização: termina envios em andamento e pausa novos."""
            timeout = v.opt_int(p, "timeout", 120, min_v=1, max_v=600)
            results = await asyncio.gather(*(c.scheduler.drain(timeout) for c in self.contexts.values()))
            for c in self.contexts.values():
                c.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")  # grava tudo no arquivo principal
            return {"idle": all(results)}

        async def resume(_p: dict[str, Any]) -> Any:
            for c in self.contexts.values():
                c.scheduler.resume()
            return True

        async def shutdown(_p: dict[str, Any]) -> Any:
            await self.shutdown()
            return True

        # ---------------------------------------------------------------- contas
        async def accounts_list(_p: dict[str, Any]) -> Any:
            assert self.registry is not None
            return {"max": MAX_ACCOUNTS, "accounts": [self._account_info(s) for s in self.registry.slots]}

        async def accounts_add(_p: dict[str, Any]) -> Any:
            assert self.registry is not None
            slot = self.registry.next_slot()
            if slot is None:
                raise RpcError("limit", _("Limite de {max} contas atingido.", max=MAX_ACCOUNTS))
            current = self.ctx
            ctx = self._open(slot)
            # Reaproveita o API ID/hash da conta atual (servem para várias contas)
            api_id, api_hash = current.secrets.get(S_API_ID), current.secrets.get(S_API_HASH)
            if api_id and api_hash:
                ctx.secrets.set(S_API_ID, api_id)
                ctx.secrets.set(S_API_HASH, api_hash)
            self.registry.slots = sorted([*self.registry.slots, slot])
            self.registry.active = slot
            self.registry.save()
            await ctx.start()
            log.info("Conta %s adicionada", slot)
            return self._account_info(slot)

        async def accounts_switch(p: dict[str, Any]) -> Any:
            assert self.registry is not None
            slot = v.req_int(p, "id", min_v=1)
            if slot not in self.registry.slots:
                raise RpcError("not_found", _("Conta não encontrada."))
            self.registry.active = slot
            self.registry.save()
            return self._account_info(slot)

        async def accounts_remove(p: dict[str, Any]) -> Any:
            assert self.registry is not None
            slot = v.req_int(p, "id", min_v=1)
            if slot not in self.registry.slots:
                raise RpcError("not_found", _("Conta não encontrada."))
            if slot == PRIMARY:
                raise RpcError(
                    "primary", _("A conta principal não pode ser removida. Use “Desconectar” nas Configurações.")
                )
            ctx = self.contexts.pop(slot)
            self.tables.pop(slot, None)
            try:
                if ctx.telegram.ready:
                    await ctx.telegram.logout()
            except Exception:  # noqa: BLE001
                log.warning("Não foi possível encerrar a sessão da conta %s no Telegram.", slot)
            await ctx.stop()
            self.registry.slots = [s for s in self.registry.slots if s != slot]
            if self.registry.active == slot:
                self.registry.active = PRIMARY
            self.registry.save()
            shutil.rmtree(self.registry.root_for(slot), ignore_errors=True)
            log.info("Conta %s removida", slot)
            return {"max": MAX_ACCOUNTS, "accounts": [self._account_info(s) for s in self.registry.slots]}

        d.register("system.init", init, before_init=True)
        d.register("system.ping", ping, before_init=True)
        d.register("system.shutdown", shutdown)
        d.register("system.prepareUpdate", prepare_update)
        d.register("system.resume", resume)
        d.register("accounts.list", accounts_list)
        d.register("accounts.add", accounts_add)
        # ---------------------------------------------------------------- pastas compartilhadas
        async def folders_share_info(p: dict[str, Any]) -> Any:
            assert self.registry is not None
            return self.sharing.info(self.registry.active, v.req_int(p, "id", min_v=1))

        async def folders_share(p: dict[str, Any]) -> Any:
            assert self.registry is not None
            accounts = v.int_list(p, "accounts", max_len=MAX_ACCOUNTS)
            return self.sharing.share(self.registry.active, v.req_int(p, "id", min_v=1), accounts)

        async def folders_unshare(p: dict[str, Any]) -> Any:
            assert self.registry is not None
            return self.sharing.unshare(self.registry.active, v.req_int(p, "id", min_v=1))

        d.register("folders.shareInfo", folders_share_info)
        d.register("folders.share", folders_share)
        d.register("folders.unshare", folders_unshare)
        d.register("accounts.switch", accounts_switch)
        d.register("accounts.remove", accounts_remove)

    async def _start_services(self) -> None:
        results = await asyncio.gather(*(c.start() for c in self.contexts.values()), return_exceptions=True)
        for slot, res in zip(list(self.contexts), results, strict=False):
            if isinstance(res, Exception):
                log.error("Falha ao iniciar a conta %s: %s", slot, type(res).__name__)
        if self.registry and isinstance(results[list(self.contexts).index(self.registry.active)], Exception):
            self.dispatcher.emit("system.error", {"message": _("Falha ao iniciar serviços do backend.")})
            return
        self.dispatcher.emit("system.ready", {"telegram": self.ctx.telegram.status()})

    async def shutdown(self) -> None:
        if self._stopped:
            return
        self._stopped = True
        for ctx in list(self.contexts.values()):
            try:
                await ctx.stop()
            except Exception:  # noqa: BLE001
                log.exception("Falha ao encerrar uma conta")

    async def run(self) -> None:
        await self.dispatcher.serve(self.shutdown)


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    data_dir: Path | None = None
    if "--data-dir" in argv:
        idx = argv.index("--data-dir")
        if idx + 1 < len(argv):
            data_dir = Path(argv[idx + 1])
    if data_dir is None:
        print("uso: calendarpos --data-dir <pasta>", file=sys.stderr)
        return 2

    setup_logging(None)
    app = Application(data_dir.resolve())
    try:
        asyncio.run(app.run())
    except KeyboardInterrupt:
        pass
    return 0
