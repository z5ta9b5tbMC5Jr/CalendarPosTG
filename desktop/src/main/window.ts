/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { app, BrowserWindow, nativeTheme } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const THEME_COLORS = {
  dark: { bg: '#0b0b12', symbol: '#c9cadb' },
  light: { bg: '#f5f5fa', symbol: '#3a3b4d' }
} as const

export const TITLEBAR_HEIGHT = 44

export function appIconPath(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(app.getAppPath(), 'resources', 'icon.png')
}

export function createMainWindow(startHidden: boolean): BrowserWindow {
  const theme = nativeTheme.shouldUseDarkColors ? THEME_COLORS.dark : THEME_COLORS.light
  const win = new BrowserWindow({
    width: 1340,
    height: 860,
    minWidth: 1060,
    minHeight: 680,
    show: false,
    title: 'CalendarPosTG',
    icon: appIconPath(),
    backgroundColor: theme.bg,
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin'
      ? { trafficLightPosition: { x: 16, y: 15 } }
      : { titleBarOverlay: { color: theme.bg, symbolColor: theme.symbol, height: TITLEBAR_HEIGHT } }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      spellcheck: false,
      devTools: !app.isPackaged,
      v8CacheOptions: 'code'
    }
  })

  win.once('ready-to-show', () => {
    if (!startHidden) win.show()
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return win
}

export function applyWindowTheme(win: BrowserWindow, mode: 'dark' | 'light'): void {
  const c = THEME_COLORS[mode]
  win.setBackgroundColor(c.bg)
  if (process.platform !== 'darwin') {
    try {
      win.setTitleBarOverlay({ color: c.bg, symbolColor: c.symbol, height: TITLEBAR_HEIGHT })
    } catch {
      /* plataforma sem overlay */
    }
  }
}

/** URL esperada para frames confiáveis (usada para validar o remetente IPC). */
export function isTrustedSender(url: string | undefined): boolean {
  if (!url) return false
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    return url.startsWith(process.env.ELECTRON_RENDERER_URL)
  }
  try {
    const u = new URL(url)
    const expected = pathToFileURL(join(__dirname, '../renderer/index.html'))
    return u.protocol === 'file:' && decodeURIComponent(u.pathname).toLowerCase() ===
      decodeURIComponent(expected.pathname).toLowerCase()
  } catch {
    return false
  }
}
