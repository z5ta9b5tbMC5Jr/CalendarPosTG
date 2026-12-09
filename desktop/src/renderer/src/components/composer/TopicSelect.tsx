/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AlertCircle, Check, ChevronDown, Hash, Lock, MessagesSquare, Pin, RefreshCw, Search } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { Chat, ForumTopic } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Popover } from '@/components/ui/Popover'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage } from '@/lib/rpc'
import { useChats } from '@/store/chats'

export interface TopicPick {
  id: number
  title: string
}

export const GENERAL_TOPIC_ID = 1

/** Cor do ícone do tópico (o Telegram manda como inteiro RGB) */
export function topicColor(t: Pick<ForumTopic, 'id' | 'iconColor'>): string {
  if (t.id === GENERAL_TOPIC_ID || !t.iconColor) return 'var(--text-3)'
  return `#${t.iconColor.toString(16).padStart(6, '0')}`
}

/** Escolhe um tópico de um grupo-fórum (carregado na hora do Telegram) */
export function TopicSelect({
  chatId,
  value,
  onChange,
  invalid,
  compact,
  placeholder = 'Escolher tópico',
  clearLabel
}: {
  chatId: number
  value: TopicPick | null
  onChange: (t: TopicPick | null) => void
  invalid?: boolean
  compact?: boolean
  placeholder?: string
  /** Mostra uma opção para ficar sem tópico (ex.: tópico padrão) */
  clearLabel?: string
}) {
  const topics = useChats((s) => s.topics[chatId])
  const loadTopics = useChats((s) => s.loadTopics)
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = (force = false): void => {
    setLoading(true)
    setError(null)
    loadTopics(chatId, force)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (topics ?? []).filter((t) => !term || t.title.toLowerCase().includes(term))
  }, [topics, q])

  const current = topics?.find((t) => t.id === value?.id)
  const pick = (t: TopicPick | null): void => {
    onChange(t)
    setOpen(false)
  }

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={clsx('topic-trigger', compact && 'topic-trigger--compact', open && 'is-open', invalid && 'is-invalid', !value && 'is-empty')}
        onClick={() => {
          if (!open && !topics) load()
          setOpen((o) => !o)
        }}
      >
        <Hash size={14} style={{ color: current ? topicColor(current) : undefined }} />
        <span className="grow truncate">{value?.title ?? placeholder}</span>
        <ChevronDown size={14} className="topic-trigger__chev" />
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="topic-popover">
        <div className="target-popover__search">
          <Search size={15} />
          <input autoFocus placeholder="Buscar tópico…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="icon-btn icon-btn--sm icon-btn--ghost" title="Recarregar tópicos" onClick={() => load(true)}>
            {loading ? <Spinner size={14} /> : <RefreshCw size={14} />}
          </button>
        </div>
        <div className="topic-popover__list">
          {loading && !topics && (
            <div className="target-popover__empty">
              <Spinner size={16} /> Carregando tópicos…
            </div>
          )}
          {error && (
            <div className="topic-popover__error">
              <AlertCircle size={15} /> {error}
              <button type="button" className="link-btn" onClick={() => load(true)}>
                Tentar de novo
              </button>
            </div>
          )}
          {clearLabel && (
            <button type="button" className={clsx('topic-option', !value && 'is-on')} onClick={() => pick(null)}>
              <span className="topic-option__icon">–</span>
              <span className="grow truncate muted">{clearLabel}</span>
              <span className="target-option__check">{!value && <Check size={12} strokeWidth={3} />}</span>
            </button>
          )}
          {topics && !list.length && !error && <div className="target-popover__empty">Nenhum tópico encontrado.</div>}
          {list.map((t) => {
            const on = value?.id === t.id
            return (
              <button key={t.id} type="button" className={clsx('topic-option', on && 'is-on')} onClick={() => pick({ id: t.id, title: t.title })}>
                <span className="topic-option__icon" style={{ color: topicColor(t) }}>
                  <Hash size={14} />
                </span>
                <span className="grow truncate">{t.title}</span>
                {t.pinned && <Pin size={12} className="subtle" />}
                {t.closed && (
                  <span className="topic-option__closed" title="Tópico fechado: só admins podem postar">
                    <Lock size={11} /> fechado
                  </span>
                )}
                <span className="target-option__check">{on && <Check size={12} strokeWidth={3} />}</span>
              </button>
            )
          })}
        </div>
      </Popover>
    </>
  )
}

/** No compositor: um seletor de tópico para cada grupo com tópicos escolhido */
export function TopicRows({
  chats,
  value,
  onChange,
  touched
}: {
  chats: Chat[]
  value: Record<number, TopicPick>
  onChange: (chatId: number, t: TopicPick | null) => void
  touched: boolean
}) {
  if (!chats.length) return null
  return (
    <div className="topic-rows">
      <div className="topic-rows__head">
        <MessagesSquare size={14} />
        <span>
          {chats.length === 1 ? 'Este grupo usa tópicos.' : `${chats.length} grupos usam tópicos.`} Escolha em qual tópico o post vai entrar.
        </span>
      </div>
      {chats.map((c) => {
        const missing = !value[c.id]
        return (
          <div key={c.id} className={clsx('topic-row', touched && missing && 'is-invalid')}>
            <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={26} />
            <span className="topic-row__title truncate">{c.title}</span>
            <div className="topic-row__select">
              <TopicSelect chatId={c.id} value={value[c.id] ?? null} onChange={(t) => onChange(c.id, t)} invalid={touched && missing} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
