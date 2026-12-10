# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Servidor JSON-RPC sobre stdio (linhas JSON delimitadas por '\\n').

Por que stdio e não HTTP/WebSocket? Nenhuma porta de rede é aberta: só o
processo Electron que nos criou consegue falar conosco. Isso elimina toda uma
classe de ataques (DNS rebinding, CSRF local, outros apps na máquina, etc.).

Formato:
  -> {"id": 1, "method": "posts.list", "params": {...}}
  <- {"id": 1, "result": ...} | {"id": 1, "error": {"code", "message"}}
  <- {"event": "post.updated", "data": {...}}   (notificações do backend)

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import asyncio
import json
import logging
import sys
import threading
from collections.abc import Awaitable, Callable
from typing import Any, BinaryIO

from ..config import MAX_RPC_LINE_BYTES
from ..i18n import _
from .errors import RpcError

log = logging.getLogger(__name__)

Handler = Callable[[dict[str, Any]], Awaitable[Any]]


class StdioTransport:
    def __init__(self) -> None:
        # Reserva o stdout real para o protocolo; prints acidentais vão p/ stderr.
        self._out: BinaryIO = sys.stdout.buffer
        sys.stdout = sys.stderr
        self._lock = threading.Lock()

    def send(self, payload: dict[str, Any]) -> None:
        line = json.dumps(payload, ensure_ascii=True, separators=(",", ":"), default=str) + "\n"
        with self._lock:
            self._out.write(line.encode("ascii"))
            self._out.flush()

    @staticmethod
    def start_reader(loop: asyncio.AbstractEventLoop, queue: asyncio.Queue[bytes | None]) -> None:
        def run() -> None:
            stdin = sys.stdin.buffer
            try:
                while True:
                    raw = stdin.readline(MAX_RPC_LINE_BYTES + 1)
                    if not raw:
                        break
                    if len(raw) > MAX_RPC_LINE_BYTES and not raw.endswith(b"\n"):
                        # Linha gigante: descarta o restante dela
                        while raw and not raw.endswith(b"\n"):
                            raw = stdin.readline(MAX_RPC_LINE_BYTES)
                        loop.call_soon_threadsafe(queue.put_nowait, b'{"__oversized__":true}')
                        continue
                    loop.call_soon_threadsafe(queue.put_nowait, raw)
            finally:
                loop.call_soon_threadsafe(queue.put_nowait, None)

        threading.Thread(target=run, name="rpc-stdin", daemon=True).start()


class Dispatcher:
    def __init__(self, transport: StdioTransport) -> None:
        self.transport = transport
        self._handlers: dict[str, tuple[Handler, bool]] = {}
        self.initialized = False

    def register(self, method: str, handler: Handler, *, before_init: bool = False) -> None:
        if method in self._handlers:
            raise ValueError(f"Método duplicado: {method}")
        self._handlers[method] = (handler, before_init)

    def emit(self, event: str, data: Any = None) -> None:
        try:
            self.transport.send({"event": event, "data": data})
        except Exception:  # noqa: BLE001
            log.exception("Falha ao emitir evento %s", event)

    async def handle_line(self, raw: bytes) -> None:
        req_id: Any = None
        try:
            try:
                msg = json.loads(raw.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                raise RpcError("parse_error", _("Mensagem inválida.")) from None
            if not isinstance(msg, dict):
                raise RpcError("invalid_request", _("Requisição inválida."))
            if msg.get("__oversized__"):
                raise RpcError("too_large", _("Mensagem excede o tamanho máximo."))

            req_id = msg.get("id")
            if not isinstance(req_id, int):
                raise RpcError("invalid_request", _("Requisição sem id numérico."))
            method = msg.get("method")
            if not isinstance(method, str) or method not in self._handlers:
                raise RpcError("method_not_found", _("Método desconhecido."))

            handler, before_init = self._handlers[method]
            if not self.initialized and not before_init:
                raise RpcError("not_initialized", _("Backend ainda não inicializado."))

            params = msg.get("params")
            if params is not None and not isinstance(params, dict):
                raise RpcError("invalid_params", _("Parâmetros devem ser um objeto."))

            result = await handler(params or {})
            self.transport.send({"id": req_id, "result": result})
        except RpcError as err:
            if req_id is not None:
                self.transport.send({"id": req_id, "error": err.to_dict()})
        except Exception:  # noqa: BLE001
            log.exception("Erro interno ao processar requisição")
            if req_id is not None:
                self.transport.send(
                    {"id": req_id, "error": {"code": "internal", "message": _("Erro interno no backend.")}}
                )

    async def serve(self, on_shutdown: Callable[[], Awaitable[None]]) -> None:
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[bytes | None] = asyncio.Queue()
        self.transport.start_reader(loop, queue)
        tasks: set[asyncio.Task[None]] = set()
        while True:
            raw = await queue.get()
            if raw is None:
                log.info("stdin encerrado — finalizando backend")
                break
            if not raw.strip():
                continue
            task = asyncio.create_task(self.handle_line(raw))
            tasks.add(task)
            task.add_done_callback(tasks.discard)
        for t in list(tasks):
            t.cancel()
        await on_shutdown()
