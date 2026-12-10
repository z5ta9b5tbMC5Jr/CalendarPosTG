/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Preload (sandbox): expõe uma API mínima e tipada via contextBridge.
 * Nenhum módulo do Node nem o ipcRenderer cru chegam à interface.
 *
 * Desenvolvido por: Bypass-dev
 */
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC, type BackendEvent, type BackendEvents, type RpcMethod, type RpcParams, type RpcResult } from '@shared/rpc'
import type { AppInfo, BackendState, ClipboardTelegram, ImportResult, RpcErrorShape, UpdateStatus } from '@shared/types'

/** Resultados viajam embrulhados: Errors perdem campos ao cruzar o contextBridge. */
export type RpcResponse<T> = { ok: true; result: T } | { ok: false; error: RpcErrorShape }

const api = {
  invoke<M extends RpcMethod>(method: M, params?: RpcParams<M>): Promise<RpcResponse<RpcResult<M>>> {
    return ipcRenderer.invoke(IPC.rpc, method, params ?? {})
  },

  on<E extends BackendEvent>(event: E, listener: (data: BackendEvents[E]) => void): () => void {
    const handler = (_: unknown, name: string, data: BackendEvents[E]): void => {
      if (name === event) listener(data)
    }
    ipcRenderer.on(IPC.event, handler)
    return () => ipcRenderer.removeListener(IPC.event, handler)
  },

  backend: {
    state(): Promise<BackendState | null> {
      return ipcRenderer.invoke(IPC.getBackendState)
    },
    /** Motivo quando o serviço não pôde iniciar de forma definitiva (ex.: dados de versão mais nova) */
    error(): Promise<string | null> {
      return ipcRenderer.invoke(IPC.getBackendError)
    },
    onState(listener: (state: BackendState) => void): () => void {
      const handler = (_: unknown, state: BackendState): void => listener(state)
      ipcRenderer.on(IPC.backendState, handler)
      return () => ipcRenderer.removeListener(IPC.backendState, handler)
    }
  },

  media: {
    pick(): Promise<RpcResponse<ImportResult>> {
      return ipcRenderer.invoke(IPC.pickImages)
    },
    importFiles(files: File[]): Promise<RpcResponse<ImportResult>> {
      const paths = files.map((f) => webUtils.getPathForFile(f)).filter(Boolean)
      return ipcRenderer.invoke(IPC.importPaths, paths)
    },
    /** Arquivos colados com caminho no disco (ex.: copiados no Explorador) */
    pathsOf(files: File[]): string[] {
      return files.map((f) => webUtils.getPathForFile(f)).filter(Boolean)
    },
    /** Imagem copiada (sem arquivo, ex.: "Copiar imagem" no Telegram) */
    pasteImage(): Promise<RpcResponse<ImportResult>> {
      return ipcRenderer.invoke(IPC.pasteImage)
    }
  },

  clipboard: {
    /** Texto e formatação copiados do Telegram Desktop, se houver */
    telegram(): Promise<ClipboardTelegram | null> {
      return ipcRenderer.invoke(IPC.clipboardTelegram)
    }
  },

  app: {
    info(): Promise<AppInfo> {
      return ipcRenderer.invoke(IPC.appInfo)
    },
    openExternal(url: string): Promise<boolean> {
      return ipcRenderer.invoke(IPC.openExternal, url)
    },
    openDataDir(): Promise<boolean> {
      return ipcRenderer.invoke(IPC.openDataDir)
    },
    setTheme(mode: 'dark' | 'light'): Promise<boolean> {
      return ipcRenderer.invoke(IPC.setTheme, mode)
    },
    platform: process.platform
  },

  update: {
    status(): Promise<UpdateStatus | null> {
      return ipcRenderer.invoke(IPC.updateGet)
    },
    check(): Promise<UpdateStatus | null> {
      return ipcRenderer.invoke(IPC.updateCheck)
    },
    download(): Promise<UpdateStatus | null> {
      return ipcRenderer.invoke(IPC.updateDownload)
    },
    install(): Promise<UpdateStatus | null> {
      return ipcRenderer.invoke(IPC.updateInstall)
    },
    onStatus(listener: (status: UpdateStatus) => void): () => void {
      const handler = (_: unknown, status: UpdateStatus): void => listener(status)
      ipcRenderer.on(IPC.updateStatus, handler)
      return () => ipcRenderer.removeListener(IPC.updateStatus, handler)
    }
  }
}

export type CalendarPosApi = typeof api

contextBridge.exposeInMainWorld('calendarpos', api)
