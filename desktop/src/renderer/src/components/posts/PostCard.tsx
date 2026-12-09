/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion } from 'motion/react'
import { CalendarClock, ImageIcon, MoreHorizontal, Pin, Timer, Trash2, VolumeX } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Post } from '@shared/types'
import { AvatarStack } from '@/components/ui/Avatar'
import { IconButton } from '@/components/ui/Button'
import { Menu } from '@/components/ui/Popover'
import { usePostActions } from '@/hooks/usePostActions'
import { useNow } from '@/hooks/useNow'
import { countdown, friendlyDateTime } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { useChats } from '@/store/chats'
import { STATUS_META, StatusBadge } from './status'
import { MediaThumb } from './MediaThumb'

export function PostCard({ post, compact, highlight }: { post: Post; compact?: boolean; highlight?: boolean }) {
  const actions = usePostActions()
  const chats = useChats((s) => s.list)
  const menuRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const now = useNow(post.status === 'scheduled' ? 1000 : 60_000)

  const targets = post.targets.map((t) => ({
    id: t.chatId,
    title: t.chatTitle,
    kind: chats.find((c) => c.id === t.chatId)?.kind
  }))
  const text = snippet(post.source, compact ? 90 : 180)
  const failed = post.targets.filter((t) => t.status === 'failed' || t.status === 'delete_failed')
  const editable = ['scheduled', 'failed', 'cancelled', 'missed'].includes(post.status)

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className={clsx('post-card', compact && 'post-card--compact', highlight && 'is-highlight')}
      style={{ ['--status-color' as string]: STATUS_META[post.status].color }}
      onDoubleClick={() => editable && actions.edit(post)}
    >
      <span className="post-card__stripe" />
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
          {post.options.silent && <VolumeX size={13} className="subtle" aria-label="Silencioso" />}
          {post.options.pin && <Pin size={13} className="subtle" aria-label="Fixar" />}
          {post.media.length > 0 && compact && (
            <span className="row subtle" style={{ gap: 3, fontSize: 12 }}>
              <ImageIcon size={13} /> {post.media.length}
            </span>
          )}
          <div className="grow" />
          <IconButton ref={menuRef} label="Ações" size="sm" onClick={() => setMenuOpen((o) => !o)} active={menuOpen}>
            <MoreHorizontal size={16} />
          </IconButton>
          <Menu anchor={menuRef} open={menuOpen} onClose={() => setMenuOpen(false)} items={actions.menuFor(post)} />
        </div>

        <p className={clsx('post-card__text', !text && 'subtle')}>{text || 'Somente imagem'}</p>
        {post.note && <p className="post-card__note">📝 {post.note}</p>}

        <div className="post-card__meta">
          <AvatarStack items={targets} size={22} />
          <span className="post-card__targets truncate">
            {targets.length === 1 ? targets[0].title : `${targets.length} destinos`}
          </span>
          <div className="grow" />
          <span className="post-card__time" title="Publicação">
            <CalendarClock size={13} />
            {friendlyDateTime(post.sendAt)}
            {post.status === 'scheduled' && <b className="post-card__countdown">em {countdown(post.sendAt, now)}</b>}
          </span>
          {post.deleteAt && post.status !== 'deleted' && (
            <span className="post-card__time post-card__time--delete" title="Exclusão automática">
              <Timer size={13} />
              {friendlyDateTime(post.deleteAt)}
            </span>
          )}
          {post.status === 'deleted' && (
            <span className="post-card__time" title="Apagado">
              <Trash2 size={13} />
              removido
            </span>
          )}
        </div>
        {failed.length > 0 && (
          <div className="post-card__errors">
            {failed.slice(0, 3).map((t) => (
              <div key={t.id}>
                <b>{t.chatTitle}:</b> {t.error}
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.article>
  )
}
