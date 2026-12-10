/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { BellOff, CalendarClock, ImageIcon, LinkIcon, Pin, Timer } from 'lucide-react'
import type { Chat, PostOptions } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { fmt, friendlyDateTime } from '@/lib/format'
import { getLang, t, tn } from '@shared/i18n'
import { snippet } from '@/lib/markup'

export function ScheduleSummary({
  source,
  chats,
  mediaCount,
  sendAt,
  sendNow,
  deleteAt,
  options,
  plan,
  topics
}: {
  source: string
  chats: Chat[]
  mediaCount: number
  sendAt: Date
  sendNow: boolean
  deleteAt: Date | null
  options: PostOptions
  /** Horário por destino: um envio (e exclusão) para cada canal/grupo */
  plan?: { chat: Chat; sendAt: Date; deleteAt: Date | null }[]
  /** Tópico de cada grupo com tópicos */
  topics?: Record<number, string>
}) {
  const label = (c: Chat): string => (topics?.[c.id] ? `${c.title} › ${topics[c.id]}` : c.title)
  const dayTime = getLang() === 'en' ? 'MM/dd HH:mm' : 'dd/MM HH:mm'
  const ordered = plan ? [...plan].sort((a, b) => a.sendAt.getTime() - b.sendAt.getTime()) : null
  return (
    <div className="summary">
      <div className="summary__quote">{snippet(source, 260) || <span className="subtle">{t('Somente imagem')}</span>}</div>
      {!plan && (
        <div className="summary__targets">
          {chats.map((c) => (
            <span key={c.id} className="target-chip target-chip--static">
              <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={20} />
              <span className="truncate">{label(c)}</span>
            </span>
          ))}
        </div>
      )}
      {ordered ? (
        <ol className="summary__plan">
          {ordered.map((p) => (
            <li key={p.chat.id}>
              <span className="summary__plan-time">{fmt(p.sendAt, dayTime)}</span>
              <ChatAvatar id={p.chat.id} title={p.chat.title} kind={p.chat.kind} size={20} />
              <span className="truncate grow">{label(p.chat)}</span>
              {p.deleteAt && (
                <span className="summary__plan-del" title={t('Exclusão automática')}>
                  <Timer size={12} /> {fmt(p.deleteAt, dayTime)}
                </span>
              )}
            </li>
          ))}
        </ol>
      ) : (
      <div className="summary__timeline">
        <div className="summary__event">
          <span className="summary__event-icon is-send">
            <CalendarClock size={15} />
          </span>
          <div>
            <div className="summary__event-title">{t('Publicação')}</div>
            <div className="muted">{sendNow ? t('Imediatamente após confirmar') : friendlyDateTime(sendAt)}</div>
          </div>
        </div>
        {deleteAt && (
          <div className="summary__event">
            <span className="summary__event-icon is-delete">
              <Timer size={15} />
            </span>
            <div>
              <div className="summary__event-title">{t('Exclusão automática')}</div>
              <div className="muted">{friendlyDateTime(deleteAt)}</div>
            </div>
          </div>
        )}
      </div>
      )}
      <div className="summary__flags">
        {mediaCount > 0 && (
          <span>
            <ImageIcon size={13} /> {tn(mediaCount, '{n} imagem', '{n} imagens')}
          </span>
        )}
        {options.silent && (
          <span>
            <BellOff size={13} /> {t('Silencioso')}
          </span>
        )}
        {options.pin && (
          <span>
            <Pin size={13} /> {t('Fixar')}
          </span>
        )}
        {options.disablePreview && (
          <span>
            <LinkIcon size={13} /> {t('Sem prévia de link')}
          </span>
        )}
      </div>
    </div>
  )
}
