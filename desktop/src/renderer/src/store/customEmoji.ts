/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { CustomEmoji, CustomEmojiFile, CustomEmojiPack } from '@shared/types'
import { rpc } from '@/lib/rpc'

/** null = não foi possível obter (mostra o emoji comum de reserva) */
type FileState = CustomEmojiFile | null

interface CustomEmojiState {
  files: Record<string, FileState>
  packs: CustomEmojiPack[] | null
  packItems: Record<string, CustomEmoji[]>
  recent: CustomEmoji[]
  loadPacks: (refresh?: boolean) => Promise<CustomEmojiPack[]>
  loadPack: (id: string) => Promise<CustomEmoji[]>
  /** Pede o arquivo (agrupa os pedidos que chegam juntos numa só chamada) */
  want: (id: string) => void
  pushRecent: (e: CustomEmoji) => void
  reset: () => void
}

const RECENT_KEY = 'calendarpos.recentCustomEmoji'
const MAX_RECENT = 32

function readRecent(): CustomEmoji[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as CustomEmoji[]
    return Array.isArray(raw) ? raw.filter((e) => /^\d{1,20}$/.test(e?.id)).slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

const pending: string[] = []
const queued = new Set<string>()
const inFlight = new Set<string>()
/** Pedidos pequenos e em paralelo: cada emoji aparece assim que chega */
const BATCH_SIZE = 6
const MAX_REQUESTS = 5
let running = 0
let timer: ReturnType<typeof setTimeout> | null = null

export const useCustomEmoji = create<CustomEmojiState>((set, get) => {
  const pump = (): void => {
    timer = null
    while (running < MAX_REQUESTS && pending.length) {
      const ids = pending.splice(0, BATCH_SIZE)
      ids.forEach((id) => {
        queued.delete(id)
        inFlight.add(id)
      })
      running++
      void rpc('emoji.files', { ids })
        .catch((): CustomEmojiFile[] => [])
        .then((got) => {
          const next: Record<string, FileState> = {}
          for (const id of ids) next[id] = null
          for (const f of got) next[f.id] = f
          ids.forEach((id) => inFlight.delete(id))
          set((s) => ({ files: { ...s.files, ...next } }))
        })
        .finally(() => {
          running--
          pump()
        })
    }
  }

  return {
    files: {},
    packs: null,
    packItems: {},
    recent: readRecent(),

    loadPacks: async (refresh = false) => {
      const packs = await rpc('emoji.packs', { refresh })
      set({ packs })
      return packs
    },

    loadPack: async (id) => {
      const cached = get().packItems[id]
      if (cached) return cached
      const items = await rpc('emoji.pack', { id })
      set((s) => ({ packItems: { ...s.packItems, [id]: items } }))
      return items
    },

    want: (id) => {
      if (id in get().files || queued.has(id) || inFlight.has(id)) return
      queued.add(id)
      pending.push(id)
      if (!timer) timer = setTimeout(pump, 16)
    },

    pushRecent: (e) => {
      const recent = [e, ...get().recent.filter((x) => x.id !== e.id)].slice(0, MAX_RECENT)
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent))
      set({ recent })
    },

    reset: () => set({ packs: null, packItems: {}, files: {} })
  }
})
