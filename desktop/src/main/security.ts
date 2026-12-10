/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Endurecimento do Electron (segue o checklist oficial de segurança):
 * sandbox global, sem navegação/abas/webviews, sem permissões, CSP,
 * links externos somente para domínios conhecidos via navegador do sistema.
 *
 * Desenvolvido por: Bypass-dev
 */
import { app, session, shell, type WebContents } from 'electron'

const EXTERNAL_ALLOWLIST = new Set(['github.com', 'my.telegram.org', 'telegram.org', 'core.telegram.org', 't.me'])

const DEV_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' ws://localhost:* http://localhost:*",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ')

export function isAllowedExternalUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && EXTERNAL_ALLOWLIST.has(url.hostname) && !url.username && !url.password
  } catch {
    return false
  }
}

export function openExternalSafe(raw: string): boolean {
  if (!isAllowedExternalUrl(raw)) return false
  void shell.openExternal(raw)
  return true
}

/** Deve ser chamado ANTES de app.whenReady(). */
export function hardenBeforeReady(): void {
  app.enableSandbox()
  app.on('web-contents-created', (_event, contents: WebContents) => {
    contents.setWindowOpenHandler(({ url }) => {
      openExternalSafe(url)
      return { action: 'deny' }
    })
    contents.on('will-navigate', (event, url) => {
      if (url !== contents.getURL()) event.preventDefault()
    })
    contents.on('will-redirect', (event) => event.preventDefault())
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })
}

/** Deve ser chamado depois de app.whenReady(). */
export function hardenSession(isDev: boolean): void {
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  ses.setDevicePermissionHandler(() => false)
  // Nenhum download iniciado pela interface
  ses.on('will-download', (event) => event.preventDefault())

  if (isDev) {
    ses.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [DEV_CSP] }
      })
    })
  }
}
