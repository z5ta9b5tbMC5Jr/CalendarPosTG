/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import type { RpcMethod, RpcParams, RpcResult } from '@shared/rpc'
import type { ImportResult, RpcErrorShape } from '@shared/types'
import { t } from '@shared/i18n'

export class RpcError extends Error {
  code: string
  data?: Record<string, unknown>
  constructor(e: RpcErrorShape) {
    super(e.message)
    this.code = e.code
    this.data = e.data
  }
}

type Response<T> = { ok: true; result: T } | { ok: false; error: RpcErrorShape }

function unwrap<T>(res: Response<T>): T {
  if (!res.ok) throw new RpcError(res.error)
  return res.result
}

export async function rpc<M extends RpcMethod>(method: M, params?: RpcParams<M>): Promise<RpcResult<M>> {
  return unwrap(await window.calendarpos.invoke(method, params))
}

export async function pickImages(): Promise<ImportResult> {
  return unwrap(await window.calendarpos.media.pick())
}

export async function importDroppedFiles(files: File[]): Promise<ImportResult> {
  return unwrap(await window.calendarpos.media.importFiles(files))
}

/** Imagem copiada (sem arquivo), lida pelo processo principal */
export async function pasteClipboardImage(): Promise<ImportResult> {
  return unwrap(await window.calendarpos.media.pasteImage())
}

export function errorMessage(err: unknown): string {
  if (err instanceof RpcError) return err.message
  if (err instanceof Error) return err.message
  return t('Algo deu errado.')
}

export function errorField(err: unknown): string | undefined {
  return err instanceof RpcError ? (err.data?.field as string | undefined) : undefined
}
