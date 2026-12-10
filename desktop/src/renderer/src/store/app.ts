/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import { applyLangPref } from '@/lib/bootLang'
import type { BackendState, Post, Settings, TelegramStatus } from '@shared/types'
import { rpc } from '@/lib/rpc'

export type Page = 'dashboard' | 'composer' | 'queue' | 'calendar' | 'channels' | 'activity' | 'settings'

export interface ComposerParams {
  editId?: number
  /** Post usado como modelo (duplicar) */
  template?: Post
  /** Data sugerida (ISO) ao criar a partir do calendário */
  date?: string
  /** Rascunho a continuar editando */
  draftId?: number
  /** Nome do modelo usado para preencher o post */
  templateName?: string
  /** Destinos já marcados (ex.: "Postar na pasta") */
  targets?: number[]
}

export interface PageParams {
  composer?: ComposerParams
  focusPostId?: number
  /** Aba inicial da página Postagens */
  queueTab?: 'drafts'
}

interface AppState {
  backend: BackendState | null
  telegram: TelegramStatus | null
  settings: Settings | null
  page: Page
  params: PageParams
  /** Incrementado a cada navegação para forçar remontagem do compositor */
  navKey: number
  composerDirty: boolean

  setBackend: (s: BackendState | null) => void
  setTelegram: (s: TelegramStatus) => void
  setSettings: (s: Settings) => void
  loadTelegram: () => Promise<void>
  loadSettings: () => Promise<void>
  updateSettings: (values: Partial<Settings>) => Promise<void>
  navigate: (page: Page, params?: PageParams) => void
  setComposerDirty: (dirty: boolean) => void
}

export const useApp = create<AppState>((set, get) => ({
  backend: null,
  telegram: null,
  settings: null,
  page: 'dashboard',
  params: {},
  navKey: 0,
  composerDirty: false,

  setBackend: (backend) => set({ backend }),
  setTelegram: (telegram) => set({ telegram }),
  setSettings: (settings) => {
    set({ settings })
    applyLangPref(settings?.language)
  },

  loadTelegram: async () => set({ telegram: await rpc('auth.status') }),
  loadSettings: async () => {
    const settings = await rpc('settings.get')
    set({ settings })
    applyLangPref(settings.language)
  },

  updateSettings: async (values) => {
    const prev = get().settings
    if (prev) set({ settings: { ...prev, ...values } }) // otimista
    try {
      const settings = await rpc('settings.set', { values })
      set({ settings })
      if (values.language !== undefined) applyLangPref(settings.language)
    } catch (err) {
      if (prev) set({ settings: prev })
      throw err
    }
  },

  navigate: (page, params = {}) =>
    set((s) => ({ page, params, navKey: s.navKey + 1, composerDirty: page === 'composer' ? s.composerDirty : false })),

  setComposerDirty: (composerDirty) => set({ composerDirty })
}))
