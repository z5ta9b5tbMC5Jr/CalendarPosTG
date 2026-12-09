/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { Chat, ForumTopic } from '@shared/types'
import { rpc } from '@/lib/rpc'

interface ChatsState {
  list: Chat[]
  loaded: boolean
  refreshing: boolean
  avatars: Record<number, string | null | undefined>
  /** Tópicos já carregados de cada grupo-fórum */
  topics: Record<number, ForumTopic[] | undefined>
  loadTopics: (id: number, force?: boolean) => Promise<ForumTopic[]>
  setDefaultTopic: (id: number, topic: { id: number; title: string } | null) => Promise<void>
  load: (refresh?: boolean) => Promise<void>
  setFavorite: (id: number, favorite: boolean) => Promise<void>
  loadAvatar: (id: number) => void
  reset: () => void
}

const inflight = new Set<number>()

export const useChats = create<ChatsState>((set, get) => ({
  list: [],
  loaded: false,
  refreshing: false,
  avatars: {},
  topics: {},

  loadTopics: async (id, force = false) => {
    const cached = get().topics[id]
    if (cached && !force) return cached
    const list = await rpc('chats.topics', { id })
    set((s) => ({ topics: { ...s.topics, [id]: list } }))
    return list
  },

  setDefaultTopic: async (id, topic) => {
    set((s) => ({
      list: s.list.map((c) => (c.id === id ? { ...c, defaultTopicId: topic?.id ?? null, defaultTopicTitle: topic?.title ?? null } : c))
    }))
    set({ list: await rpc('chats.setDefaultTopic', { id, topicId: topic?.id ?? null, topicTitle: topic?.title ?? null }) })
  },

  load: async (refresh = false) => {
    if (refresh) set({ refreshing: true })
    try {
      set({ list: await rpc('chats.list', { refresh }), loaded: true })
    } finally {
      set({ refreshing: false })
    }
  },

  setFavorite: async (id, favorite) => {
    set((s) => ({ list: s.list.map((c) => (c.id === id ? { ...c, favorite } : c)) }))
    set({ list: await rpc('chats.setFavorite', { id, favorite }) })
  },

  loadAvatar: (id) => {
    if (get().avatars[id] !== undefined || inflight.has(id)) return
    inflight.add(id)
    rpc('chats.avatar', { id })
      .then((url) => set((s) => ({ avatars: { ...s.avatars, [id]: url } })))
      .catch(() => set((s) => ({ avatars: { ...s.avatars, [id]: null } })))
      .finally(() => inflight.delete(id))
  },

  reset: () => set({ list: [], loaded: false, avatars: {}, topics: {} })
}))
