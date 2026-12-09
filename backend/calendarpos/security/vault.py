# CalendarPosTG — Desenvolvido por: Bypass-dev · Licença MIT
"""Criptografia em repouso dos segredos (api_hash, sessão do Telegram).

A chave mestra (32 bytes) é gerada e protegida pelo processo Electron usando
`safeStorage` (DPAPI no Windows, Keychain no macOS, libsecret no Linux) e é
entregue ao backend somente via stdin no handshake `system.init` — nunca por
argumento de linha de comando ou variável de ambiente.

Desenvolvido por: Bypass-dev
"""

from __future__ import annotations

import base64

from cryptography.fernet import Fernet, InvalidToken


class VaultError(Exception):
    pass


class Vault:
    def __init__(self, key: bytes) -> None:
        if not isinstance(key, bytes | bytearray) or len(key) != 32:
            raise VaultError("A chave mestra deve ter exatamente 32 bytes.")
        self._fernet = Fernet(base64.urlsafe_b64encode(bytes(key)))

    def encrypt(self, plaintext: str) -> str:
        return self._fernet.encrypt(plaintext.encode("utf-8")).decode("ascii")

    def decrypt(self, token: str) -> str:
        try:
            return self._fernet.decrypt(token.encode("ascii")).decode("utf-8")
        except (InvalidToken, ValueError) as exc:
            raise VaultError("Não foi possível descriptografar o segredo (chave diferente?).") from exc
