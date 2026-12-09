# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Composição da aplicação: cria serviços e registra os métodos RPC.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import base64
import logging
import platform
import sys
from pathlib import Path
from typing import Any

from . import CREDITS, __author__, __version__
from .config import Paths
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
from .services.folders import FolderService
from .services.posts import PostService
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
)
from .telegram.service import TelegramService

log = logging.getLogger(__name__)


class Context:
    """Contêiner dos serviços (injeção de dependência simples)."""

    def __init__(self, paths: Paths, vault: Vault, dispatcher: Dispatcher) -> None:
        emit = dispatcher.emit
        self.paths = paths
        self.db = Database(paths.database)
        self.settings = SettingsRepo(self.db)
        self.secrets = SecretsRepo(self.db, vault)
        self.chats = ChatsRepo(self.db)
        self.media_repo = MediaRepo(self.db)
        self.posts = PostsRepo(self.db, self.media_repo)
        self.activity_repo = ActivityRepo(self.db)
        self.drafts = DraftsRepo(self.db, self.media_repo)
        self.folders = FoldersRepo(self.db)

        self.activity = ActivityService(self.activity_repo, self.settings, emit)
        self.media = MediaService(self.media_repo, paths)
        self.telegram = TelegramService(self.secrets, self.chats, paths, emit)
        self.scheduler = Scheduler(
            self.posts, self.media_repo, self.media, self.telegram, self.activity, self.settings, emit
        )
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


class Application:
    def __init__(self, data_dir: Path) -> None:
        self.paths = Paths(data_dir)
        self.transport = StdioTransport()
        self.dispatcher = Dispatcher(self.transport)
        self.ctx: Context | None = None
        self._stopped = False
        self._register_system()

    def _register_system(self) -> None:
        d = self.dispatcher

        async def init(p: dict[str, Any]) -> Any:
            if d.initialized:
                raise RpcError("already_initialized", "Backend já inicializado.")
            key_b64 = v.req_str(p, "key", min_len=40, max_len=64)
            try:
                key = base64.b64decode(key_b64, validate=True)
                vault = Vault(key)
            except (ValueError, VaultError) as exc:
                raise RpcError("invalid_key", "Chave de criptografia inválida.") from exc

            self.paths.ensure()
            setup_logging(self.paths.logs)
            log.info("CalendarPosTG %s — %s", __version__, CREDITS)
            try:
                self.ctx = Context(self.paths, vault, d)
            except DatabaseTooNewError as exc:
                raise RpcError(
                    "db_too_new",
                    "Seus dados foram criados por uma versão mais nova do CalendarPosTG. "
                    "Instale a versão mais recente para continuar — nada foi alterado.",
                    {"found": exc.found, "supported": exc.supported},
                ) from exc
            for module in handlers.ALL:
                module.register(d, self.ctx)
            d.initialized = True
            asyncio.create_task(self._start_services())
            return {
                "version": __version__,
                "python": platform.python_version(),
                "schema": self.ctx.db.schema_version,
                "author": __author__,
            }

        async def ping(_: dict[str, Any]) -> Any:
            return {"pong": True, "version": __version__}

        async def prepare_update(p: dict[str, Any]) -> Any:
            """Antes de instalar uma atualização: termina envios em andamento e pausa novos."""
            assert self.ctx is not None
            timeout = v.opt_int(p, "timeout", 120, min_v=1, max_v=600)
            idle = await self.ctx.scheduler.drain(timeout)
            self.ctx.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")  # grava tudo no arquivo principal
            return {"idle": idle}

        async def resume(_: dict[str, Any]) -> Any:
            assert self.ctx is not None
            self.ctx.scheduler.resume()
            return True

        async def shutdown(_: dict[str, Any]) -> Any:
            await self.shutdown()
            return True

        d.register("system.init", init, before_init=True)
        d.register("system.ping", ping, before_init=True)
        d.register("system.shutdown", shutdown)
        d.register("system.prepareUpdate", prepare_update)
        d.register("system.resume", resume)

    async def _start_services(self) -> None:
        assert self.ctx is not None
        try:
            await self.ctx.start()
            self.dispatcher.emit("system.ready", {"telegram": self.ctx.telegram.status()})
        except Exception:  # noqa: BLE001
            log.exception("Falha ao iniciar serviços")
            self.dispatcher.emit("system.error", {"message": "Falha ao iniciar serviços do backend."})

    async def shutdown(self) -> None:
        if self._stopped:
            return
        self._stopped = True
        if self.ctx is not None:
            await self.ctx.stop()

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
    app =Application(data_dir.resolve())
    try:
        asyncio.run(app.run())
    except KeyboardInterrupt:
        pass
    return 0
