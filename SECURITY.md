# Política de segurança

🇧🇷 Português · [🇺🇸 English](SECURITY.en.md)

## Versões suportadas

Apenas a versão mais recente publicada em *Releases* recebe correções de segurança.

## Como reportar uma vulnerabilidade

**Não abra uma issue pública.** Use o recurso *Report a vulnerability*
(GitHub Security Advisories) na aba **Security** do repositório.

Inclua: versão, sistema operacional, passos para reproduzir e impacto esperado.
Respondemos em até 7 dias e coordenamos a divulgação após a correção.

## Modelo de ameaças (resumo)

| Ativo | Proteção |
|---|---|
| Sessão do Telegram, `api_id`, `api_hash` | Criptografados (Fernet/AES-128-CBC + HMAC) no SQLite local com uma chave mestra de 32 bytes |
| Chave mestra | Protegida pelo cofre do SO via Electron `safeStorage` (DPAPI / Keychain / libsecret); passada ao backend apenas por stdin |
| Renderer (UI) | `sandbox`, `contextIsolation`, sem `nodeIntegration`, CSP estrita sem `unsafe-eval`, navegação/janelas/webviews/permissões bloqueadas |
| IPC | Lista de métodos permitidos, verificação do remetente, validação de parâmetros no backend |
| Backend | Sem porta de rede: JSON-RPC por stdio; limites de tamanho de linha; HTML de posts sanitizado por allowlist |
| Imagens | Validadas e re-codificadas com Pillow (remove EXIF/metadados), limites de tamanho e pixels |
| Logs | Filtro que mascara telefones, hashes e strings de sessão |

### Fora do escopo

- Um atacante com acesso total à sua conta de usuário do SO (pode ler o cofre do SO).
- Linux sem chaveiro (`basic_text`): a chave fica em arquivo com permissão 0600 e o app exibe um aviso.

## Boas práticas para usuários

- Baixe somente das *Releases* oficiais e confira o checksum.
- Nunca compartilhe a pasta de dados do app: ela contém sua sessão do Telegram.
- Use verificação em duas etapas (senha de nuvem) no Telegram.

---

<sub>CalendarPosTG — **Desenvolvido por: Bypass-dev** · Licença MIT</sub>
