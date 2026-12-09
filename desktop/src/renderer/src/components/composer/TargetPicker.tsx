/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Megaphone, Plus, RefreshCw, Search, Star, Users, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { Chat } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Popover } from '@/components/ui/Popover'
import { Spinner } from '@/components/ui/Spinner'
import { compactNumber } from '@/lib/format'
import { useChats } from '@/store/chats'

export const KIND_LABEL: Record<Chat['kind'], string> = {
  channel: 'Canal',
  megagroup: 'Supergrupo',
  group: 'Grupo',
  self: 'Mensagens salvas'
}

export function TargetPicker({ value, onChange, invalid }: { value: number[]; onChange: (ids: number[]) => void; invalid?: boolean }) {
  const chats = useChats((s) => s.list)
  const refreshing = useChats((s) => s.refreshing)
  const load = useChats((s) => s.load)
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'channel' | 'group' | 'fav'>('all')

  const selected = value.map((id) => chats.find((c) => c.id === id)).filter(Boolean) as Chat[]
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return chats.filter((c) => {
      if (filter === 'channel' && c.kind !== 'channel') return false
      if (filter === 'group' && !(c.kind === 'group' || c.kind === 'megagroup')) return false
      if (filter === 'fav' && !c.favorite) return false
      if (!term) return true
      return c.title.toLowerCase().includes(term) || (c.username ?? '').toLowerCase().includes(term)
    })
  }, [chats, q, filter])

  const toggle = (id: number): void => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  const allVisibleSelected = filtered.length > 0 && filtered.every((c) => value.includes(c.id))

  return (
    <div className={clsx('targets', invalid && 'is-invalid')}>
      <div className="targets__chips">
        <AnimatePresence initial={false}>
          {selected.map((c) => (
            <motion.span
              key={c.id}
              layout
              className="target-chip"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            >
              <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={22} />
              <span className="truncate">{c.title}</span>
              <button type="button" onClick={() => toggle(c.id)} aria-label={`Remover ${c.title}`}>
                <X size={13} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <button ref={anchor} type="button" className={clsx('target-add', open && 'is-open')} onClick={() => setOpen((o) => !o)}>
          <Plus size={15} />
          {selected.length ? 'Adicionar' : 'Escolher canais ou grupos'}
        </button>
      </div>

      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="target-popover">
        <div className="target-popover__search">
          <Search size={15} />
          <input autoFocus placeholder="Buscar canal ou grupo…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="icon-btn icon-btn--sm icon-btn--ghost" title="Atualizar lista do Telegram" onClick={() => void load(true)}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
          </button>
        </div>
        <div className="target-popover__filters">
          {(
            [
              ['all', 'Todos', null],
              ['channel', 'Canais', <Megaphone key="c" size={12} />],
              ['group', 'Grupos', <Users key="g" size={12} />],
              ['fav', 'Favoritos', <Star key="f" size={12} />]
            ] as const
          ).map(([id, label, icon]) => (
            <button key={id} type="button" className={clsx('chip', filter === id && 'is-active')} onClick={() => setFilter(id)}>
              {icon}
              {label}
            </button>
          ))}
          <div className="grow" />
          <button
            type="button"
            className="link-btn"
            onClick={() =>
              onChange(
                allVisibleSelected
                  ? value.filter((id) => !filtered.some((c) => c.id === id))
                  : [...new Set([...value, ...filtered.map((c) => c.id)])]
              )
            }
          >
            {allVisibleSelected ? 'Limpar' : 'Selecionar todos'}
          </button>
        </div>
        <div className="target-popover__list">
          {filtered.length === 0 && <div className="target-popover__empty">Nenhum chat encontrado.</div>}
          {filtered.map((c) => {
            const on = value.includes(c.id)
            return (
              <button key={c.id} type="button" className={clsx('target-option', on && 'is-on')} onClick={() => toggle(c.id)}>
                <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={34} />
                <span className="grow target-option__text">
                  <span className="truncate target-option__title">
                    {c.title}
                    {c.favorite && <Star size={11} className="target-option__star" fill="currentColor" />}
                  </span>
                  <span className="target-option__sub">
                    {KIND_LABEL[c.kind]}
                    {c.username && ` · @${c.username}`}
                    {c.members ? ` · ${compactNumber(c.members)}` : ''}
                  </span>
                </span>
                <span className="target-option__check">{on && <Check size={13} strokeWidth={3} />}</span>
              </button>
            )
          })}
        </div>
        <div className="target-popover__foot">
          <span className="subtle">{value.length} selecionado(s)</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setOpen(false)}>
            Concluir
          </button>
        </div>
      </Popover>
    </div>
  )
}
