/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { Post, Stats } from '@shared/types'
import { rpc } from '@/lib/rpc'

interface PostsState {
  byId: Record<number, Post>
  loaded: boolean
  loading: boolean
  stats: Stats | null
  load: () => Promise<void>
  loadStats: () => Promise<void>
  upsert: (p: Post) => void
  remove: (id: number) => void
}

let statsTimer: ReturnType<typeof setTimeout> | null = null

export const usePosts = create<PostsState>((set, get) => ({
  byId: {},
  loaded: false,
  loading: false,
  stats: null,

  load: async () => {
    if (get().loading) return
    set({ loading: true })
    try {
      const list = await rpc('posts.list', { limit: 1000, order: 'desc' })
      const byId: Record<number, Post> = {}
      for (const p of list) byId[p.id] = p
      set({ byId, loaded: true })
    } finally {
      set({ loading: false })
    }
    void get().loadStats()
  },

  loadStats: async () => set({ stats: await rpc('posts.stats') }),

  upsert: (p) => {
    if (!p) return
    set((s) => ({ byId: { ...s.byId, [p.id]: p } }))
    // Debounce: várias atualizações seguidas geram uma só consulta de estatísticas
    if (statsTimer) clearTimeout(statsTimer)
    statsTimer = setTimeout(() => void get().loadStats(), 300)
  },

  remove: (id) => {
    set((s) => {
      const next = { ...s.byId }
      delete next[id]
      return { byId: next }
    })
    void get().loadStats()
  }
}))

export function sortBySendAt(posts: Post[], dir: 'asc' | 'desc' = 'asc'): Post[] {
  const m = dir === 'asc' ? 1 : -1
  return [...posts].sort((a, b) => (a.sendAt < b.sendAt ? -m : a.sendAt > b.sendAt ? m : 0))
}
