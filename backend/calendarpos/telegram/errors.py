# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Tradução de exceções do Telethon para mensagens amigáveis em PT-BR.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

from telethon import errors as te

from ..rpc.errors import RpcError

_MESSAGES: list[tuple[type[BaseException], str, str]] = [
    (te.ApiIdInvalidError, "api_id_invalid", "API ID / API Hash inválidos. Confira em my.telegram.org."),
    (te.PhoneNumberInvalidError, "phone_invalid", "Número de telefone inválido. Use o formato internacional (+55...)."),
    (te.PhoneNumberBannedError, "phone_banned", "Este número está banido do Telegram."),
    (te.PhoneNumberFloodError, "phone_flood", "Muitas tentativas com este número. Aguarde e tente novamente."),
    (te.PhoneCodeInvalidError, "code_invalid", "Código incorreto. Verifique e tente de novo."),
    (te.PhoneCodeExpiredError, "code_expired", "O código expirou. Solicite um novo."),
    (te.PhoneCodeEmptyError, "code_invalid", "Informe o código recebido."),
    (te.PasswordHashInvalidError, "password_invalid", "Senha de verificação em duas etapas incorreta."),
    (te.AuthKeyUnregisteredError, "session_revoked", "Sessão encerrada pelo Telegram. Faça login novamente."),
    (te.SessionRevokedError, "session_revoked", "Sessão revogada. Faça login novamente."),
    (te.UserDeactivatedError, "session_revoked", "Conta desativada."),
    (te.ChatWriteForbiddenError, "write_forbidden", "Sem permissão para escrever neste chat."),
    (te.ChatAdminRequiredError, "admin_required", "É preciso ser administrador com permissão de postar."),
    (te.ChannelPrivateError, "channel_private", "Canal privado ou você não é mais membro."),
    (te.UserBannedInChannelError, "banned", "Você está restrito neste chat."),
    (te.SlowModeWaitError, "slow_mode", "Modo lento ativo neste grupo."),
    (te.MessageTooLongError, "too_long", "Mensagem longa demais."),
    (te.MediaCaptionTooLongError, "caption_too_long", "Legenda longa demais para mídia."),
    (te.MessageEmptyError, "empty", "A mensagem está vazia."),
    (te.MessageDeleteForbiddenError, "delete_forbidden", "Sem permissão para apagar esta mensagem."),
    (te.PhotoInvalidDimensionsError, "photo_invalid", "Dimensões da imagem não aceitas pelo Telegram."),
]


def translate(exc: BaseException) -> RpcError:
    if isinstance(exc, RpcError):
        return exc
    if isinstance(exc, te.FloodWaitError):
        return RpcError(
            "flood_wait",
            f"Limite do Telegram atingido. Aguarde {exc.seconds}s.",
            {"seconds": exc.seconds},
        )
    for cls, code, msg in _MESSAGES:
        if isinstance(exc, cls):
            return RpcError(code, msg)
    if isinstance(exc, ConnectionError | OSError | TimeoutError):
        return RpcError("network", "Sem conexão com o Telegram. Verifique sua internet.")
    if isinstance(exc, te.RPCError):
        return RpcError("telegram", f"Telegram recusou a operação ({exc.__class__.__name__}).")
    return RpcError("telegram", "Falha inesperada ao falar com o Telegram.")
