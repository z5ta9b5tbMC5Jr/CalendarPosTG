/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import type { ReactNode } from 'react'
import { create } from 'zustand'
import type { ConfirmLevel } from '@shared/types'

export interface ConfirmRequest {
  title: string
  description?: string
  /** Conteúdo do passo de revisão (resumo) */
  summary?: ReactNode
  /** Itens que o usuário precisa marcar no passo de verificação */
  checks?: string[]
  confirmLabel?: string
  danger?: boolean
  /** Força um nível (senão usa o das configurações) */
  level?: ConfirmLevel
  icon?: ReactNode
}

interface ConfirmState {
  request: (ConfirmRequest & { resolve: (ok: boolean) => void }) | null
  ask: (req: ConfirmRequest) => Promise<boolean>
  close: (ok: boolean) => void
}

export const useConfirm = create<ConfirmState>((set, get) => ({
  request: null,
  ask: (req) =>
    new Promise<boolean>((resolve) => {
      get().request?.resolve(false)
      set({ request: { ...req, resolve } })
    }),
  close: (ok) => {
    get().request?.resolve(ok)
    set({ request: null })
  }
}))

export const confirm = (req: ConfirmRequest): Promise<boolean> => useConfirm.getState().ask(req)
