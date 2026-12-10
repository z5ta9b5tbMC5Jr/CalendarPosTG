/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { BellOff, CheckCheck, ChevronLeft, Eye, Moon, MoreVertical, Pin, Search, Sun } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Chat, MediaItem, PostOptions } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { useThumb } from '@/components/posts/MediaThumb'
import { compactNumber, fmt } from '@/lib/format'
import { parse, plainText } from '@/lib/markup'
import { getLang, t, tn } from '@shared/i18n'
import { RichText } from './RichText'

function AlbumImage({ item }: { item: MediaItem }) {
  const url = useThumb(item.id, item.thumb)
  return url ? <img src={url} alt="" draggable={false} /> : <span className="skeleton" />
}

function Album({ media }: { media: MediaItem[] }) {
  const n = media.length
  const single = n === 1 ? media[0] : null
  return (
    <div
      className={clsx('tg-album', `tg-album--${Math.min(n, 5)}`)}
      style={single ? { aspectRatio: `${Math.max(0.6, Math.min(1.9, single.width / single.height))}` } : undefined}
    >
      {media.map((m) => (
        <div key={m.id} className="tg-album__cell">
          <AlbumImage item={m} />
        </div>
      ))}
    </div>
  )
}

function firstUrl(text: string): string | null {
  const m = /https?:\/\/[^\s<>()]+/.exec(text)
  return m ? m[0] : null
}

export function TelegramPreview({
  source,
  media,
  chat,
  extraTargets = 0,
  sendAt,
  options
}: {
  source: string
  media: MediaItem[]
  chat: Chat | null
  extraTargets?: number
  sendAt: Date | null
  options: PostOptions
}) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme !== 'light')
  const nodes = useMemo(() => parse(source), [source])
  const isEmpty = !source.trim() && media.length === 0
  const isChannel = !chat || chat.kind === 'channel'
  const time = fmt(sendAt ?? new Date(), 'HH:mm')
  const dateChip = sendAt ? fmt(sendAt, getLang() === 'en' ? 'MMMM d' : "d 'de' MMMM") : t('Hoje')
  const linkPreview = !options.disablePreview && media.length === 0 ? firstUrl(plainText(nodes)) : null

  const subtitle = !chat
    ? t('selecione um destino')
    : chat.kind === 'self'
      ? t('suas notas')
      : chat.members
        ? chat.kind === 'channel'
          ? tn(chat.members, '{count} inscrito', '{count} inscritos', { count: compactNumber(chat.members) })
          : tn(chat.members, '{count} membro', '{count} membros', { count: compactNumber(chat.members) })
        : chat.kind === 'channel'
          ? t('canal')
          : t('grupo')

  return (
    <div className="tg-device" data-tg-theme={dark ? 'dark' : 'light'}>
      <div className="tg-header">
        <ChevronLeft size={20} className="tg-header__back" />
        {chat ? (
          <ChatAvatar id={chat.id} title={chat.title} kind={chat.kind} size={36} />
        ) : (
          <span className="avatar tg-header__placeholder" style={{ width: 36, height: 36 }} />
        )}
        <div className="grow tg-header__text">
          <div className="tg-header__title truncate">
            {chat?.title ?? t('Seu canal')}
            {extraTargets > 0 && <span className="tg-header__more">+{extraTargets}</span>}
          </div>
          <div className="tg-header__sub">{subtitle}</div>
        </div>
        <Search size={18} className="tg-header__icon" />
        <button className="tg-header__theme" onClick={() => setDark((d) => !d)} title={t('Alternar tema da prévia')}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <MoreVertical size={18} className="tg-header__icon" />
      </div>

      {options.pin && !isEmpty && (
        <div className="tg-pinned">
          <Pin size={14} />
          <div className="grow truncate">
            <b>{t('Mensagem fixada')}</b>
            <span className="truncate">{plainText(nodes).slice(0, 60) || t('Foto')}</span>
          </div>
        </div>
      )}

      <div className="tg-chat">
        <div className="tg-date-chip">{dateChip}</div>
        <AnimatePresence mode="popLayout">
          {isEmpty ? (
            <motion.div key="empty" className="tg-empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {t('A prévia aparece aqui enquanto você escreve ✍️')}
            </motion.div>
          ) : (
            <motion.div
              key="bubble"
              layout
              className={clsx('tg-bubble', !isChannel && 'tg-bubble--out', media.length > 0 && 'has-media', !source.trim() && 'media-only')}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            >
              {isChannel && chat && <div className="tg-bubble__author">{chat.title}</div>}
              {media.length > 0 && <Album media={media} />}
              {source.trim() && (
                <div className="tg-bubble__text">
                  <RichText nodes={nodes} />
                </div>
              )}
              {linkPreview && (
                <div className="tg-webpage">
                  <div className="tg-webpage__site">{(() => {
                    try {
                      return new URL(linkPreview).hostname
                    } catch {
                      return 'link'
                    }
                  })()}</div>
                  <div className="tg-webpage__desc">{t('Prévia do link será gerada pelo Telegram')}</div>
                </div>
              )}
              <div className="tg-bubble__meta">
                {options.silent && <BellOff size={11} />}
                {isChannel && (
                  <>
                    <Eye size={12} /> 1
                  </>
                )}
                <span>{time}</span>
                {!isChannel && <CheckCheck size={14} className="tg-bubble__check" />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="tg-footer">{isChannel ? (options.silent ? t('🔕 Publicação silenciosa') : t('🔔 Publicar')) : t('Mensagem')}</div>
    </div>
  )
}
