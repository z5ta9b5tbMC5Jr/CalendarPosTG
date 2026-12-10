/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, ChevronUp, Crown, Folders, Megaphone, Plus, RefreshCw, Search, Star, Users, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { Chat } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Popover } from '@/components/ui/Popover'
import { Spinner } from '@/components/ui/Spinner'
import { compactNumber } from '@/lib/format'
import { useChats } from '@/store/chats'
import { FOLDER_COLORS, useFolders } from '@/store/folders'
import { t, tk, tn } from '@shared/i18n'

/** Marcados com tk(): mostre com t(KIND_LABEL[kind]) */
export const KIND_LABEL: Record<Chat['kind'], string> = {
  channel: tk('Canal'),
  megagroup: tk('Supergrupo'),
  group: tk('Grupo'),
  self: tk('Mensagens salvas')
}

/** A partir de quantos destinos a lista vira um resumo recolhível */
const COLLAPSE_AT = 8

export function TargetPicker({ value, onChange, invalid }: { value: number[]; onChange: (ids: number[]) => void; invalid?: boolean }) {
  const chats = useChats((s) => s.list)
  const refreshing = useChats((s) => s.refreshing)
  const load = useChats((s) => s.load)
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [chipQ, setChipQ] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [filter, setFilter] = useState<'all' | 'mine' | 'channel' | 'group' | 'fav'>('all')
  const folders = useFolders((s) => s.list)
  /** Pasta → ids que ainda existem na conta */
  const folderIds = (chatIds: number[]): number[] => chatIds.filter((id) => chats.some((c) => c.id === id))
  const toggleFolder = (chatIds: number[]): void => {
    const ids = folderIds(chatIds)
    const full = ids.length > 0 && ids.every((id) => value.includes(id))
    onChange(full ? value.filter((id) => !ids.includes(id)) : [...new Set([...value, ...ids])])
  }

  const selected = value.map((id) => chats.find((c) => c.id === id)).filter(Boolean) as Chat[]
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return chats.filter((c) => {
      if (filter === 'channel' && c.kind !== 'channel') return false
      if (filter === 'group' && !(c.kind === 'group' || c.kind === 'megagroup')) return false
      if (filter === 'fav' && !c.favorite) return false
      if (filter === 'mine' && !c.owner) return false
      if (!term) return true
      return c.title.toLowerCase().includes(term) || (c.username ?? '').toLowerCase().includes(term)
    })
  }, [chats, q, filter])

  const toggle = (id: number): void => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  const allVisibleSelected = filtered.length > 0 && filtered.every((c) => value.includes(c.id))

  // Muitos destinos: mostra um resumo e a lista só quando pedir (não polui o compositor)
  const collapsible = selected.length > COLLAPSE_AT
  const showChips = !collapsible || expanded
  const channels = selected.filter((c) => c.kind === 'channel').length
  const groups = selected.filter((c) => c.kind === 'group' || c.kind === 'megagroup').length
  const saved = selected.some((c) => c.kind === 'self')
  const chipTerm = chipQ.trim().toLowerCase()
  const chips = collapsible && chipTerm ? selected.filter((c) => c.title.toLowerCase().includes(chipTerm)) : selected

  return (
    <div className={clsx('targets', invalid && 'is-invalid')}>
      {collapsible && (
        <div className="targets__summary">
          <div className="targets__stack" aria-hidden>
            {selected.slice(0, 5).map((c) => (
              <ChatAvatar key={c.id} id={c.id} title={c.title} kind={c.kind} size={26} />
            ))}
          </div>
          <div className="grow targets__summary-text">
            <b>{tn(selected.length, '{n} destino selecionado', '{n} destinos selecionados')}</b>
            <span>
              {[
                channels && tn(channels, '{n} canal', '{n} canais'),
                groups && tn(groups, '{n} grupo', '{n} grupos'),
                saved && t('Mensagens salvas')
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          <button type="button" className="chip" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {expanded ? t('Ocultar lista') : t('Ver lista')}
          </button>
          <button
            type="button"
            className={clsx('chip', confirmClear && 'chip--danger')}
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true)
                setTimeout(() => setConfirmClear(false), 3000)
                return
              }
              setConfirmClear(false)
              onChange([])
            }}
            title={t('Remover todos os destinos')}
          >
            <X size={13} /> {confirmClear ? t('Remover todos?') : t('Limpar')}
          </button>
        </div>
      )}
      {collapsible && expanded && (
        <div className="targets__filter">
          <Search size={14} />
          <input placeholder={t('Filtrar destinos escolhidos…')} value={chipQ} onChange={(e) => setChipQ(e.target.value)} />
          {chipTerm && <span className="muted">{chips.length}</span>}
        </div>
      )}
      <div className={clsx('targets__chips', collapsible && 'is-scroll', !showChips && 'is-collapsed')}>
        <AnimatePresence initial={false}>
          {showChips && chips.map((c) => (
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
              <button type="button" onClick={() => toggle(c.id)} aria-label={t('Remover {name}', { name: c.title })}>
                <X size={13} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <button ref={anchor} type="button" className={clsx('target-add', open && 'is-open')} onClick={() => setOpen((o) => !o)}>
          <Plus size={15} />
          {selected.length ? t('Adicionar') : t('Escolher canais ou grupos')}
        </button>
      </div>

      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="target-popover">
        <div className="target-popover__search">
          <Search size={15} />
          <input autoFocus placeholder={t('Buscar canal ou grupo…')} value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="icon-btn icon-btn--sm icon-btn--ghost" title={t('Atualizar lista do Telegram')} onClick={() => void load(true)}>
            {refreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
          </button>
        </div>
        <div className="target-popover__filters">
          {(
            [
              ['all', t('Todos'), null],
              ['mine', t('Meus'), <Crown key="m" size={12} />],
              ['channel', t('Canais'), <Megaphone key="c" size={12} />],
              ['group', t('Grupos'), <Users key="g" size={12} />],
              ['fav', t('Favoritos'), <Star key="f" size={12} />]
            ] as const
          ).map(([id, label, icon]) => (
            <button key={id} type="button" className={clsx('chip', filter === id && 'is-active')} onClick={() => setFilter(id)}>
              {icon}
              {label}
            </button>
          ))}
        </div>
        {folders.length > 0 && (
          <div className="target-popover__folders">
            <span className="target-popover__folders-label">
              <Folders size={12} /> {t('Pastas')}
            </span>
            {folders.map((f) => {
              const ids = folderIds(f.chatIds)
              const got = ids.filter((id) => value.includes(id)).length
              const state = !ids.length || got === 0 ? 'none' : got === ids.length ? 'full' : 'some'
              return (
                <button
                  key={f.id}
                  type="button"
                  className={clsx('folder-pick', `is-${state}`)}
                  style={{ ['--folder' as string]: FOLDER_COLORS[f.color] }}
                  disabled={!ids.length}
                  onClick={() => toggleFolder(f.chatIds)}
                  title={state === 'full' ? t('Remover todos desta pasta') : t('Adicionar todos desta pasta')}
                >
                  <span className="folder-pick__check">{state === 'full' ? <Check size={11} strokeWidth={3} /> : state === 'some' ? '–' : null}</span>
                  {f.emoji && <span>{f.emoji}</span>}
                  <span className="truncate">{f.name}</span>
                  <span className="folder-pick__count">{state === 'some' ? `${got}/${ids.length}` : ids.length}</span>
                </button>
              )
            })}
          </div>
        )}
        <div className="target-popover__list">
          {filtered.length === 0 && <div className="target-popover__empty">{t('Nenhum chat encontrado.')}</div>}
          {filtered.map((c) => {
            const on = value.includes(c.id)
            return (
              <button key={c.id} type="button" className={clsx('target-option', on && 'is-on')} onClick={() => toggle(c.id)}>
                <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={34} />
                <span className="grow target-option__text">
                  <span className="truncate target-option__title">
                    {c.title}
                    {c.favorite && <Star size={11} className="target-option__star" fill="currentColor" />}
                    {c.owner && <Crown size={11} className="target-option__owner" aria-label={t('Sua conta é dona')} />}
                  </span>
                  <span className="target-option__sub">
                    {t(KIND_LABEL[c.kind])}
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
          <span className="target-popover__count">
            <span className="subtle">{tn(value.length, '{n} selecionado', '{n} selecionados')}</span>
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
              {allVisibleSelected ? t('Limpar') : t('Selecionar todos')}
            </button>
          </span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setOpen(false)}>
            {t('Concluir')}
          </button>
        </div>
      </Popover>
    </div>
  )
}
