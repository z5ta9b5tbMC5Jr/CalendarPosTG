# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Tradução de exceções do Telethon para mensagens amigáveis (no idioma do app).

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from telethon import errors as te

from ..i18n import _
from ..rpc.errors import RpcError


def _messages() -> list[tuple[type[BaseException], str, str]]:
    """Montada a cada uso para sair no idioma atual."""
    return [
        (te.ApiIdInvalidError, "api_id_invalid", _("API ID / API Hash inválidos. Confira em my.telegram.org.")),
        (
            te.PhoneNumberInvalidError, "phone_invalid",
            _("Número de telefone inválido. Use o formato internacional (+55...)."),
        ),
        (te.PhoneNumberBannedError, "phone_banned", _("Este número está banido do Telegram.")),
        (te.PhoneNumberFloodError, "phone_flood", _("Muitas tentativas com este número. Aguarde e tente novamente.")),
        (te.PhoneCodeInvalidError, "code_invalid", _("Código incorreto. Verifique e tente de novo.")),
        (te.PhoneCodeExpiredError, "code_expired", _("O código expirou. Solicite um novo.")),
        (te.PhoneCodeEmptyError, "code_invalid", _("Informe o código recebido.")),
        (te.PasswordHashInvalidError, "password_invalid", _("Senha de verificação em duas etapas incorreta.")),
        (te.AuthKeyUnregisteredError, "session_revoked", _("Sessão encerrada pelo Telegram. Faça login novamente.")),
        (te.SessionRevokedError, "session_revoked", _("Sessão revogada. Faça login novamente.")),
        (te.UserDeactivatedError, "session_revoked", _("Conta desativada.")),
        (te.ChatWriteForbiddenError, "write_forbidden", _("Sem permissão para escrever neste chat.")),
        (te.ChatAdminRequiredError, "admin_required", _("É preciso ser administrador com permissão de postar.")),
        (te.ChannelPrivateError, "channel_private", _("Canal privado ou você não é mais membro.")),
        (te.UserBannedInChannelError, "banned", _("Você está restrito neste chat.")),
        (te.SlowModeWaitError, "slow_mode", _("Modo lento ativo neste grupo.")),
        (te.MessageTooLongError, "too_long", _("Mensagem longa demais.")),
        (te.MediaCaptionTooLongError, "caption_too_long", _("Legenda longa demais para mídia.")),
        (te.MessageEmptyError, "empty", _("A mensagem está vazia.")),
        (te.MessageDeleteForbiddenError, "delete_forbidden", _("Sem permissão para apagar esta mensagem.")),
        (te.PhotoInvalidDimensionsError, "photo_invalid", _("Dimensões da imagem não aceitas pelo Telegram.")),
    ]


def translate(exc: BaseException) -> RpcError:
    if isinstance(exc, RpcError):
        return exc
    if isinstance(exc, te.FloodWaitError):
        return RpcError(
            "flood_wait",
            _("Limite do Telegram atingido. Aguarde {seconds}s.", seconds=exc.seconds),
            {"seconds": exc.seconds},
        )
    for cls, code, msg in _messages():
        if isinstance(exc, cls):
            return RpcError(code, msg)
    if isinstance(exc, ConnectionError | OSError | TimeoutError):
        return RpcError("network", _("Sem conexão com o Telegram. Verifique sua internet."))
    if isinstance(exc, te.RPCError):
        return RpcError("telegram", _("Telegram recusou a operação ({name}).", name=exc.__class__.__name__))
    return RpcError("telegram", _("Falha inesperada ao falar com o Telegram."))
