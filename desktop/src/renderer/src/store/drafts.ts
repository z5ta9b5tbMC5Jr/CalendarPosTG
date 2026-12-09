/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { Draft, PostOptions } from '@shared/types'
import { rpc } from '@/lib/rpc'

interface DraftsState {
  list: Draft[]
  loaded: boolean
  load: () => Promise<void>
  upsert: (d: Draft) => void
  remove: (id: number) => Promise<void>
  forget: (id: number) => void
}

/** Rascunho único das versões antigas (localStorage). Migrado para o banco uma única vez. */
export const LEGACY_DRAFT_KEY = 'calendarpos.draft.v1'

async function migrateLegacyDraft(): Promise<void> {
  const raw = localStorage.getItem(LEGACY_DRAFT_KEY)
  if (!raw) return
  try {
    const d = JSON.parse(raw) as { source?: unknown; targets?: unknown; options?: Partial<PostOptions>; note?: unknown }
    const source = typeof d.source === 'string' ? d.source : ''
    const targets = Array.isArray(d.targets) ? d.targets.filter((x): x is number => Number.isInteger(x)) : []
    if (source.trim() || targets.length) {
      await rpc('drafts.save', {
        draft: {
          source,
          targets,
          mediaIds: [],
          options: { silent: false, disablePreview: false, pin: false, ...d.options },
          note: typeof d.note === 'string' && d.note.trim() ? d.note : null,
          schedule: { mode: 'at', sendAt: null, deleteOn: false, deleteMode: 'after', deleteAfterHours: 24, deleteAt: null }
        }
      })
    }
  } catch {
    return // mantém a chave para tentar de novo na próxima abertura
  }
  localStorage.removeItem(LEGACY_DRAFT_KEY)
}

const byRecent = (a: Draft, b: Draft): number => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id

export const useDrafts = create<DraftsState>((set, get) => ({
  list: [],
  loaded: false,

  load: async () => {
    await migrateLegacyDraft()
    const list = await rpc('drafts.list')
    set({ list: [...list].sort(byRecent), loaded: true })
  },

  upsert: (d) => set({ list: [d, ...get().list.filter((x) => x.id !== d.id)].sort(byRecent) }),

  remove: async (id) => {
    await rpc('drafts.remove', { id })
    get().forget(id)
  },

  forget: (id) => set({ list: get().list.filter((x) => x.id !== id) })
}))
