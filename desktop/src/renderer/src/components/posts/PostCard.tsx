/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  ImageIcon,
  MoreHorizontal,
  Pin,
  Timer,
  Trash2,
  TriangleAlert,
  VolumeX,
  XCircle
} from 'lucide-react'
import { BarChart3 } from 'lucide-react'
import { hasStats, usePostStats } from '@/components/analytics/PostStatsHost'
import { type MouseEvent, useRef, useState } from 'react'
import { SelectCheck } from './SelectCheck'
import type { ChatKind, Post, PostTarget, TargetStatus } from '@shared/types'
import { getLang, t, tk, tn } from '@shared/i18n'
import { AvatarStack, ChatAvatar } from '@/components/ui/Avatar'
import { IconButton } from '@/components/ui/Button'
import { Menu } from '@/components/ui/Popover'
import { usePostActions } from '@/hooks/usePostActions'
import { useNow } from '@/hooks/useNow'
import { countdown, fmt, friendlyDateTime, relative } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { useChats } from '@/store/chats'
import { STATUS_META, StatusBadge } from './status'
import { MediaThumb } from './MediaThumb'

const TARGET_STATUS: Record<TargetStatus, { label: string; color: string; icon: typeof Clock }> = {
  pending: { label: tk('Aguardando'), color: 'var(--accent)', icon: Clock },
  sent: { label: tk('Publicado'), color: 'var(--success)', icon: CheckCircle2 },
  failed: { label: tk('Falhou'), color: 'var(--danger)', icon: XCircle },
  deleted: { label: tk('Apagado'), color: 'var(--text-3)', icon: Trash2 },
  delete_failed: { label: tk('Falha ao apagar'), color: 'var(--danger)', icon: TriangleAlert },
  cancelled: { label: tk('Cancelado'), color: 'var(--text-3)', icon: Ban },
  missed: { label: tk('Perdido'), color: 'var(--warning)', icon: TriangleAlert }
}

const KIND_LABEL: Record<ChatKind, string> = {
  channel: tk('Canal'),
  megagroup: tk('Supergrupo'),
  group: tk('Grupo'),
  self: tk('Mensagens salvas')
}

/** Linha de um destino na lista expandida: status, horário e link para a mensagem. */
function TargetRow({ target, kind, username }: { target: PostTarget; kind?: ChatKind; username?: string | null }) {
  const meta = TARGET_STATUS[target.status]
  const Icon = meta.icon
  const when = target.deletedAt ?? target.sentAt
  // Canais/grupos públicos: dá para abrir a mensagem publicada direto no Telegram
  const link = username && target.status === 'sent' && target.messageIds.length > 0 ? `https://t.me/${username}/${target.messageIds[0]}` : null
  return (
    <div className="target-row" style={{ ['--row-color' as string]: meta.color }}>
      <ChatAvatar id={target.chatId} title={target.chatTitle} kind={kind} size={30} />
      <div className="target-row__info">
        <span className="target-row__title truncate">
          {target.chatTitle}
          {target.topicTitle && <span className="target-row__topic"> › # {target.topicTitle}</span>}
        </span>
        <span className="target-row__sub truncate">
          {kind ? t(KIND_LABEL[kind]) : t('Chat')}
          {username && ` · @${username}`}
          {when && ` · ${relative(when)}`}
          {!when && target.status === 'pending' && target.sendAt && ` · ${friendlyDateTime(target.sendAt).toLowerCase()}`}
          {target.deleteAt && ['pending', 'sent', 'delete_failed'].includes(target.status) && ` · ${t('apaga {date}', { date: fmt(target.deleteAt, getLang() === 'en' ? 'MM/dd h:mm a' : 'dd/MM HH:mm') })}`}
        </span>
        {target.error && <span className="target-row__error">{target.error}</span>}
      </div>
      <span className="target-row__status">
        <Icon size={13} />
        {t(meta.label)}
      </span>
      {link && (
        <button type="button" className="target-row__link" title={t('Abrir mensagem no Telegram')} onClick={() => void window.calendarpos.app.openExternal(link)}>
          <ExternalLink size={14} />
        </button>
      )}
    </div>
  )
}

export function PostCard({
  post,
  compact,
  highlight,
  selecting,
  selected,
  onSelect
}: {
  post: Post
  compact?: boolean
  highlight?: boolean
  /** Modo de seleção em lote */
  selecting?: boolean
  selected?: boolean
  onSelect?: (e: MouseEvent) => void
}) {
  const actions = usePostActions()
  const chats = useChats((s) => s.list)
  const menuRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [showTargets, setShowTargets] = useState(false)
  const now = useNow(post.status === 'scheduled' ? 1000 : 60_000)

  const targets = post.targets.map((x) => {
    const chat = chats.find((c) => c.id === x.chatId)
    return { id: x.chatId, title: x.chatTitle, kind: chat?.kind, username: chat?.username ?? null }
  })
  const sentCount = post.targets.filter((x) => x.status === 'sent' || x.status === 'deleted').length
  const text = snippet(post.source, compact ? 90 : 180)
  const failed = post.targets.filter((x) => x.status === 'failed' || x.status === 'delete_failed')
  const editable = ['scheduled', 'failed', 'cancelled', 'missed'].includes(post.status)

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className={clsx('post-card', compact && 'post-card--compact', highlight && 'is-highlight', selecting && 'is-selecting', selected && 'is-selected')}
      style={{ ['--status-color' as string]: STATUS_META[post.status].color }}
      onDoubleClick={() => !selecting && editable && actions.edit(post)}
      onClick={(e) => selecting && !(e.target as HTMLElement).closest('button, a, input, select') && onSelect?.(e)}
    >
      <span className="post-card__stripe" />
      {selecting && <SelectCheck checked={!!selected} onClick={(e) => onSelect?.(e)} />}
      {post.media.length > 0 && !compact && (
        <div className="post-card__media">
          <MediaThumb id={post.media[0].id} />
          {post.media.length > 1 && <span className="post-card__media-count">+{post.media.length - 1}</span>}
        </div>
      )}
      <div className="post-card__body">
        <div className="post-card__top">
          <StatusBadge status={post.status} />
          <span className="post-card__id">#{post.id}</span>
          {post.options.silent && <VolumeX size={13} className="subtle" aria-label={t('Silencioso')} />}
          {post.options.pin && <Pin size={13} className="subtle" aria-label={t('Fixar')} />}
          {post.media.length > 0 && compact && (
            <span className="row subtle" style={{ gap: 3, fontSize: 12 }}>
              <ImageIcon size={13} /> {post.media.length}
            </span>
          )}
          <div className="grow" />
          {hasStats(post) && !selecting && (
            <button
              type="button"
              className="post-card__stats-btn"
              onClick={(e) => {
                e.stopPropagation()
                usePostStats.getState().open(post)
              }}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <BarChart3 size={13} /> {t('Estatísticas')}
            </button>
          )}
          <IconButton ref={menuRef} label={t('Ações')} size="sm" onClick={() => setMenuOpen((o) => !o)} active={menuOpen}>
            <MoreHorizontal size={16} />
          </IconButton>
          <Menu anchor={menuRef} open={menuOpen} onClose={() => setMenuOpen(false)} items={actions.menuFor(post)} />
        </div>

        <p className={clsx('post-card__text', !text && 'subtle')}>{text || t('Somente imagem')}</p>
        {post.note && <p className="post-card__note">📝 {post.note}</p>}

        <div className="post-card__meta">
          <button
            type="button"
            className={clsx('post-card__targets-btn', showTargets && 'is-open')}
            aria-expanded={showTargets}
            title={showTargets ? t('Ocultar destinos') : t('Ver canais e grupos de destino')}
            onClick={() => setShowTargets((v) => !v)}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <AvatarStack items={targets} size={22} />
            <span className="post-card__targets truncate">
              {targets.length === 1 ? targets[0].title : tn(targets.length, '{n} destino', '{n} destinos')}
            </span>
            <ChevronDown size={14} className="post-card__chevron" />
          </button>
          <div className="grow" />
          <span className="post-card__time" title={t('Publicação')}>
            <CalendarClock size={13} />
            {friendlyDateTime(post.sendAt)}
            {post.status === 'scheduled' && <b className="post-card__countdown">{t('em {time}', { time: countdown(post.sendAt, now) })}</b>}
          </span>
          {post.deleteAt && post.status !== 'deleted' && (
            <span className="post-card__time post-card__time--delete" title={t('Exclusão automática')}>
              <Timer size={13} />
              {friendlyDateTime(post.deleteAt)}
            </span>
          )}
          {post.status === 'deleted' && (
            <span className="post-card__time" title={t('Apagado')}>
              <Trash2 size={13} />
              {t('removido')}
            </span>
          )}
        </div>
        <AnimatePresence initial={false}>
          {showTargets && (
            <motion.div
              key="targets"
              className="post-card__expand"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <div className="post-card__targets-panel">
                <div className="post-card__targets-head">
                  <span>{t('Destinos')}</span>
                  <span className="subtle">
                    {t('{sent}/{total} publicado(s)', { sent: sentCount, total: post.targets.length })}
                  </span>
                </div>
                <ul className="target-list">
                  {post.targets.map((x, i) => (
                    <motion.li
                      key={x.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.04 * Math.min(i, 8), duration: 0.2 }}
                    >
                      <TargetRow target={x} kind={targets[i]?.kind} username={targets[i]?.username} />
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {failed.length > 0 && !showTargets && (
          <div className="post-card__errors">
            {failed.slice(0, 3).map((x) => (
              <div key={x.id}>
                <b>{x.chatTitle}:</b> {x.error}
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.article>
  )
}
