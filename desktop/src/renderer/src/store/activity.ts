/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { ActivityEntry } from '@shared/types'
import { rpc } from '@/lib/rpc'

interface ActivityState {
  items: ActivityEntry[]
  loaded: boolean
  hasMore: boolean
  load: () => Promise<void>
  loadMore: () => Promise<void>
  add: (e: ActivityEntry) => void
  clear: () => Promise<void>
}

const PAGE = 60

export const useActivity = create<ActivityState>((set, get) => ({
  items: [],
  loaded: false,
  hasMore: true,
  load: async () => {
    const items = await rpc('activity.list', { limit: PAGE })
    set({ items, loaded: true, hasMore: items.length === PAGE })
  },
  loadMore: async () => {
    const last = get().items.at(-1)
    if (!last || !get().hasMore) return
    const more = await rpc('activity.list', { limit: PAGE, before: last.id })
    set((s) => ({ items: [...s.items, ...more], hasMore: more.length === PAGE }))
  },
  add: (e) => set((s) => ({ items: [e, ...s.items].slice(0, 500) })),
  clear: async () => {
    await rpc('activity.clear')
    set({ items: [], hasMore: false })
  }
}))
