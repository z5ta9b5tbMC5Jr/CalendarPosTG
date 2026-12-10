/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { Post, Template, TemplateInput } from '@shared/types'
import { t } from '@shared/i18n'
import { rpc } from '@/lib/rpc'
import { useChats } from './chats'

/** Conteúdo a salvar como modelo (vindo de um post, rascunho ou do compositor) */
export type TemplateDraft = Omit<TemplateInput, 'id' | 'name'> & { suggestedName: string }

interface TemplatesState {
  list: Template[]
  loaded: boolean
  /** Pedido aberto da janela "Salvar como modelo" */
  request: TemplateDraft | null
  load: () => Promise<void>
  save: (input: TemplateInput) => Promise<Template>
  rename: (id: number, name: string) => Promise<void>
  remove: (id: number) => Promise<void>
  /** Cópias novas das imagens + contador de uso; devolve um "post" pronto para o compositor */
  prepare: (id: number) => Promise<Post>
  ask: (draft: TemplateDraft) => void
  closeAsk: () => void
}

const put = (list: Template[], tpl: Template): Template[] => [tpl, ...list.filter((x) => x.id !== tpl.id)]

export const useTemplates = create<TemplatesState>((set) => ({
  list: [],
  loaded: false,
  request: null,

  load: async () => set({ list: await rpc('templates.list'), loaded: true }),

  save: async (input) => {
    const t = await rpc('templates.save', { template: input })
    set((s) => ({ list: put(s.list, t) }))
    return t
  },

  rename: async (id, name) => {
    const t = await rpc('templates.rename', { id, name })
    set((s) => ({ list: s.list.map((x) => (x.id === id ? t : x)) }))
  },

  remove: async (id) => {
    await rpc('templates.remove', { id })
    set((s) => ({ list: s.list.filter((x) => x.id !== id) }))
  },

  prepare: async (id) => {
    const t = await rpc('templates.use', { id })
    // Na lista fica o modelo com as imagens dele; as cópias (t.media) vão para o post novo
    set((s) => {
      const own = s.list.find((x) => x.id === id)?.media ?? []
      return { list: put(s.list, { ...t, media: own }) }
    })
    const chats = useChats.getState().list
    const known = t.targets.filter((id) => chats.some((c) => c.id === id))
    return {
      id: 0,
      source: t.source,
      html: '',
      options: t.options,
      note: t.note,
      sendAt: new Date().toISOString(),
      deleteAt: null,
      status: 'scheduled',
      createdAt: '',
      updatedAt: '',
      media: t.media,
      targets: known.map((chatId) => {
        const topic = t.topics.find((x) => x.chatId === chatId)
        return {
          id: 0,
          chatId,
          chatTitle: chats.find((c) => c.id === chatId)?.title ?? '',
          status: 'pending',
          messageIds: [],
          error: null,
          sentAt: null,
          deletedAt: null,
          sendAt: null,
          deleteAt: null,
          topicId: topic?.topicId ?? null,
          topicTitle: topic?.topicTitle ?? null
        }
      })
    }
  },

  ask: (request) => set({ request }),
  closeAsk: () => set({ request: null })
}))

/** Nome sugerido: começo do texto, sem marcação */
export function suggestName(source: string): string {
  const plain = source
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_~|`>#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.slice(0, 40) || t('Meu modelo')
}
