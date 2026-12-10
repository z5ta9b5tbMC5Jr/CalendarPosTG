/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Ordenação dos canais e grupos por dados (membros, publicações, fila). Desenvolvido por: Bypass-dev */
import clsx from 'clsx'
import { ArrowDownUp, Check } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Chat, ChatStats } from '@shared/types'
import { Popover } from '@/components/ui/Popover'
import { intlLocale, t, tk } from '@shared/i18n'

export type ChatSortKey = 'name' | 'members' | 'membersAsc' | 'published' | 'scheduled' | 'next' | 'recent'

export const SORT_LABEL: Record<ChatSortKey, string> = {
  name: tk('Nome (A–Z)'),
  members: tk('Mais membros'),
  membersAsc: tk('Menos membros'),
  published: tk('Mais publicações'),
  scheduled: tk('Mais agendamentos'),
  next: tk('Próximo envio'),
  recent: tk('Publicado recentemente')
}

const GROUPS: { title: string; keys: ChatSortKey[] }[] = [
  { title: tk('Público'), keys: ['members', 'membersAsc'] },
  { title: tk('Postagens'), keys: ['published', 'scheduled', 'next', 'recent'] },
  { title: tk('Outros'), keys: ['name'] }
]

const STORAGE_KEY = 'calendarpos.chatSort'

export function loadSort(): ChatSortKey {
  const v = localStorage.getItem(STORAGE_KEY)
  return v && v in SORT_LABEL ? (v as ChatSortKey) : 'name'
}

const byName = (a: Chat, b: Chat): number => a.title.localeCompare(b.title, intlLocale(), { sensitivity: 'base' })

/** Ordena sem perder os favoritos de vista na ordem por nome (mesma regra da lista original) */
export function sortChats(list: Chat[], key: ChatSortKey, stats: Record<number, ChatStats>): Chat[] {
  const st = (c: Chat): ChatStats | undefined => stats[c.id]
  const desc = (a: number, b: number): number => b - a
  const out = [...list]
  switch (key) {
    case 'name':
      return out.sort((a, b) => Number(b.favorite) - Number(a.favorite) || byName(a, b))
    case 'members':
      return out.sort((a, b) => desc(a.members ?? -1, b.members ?? -1) || byName(a, b))
    case 'membersAsc':
      return out.sort((a, b) => (a.members ?? Infinity) - (b.members ?? Infinity) || byName(a, b))
    case 'published':
      return out.sort((a, b) => desc(st(a)?.published ?? 0, st(b)?.published ?? 0) || byName(a, b))
    case 'scheduled':
      return out.sort((a, b) => desc(st(a)?.scheduled ?? 0, st(b)?.scheduled ?? 0) || byName(a, b))
    case 'next': {
      // Quem tem envio marcado primeiro (o mais próximo no topo); o resto por nome
      const at = (c: Chat): string => st(c)?.nextSendAt ?? '￿'
      return out.sort((a, b) => at(a).localeCompare(at(b)) || byName(a, b))
    }
    case 'recent': {
      const at = (c: Chat): string => st(c)?.lastSentAt ?? ''
      return out.sort((a, b) => at(b).localeCompare(at(a)) || byName(a, b))
    }
  }
}

export function ChatSortMenu({ value, onChange }: { value: ChatSortKey; onChange: (k: ChatSortKey) => void }) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const pick = (k: ChatSortKey): void => {
    localStorage.setItem(STORAGE_KEY, k)
    onChange(k)
    setOpen(false)
  }
  return (
    <>
      <button ref={anchor} type="button" className={clsx('chip chat-sort', open && 'is-active')} onClick={() => setOpen((o) => !o)}>
        <ArrowDownUp size={13} />
        <span className="muted">{t('Ordenar:')}</span> {t(SORT_LABEL[value])}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} placement="bottom-end" className="menu chat-sort__menu">
        {GROUPS.map((g) => (
          <div key={g.title} className="chat-sort__group">
            <div className="chat-sort__title">{t(g.title)}</div>
            {g.keys.map((k) => (
              <button key={k} type="button" className={clsx('menu__item', value === k && 'is-active')} onClick={() => pick(k)}>
                <span className="grow">{t(SORT_LABEL[k])}</span>
                {value === k && <Check size={14} />}
              </button>
            ))}
          </div>
        ))}
      </Popover>
    </>
  )
}
