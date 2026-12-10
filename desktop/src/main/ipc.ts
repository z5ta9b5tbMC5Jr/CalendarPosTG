/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Ponte IPC: único caminho entre a interface (sandbox) e o resto do sistema.
 * Cada handler valida o remetente e os argumentos antes de agir.
 *
 * Desenvolvido por: Bypass-dev
 */
import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { statSync } from 'node:fs'
import { extname, isAbsolute } from 'node:path'
import { IPC, RENDERER_METHODS } from '@shared/rpc'
import type { AppInfo, ImportResult, RpcErrorShape } from '@shared/types'
import { AUTHOR, CREDITS } from '@shared/meta'
import type { BackendProcess } from './backend/BackendProcess'
import type { Updater } from './updater'
import { openExternalSafe } from './security'
import { applyWindowTheme, isTrustedSender } from './window'
import { readTelegramClipboard, withClipboardImage } from './clipboard'
import { t } from '@shared/i18n'

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif']
const MAX_IMPORT = 10

type Result<T> = { ok: true; result: T } | { ok: false; error: RpcErrorShape }

function fail(code: string, message: string): Result<never> {
  return { ok: false, error: { code, message } }
}

function normalizeError(err: unknown): RpcErrorShape {
  if (err && typeof err === 'object' && 'code' in err && 'message' in err) {
    const e = err as RpcErrorShape
    return { code: String(e.code), message: String(e.message), data: e.data }
  }
  return { code: 'internal', message: t('Erro inesperado.') }
}

function trusted(event: IpcMainInvokeEvent): boolean {
  return isTrustedSender(event.senderFrame?.url)
}

export interface IpcDeps {
  backend: BackendProcess
  updater: Updater
  getWindow: () => BrowserWindow | null
  dataDir: string
  secureStorage: boolean
}

export function registerIpc({ backend, updater, getWindow, dataDir, secureStorage }: IpcDeps): void {
  const importPaths = async (paths: string[]): Promise<Result<ImportResult>> => {
    try {
      const result = await backend.request<ImportResult>('media.import', { paths }, 180_000)
      return { ok: true, result }
    } catch (err) {
      return { ok: false, error: normalizeError(err) }
    }
  }

  ipcMain.handle(IPC.rpc, async (event, method: unknown, params: unknown): Promise<Result<unknown>> => {
    if (!trusted(event)) return fail('forbidden', t('Origem não autorizada.'))
    if (typeof method !== 'string' || !RENDERER_METHODS.has(method)) {
      return fail('forbidden', t('Operação não permitida.'))
    }
    if (params !== undefined && params !== null && (typeof params !== 'object' || Array.isArray(params))) {
      return fail('invalid_params', t('Parâmetros inválidos.'))
    }
    try {
      const result = await backend.request(method, params ?? {})
      return { ok: true, result }
    } catch (err) {
      return { ok: false, error: normalizeError(err) }
    }
  })

  ipcMain.handle(IPC.getBackendState, (event) => (trusted(event) ? backend.state : null))
  ipcMain.handle(IPC.getBackendError, (event) => (trusted(event) ? backend.fatalError : null))

  // Atualizações: a interface só consulta e pede ações; quem decide e executa é o main
  ipcMain.handle(IPC.updateGet, (event) => (trusted(event) ? updater.current : null))
  ipcMain.handle(IPC.updateCheck, (event) => (trusted(event) ? updater.check() : null))
  ipcMain.handle(IPC.updateDownload, (event) => (trusted(event) ? updater.download() : null))
  ipcMain.handle(IPC.updateInstall, (event) => (trusted(event) ? updater.install() : null))

  ipcMain.handle(IPC.pickImages, async (event): Promise<Result<ImportResult>> => {
    if (!trusted(event)) return fail('forbidden', t('Origem não autorizada.'))
    const win = getWindow()
    const options: Electron.OpenDialogOptions = {
      title: t('Escolher imagens'),
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Imagens', extensions: IMAGE_EXTENSIONS }]
    }
    const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (res.canceled || res.filePaths.length === 0) return { ok: true, result: { items: [], errors: [] } }
    return importPaths(res.filePaths.slice(0, MAX_IMPORT))
  })

  // Arrastar-e-soltar: caminhos obtidos via webUtils.getPathForFile no preload.
  ipcMain.handle(IPC.importPaths, async (event, paths: unknown): Promise<Result<ImportResult>> => {
    if (!trusted(event)) return fail('forbidden', t('Origem não autorizada.'))
    if (!Array.isArray(paths) || paths.length === 0 || paths.length > MAX_IMPORT) {
      return fail('invalid_params', `Selecione de 1 a ${MAX_IMPORT} imagens.`)
    }
    const valid: string[] = []
    for (const p of paths) {
      if (typeof p !== 'string' || p.length > 4096 || !isAbsolute(p)) continue
      if (!IMAGE_EXTENSIONS.includes(extname(p).slice(1).toLowerCase())) continue
      try {
        if (!statSync(p).isFile()) continue
      } catch {
        continue
      }
      valid.push(p)
    }
    if (valid.length === 0) return fail('invalid_media', t('Nenhuma imagem válida (JPG, PNG, WEBP, BMP, GIF).'))
    return importPaths(valid)
  })

  // Colar: formatação do Telegram Desktop e imagens da área de transferência
  ipcMain.handle(IPC.clipboardTelegram, (event) => (trusted(event) ? readTelegramClipboard() : null))
  ipcMain.handle(IPC.pasteImage, async (event): Promise<Result<ImportResult>> => {
    if (!trusted(event)) return fail('forbidden', t('Origem não autorizada.'))
    const res = await withClipboardImage((path) => importPaths([path]))
    return res ?? fail('invalid_media', t('Nenhuma imagem na área de transferência.'))
  })

  ipcMain.handle(IPC.appInfo, (event): AppInfo | null => {
    if (!trusted(event)) return null
    return {
      name: app.getName(),
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      platform: `${process.platform} ${process.arch}`,
      dataDir,
      secureStorage,
      author: AUTHOR,
      credits: CREDITS
    }
  })

  ipcMain.handle(IPC.openExternal, (event, url: unknown) => {
    if (!trusted(event) || typeof url !== 'string') return false
    return openExternalSafe(url)
  })

  ipcMain.handle(IPC.openDataDir, async (event) => {
    if (!trusted(event)) return false
    await shell.openPath(dataDir)
    return true
  })

  ipcMain.handle(IPC.setTheme, (event, mode: unknown) => {
    if (!trusted(event) || (mode !== 'dark' && mode !== 'light')) return false
    const win = getWindow()
    if (win) applyWindowTheme(win, mode)
    return true
  })
}
