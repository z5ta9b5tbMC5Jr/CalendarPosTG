/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Processo principal: ciclo de vida do app, janela, bandeja, backend Python e atualizações.
 *
 * Desenvolvido por: Bypass-dev
 */
import { app, BrowserWindow, Menu, Notification, nativeTheme, type Tray } from 'electron'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { APP_NAME } from '@shared/meta'
import { FORWARDED_EVENTS, IPC } from '@shared/rpc'
import type { Settings } from '@shared/types'
import { BackendProcess } from './backend/BackendProcess'
import { registerIpc } from './ipc'
import { loadMasterKey } from './keystore'
import { hardenBeforeReady, hardenSession } from './security'
import { applyTrayTexts, createTray, type TrayActions } from './tray'
import { resolveLang, setLang } from '@shared/i18n'
import { Updater } from './updater'
import { appIconPath, createMainWindow } from './window'

const isDev = !app.isPackaged
app.setAppUserModelId('io.github.calendarpostg')

// Pasta de dados FIXA (conta, posts, rascunhos, chave mestra). Nunca depende do nome do
// executável/produto: atualizações e reinstalações sempre encontram os mesmos dados.
// Precisa vir antes do bloqueio de instância única, que também usa essa pasta.
app.setPath('userData', join(app.getPath('appData'), APP_NAME))

hardenBeforeReady()

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let mainWindow: BrowserWindow | null = null
  let tray: Tray | null = null
  let trayActions: TrayActions | null = null
  let backend: BackendProcess | null = null
  let updater: Updater | null = null
  let quitting = false
  let settings: Partial<Settings> = { closeToTray: true }
  // Abre na bandeja: ao ligar o computador (--hidden) ou ao voltar de uma atualização silenciosa
  const relaunchMarker = join(app.getPath('userData'), 'relaunch-hidden')
  const startHidden = process.argv.includes('--hidden') || consumeMarker(relaunchMarker)

  const showWindow = (): void => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }

  const sendToRenderer = (event: string, data: unknown): void => {
    mainWindow?.webContents.send(IPC.event, event, data)
  }

  const applySettings = (next: Partial<Settings>): void => {
    settings = { ...settings, ...next }
    if (!isDev && typeof next.launchAtStartup === 'boolean') {
      app.setLoginItemSettings({ openAtLogin: next.launchAtStartup, args: ['--hidden'] })
    }
    if (next.theme) nativeTheme.themeSource = next.theme
    if (next.language !== undefined) {
      setLang(resolveLang(next.language, app.getPreferredSystemLanguages()))
      if (tray && trayActions) applyTrayTexts(tray, trayActions)
    }
  }

  app.on('second-instance', showWindow)

  app.whenReady().then(async () => {
    // Idioma do sistema até as Configurações dizerem outro
    setLang(resolveLang(null, app.getPreferredSystemLanguages()))
    hardenSession(isDev)
    Menu.setApplicationMenu(null)

    const dataDir = join(app.getPath('userData'), 'data')
    const { key, secure } = await loadMasterKey()
    backend = new BackendProcess(dataDir, key)

    const notify = (title: string, body: string, onClick?: () => void): void => {
      if (!Notification.isSupported()) return
      const notif = new Notification({ title, body, icon: appIconPath(), silent: false })
      if (onClick) notif.on('click', onClick)
      notif.show()
    }

    updater = new Updater({
      backend,
      autoDownload: () => settings.autoUpdate !== false,
      onStatus: (status) => mainWindow?.webContents.send(IPC.updateStatus, status),
      notify: (title, body) =>
        notify(title, body, () => {
          showWindow()
          sendToRenderer('ui.navigate', { page: 'settings' })
        }),
      canInstallSilently: () => settings.autoUpdate !== false && !mainWindow?.isVisible(),
      beforeInstall: (silent) => {
        if (silent) writeMarker(relaunchMarker)
        quitting = true
        tray?.destroy()
      }
    })

    registerIpc({ backend, updater, getWindow: () => mainWindow, dataDir, secureStorage: secure })

    backend.on('state', (state) => mainWindow?.webContents.send(IPC.backendState, state))
    backend.on('event', (event: string, data: unknown) => {
      if (event === 'settings.changed') applySettings(data as Settings)
      if (event === 'notify') {
        const n = data as { title: string; body: string; postId: number | null }
        notify(n.title, n.body, () => {
          showWindow()
          sendToRenderer('ui.navigate', { page: 'queue', postId: n.postId ?? undefined })
        })
        return
      }
      if (FORWARDED_EVENTS.has(event)) sendToRenderer(event, data)
    })

    mainWindow = createMainWindow(startHidden)
    mainWindow.on('close', (e) => {
      if (!quitting && settings.closeToTray) {
        e.preventDefault()
        mainWindow?.hide()
        updater?.installSilentlyIfIdle()
      }
    })
    mainWindow.on('closed', () => (mainWindow = null))

    // Ferramenta de desenvolvimento: captura a janela em PNG (ignorado no app empacotado)
    const capture = process.env.CALENDARPOS_CAPTURE
    if (isDev && capture) {
      const win = mainWindow
      win.webContents.once('did-finish-load', () => {
        setTimeout(async () => {
          const { writeFileSync } = await import('node:fs')
          writeFileSync(capture, (await win.capturePage()).toPNG())
          console.log(`[dev] captura salva em ${capture}`)
        }, Number(process.env.CALENDARPOS_CAPTURE_DELAY ?? 6000))
      })
    }

    trayActions = {
      show: showWindow,
      newPost: () => {
        showWindow()
        sendToRenderer('ui.navigate', { page: 'composer' })
      },
      checkUpdates: () => {
        showWindow()
        sendToRenderer('ui.navigate', { page: 'settings' })
        void updater?.check()
      },
      quit: () => {
        quitting = true
        app.quit()
      }
    }
    tray = createTray(trayActions)

    await backend.start()
    try {
      applySettings(await backend.request<Settings>('settings.get'))
    } catch {
      /* usa padrões */
    }
    // Só verifica atualizações com o backend no ar (a instalação depende dele para drenar envios)
    updater.start()
  })

  app.on('before-quit', () => {
    quitting = true
  })

  let cleanedUp = false
  app.on('will-quit', (e) => {
    if (cleanedUp || !backend) return
    e.preventDefault()
    cleanedUp = true
    tray?.destroy()
    updater?.stop()
    void backend.stop().finally(() => app.quit())
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !settings.closeToTray) app.quit()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && backend) mainWindow = createMainWindow(false)
    else showWindow()
  })
}

/** Marca "reabrir na bandeja" para depois da atualização silenciosa (lida uma vez só) */
function consumeMarker(path: string): boolean {
  if (!existsSync(path)) return false
  try {
    rmSync(path, { force: true })
  } catch {
    /* sem problema */
  }
  return true
}

function writeMarker(path: string): void {
  try {
    writeFileSync(path, String(Date.now()))
  } catch {
    /* sem a marca o app só reabre visível */
  }
}
