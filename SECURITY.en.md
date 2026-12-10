# Security policy

[🇧🇷 Português](SECURITY.md) · 🇺🇸 English

## Supported versions

Only the latest version published under *Releases* receives security fixes.

## Reporting a vulnerability

**Do not open a public issue.** Use the *Report a vulnerability* feature
(GitHub Security Advisories) in the repository's **Security** tab. Reports in English or Portuguese are welcome.

Include: version, operating system, steps to reproduce and expected impact.
We respond within 7 days and coordinate disclosure once a fix is available.

## Threat model (summary)

| Asset | Protection |
|---|---|
| Telegram session, `api_id`, `api_hash` | Encrypted (Fernet/AES-128-CBC + HMAC) in the local SQLite database with a 32-byte master key |
| Master key | Protected by the OS keychain via Electron `safeStorage` (DPAPI / Keychain / libsecret); passed to the backend only through stdin |
| Renderer (UI) | `sandbox`, `contextIsolation`, no `nodeIntegration`, strict CSP without `unsafe-eval`, navigation/windows/webviews/permissions blocked |
| IPC | Allowlist of permitted methods, sender verification, parameter validation in the backend |
| Backend | No network port: JSON-RPC over stdio; line size limits; post HTML sanitized against an allowlist |
| Images | Validated and re-encoded with Pillow (strips EXIF/metadata), size and pixel limits |
| Logs | Filter that masks phone numbers, hashes and session strings |

### Out of scope

- An attacker with full access to your OS user account (they can read the OS keychain).
- Linux without a keyring (`basic_text`): the key is stored in a file with 0600 permissions and the app shows a warning.

## Best practices for users

- Download only from the official *Releases* and verify the checksum.
- Never share the app's data folder: it contains your Telegram session.
- Use two-step verification (cloud password) on Telegram.

---

<sub>CalendarPosTG — **Developed by: Bypass-dev** · MIT License</sub>
