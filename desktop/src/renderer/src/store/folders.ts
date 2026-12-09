/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { Folder, FolderColor, FolderInput } from '@shared/types'
import { rpc } from '@/lib/rpc'

/** Cores das pastas (mesma lista validada pelo backend) */
export const FOLDER_COLORS: Record<FolderColor, string> = {
  violet: '#8b5cf6',
  blue: '#3b82f6',
  cyan: '#06b6d4',
  emerald: '#10b981',
  amber: '#f59e0b',
  orange: '#f97316',
  rose: '#f43f5e',
  pink: '#ec4899',
  slate: '#64748b'
}

interface FoldersState {
  list: Folder[]
  loaded: boolean
  load: () => Promise<void>
  save: (input: FolderInput) => Promise<Folder>
  setMember: (folderId: number, chatId: number, member: boolean) => Promise<void>
  remove: (id: number) => Promise<void>
}

const put = (list: Folder[], f: Folder): Folder[] =>
  list.some((x) => x.id === f.id) ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f]

export const useFolders = create<FoldersState>((set) => ({
  list: [],
  loaded: false,

  load: async () => set({ list: await rpc('folders.list'), loaded: true }),

  save: async (input) => {
    const f = await rpc('folders.save', { folder: input })
    set((s) => ({ list: put(s.list, f) }))
    return f
  },

  setMember: async (folderId, chatId, member) => {
    // otimista: a interface responde na hora
    set((s) => ({
      list: s.list.map((f) =>
        f.id !== folderId ? f : { ...f, chatIds: member ? [...new Set([...f.chatIds, chatId])] : f.chatIds.filter((c) => c !== chatId) }
      )
    }))
    const f = await rpc('folders.setMember', { folderId, chatId, member })
    set((s) => ({ list: put(s.list, f) }))
  },

  remove: async (id) => {
    await rpc('folders.remove', { id })
    set((s) => ({ list: s.list.filter((f) => f.id !== id) }))
  }
}))
