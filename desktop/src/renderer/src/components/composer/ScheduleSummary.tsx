/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { BellOff, CalendarClock, ImageIcon, LinkIcon, Pin, Timer } from 'lucide-react'
import type { Chat, PostOptions } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { friendlyDateTime } from '@/lib/format'
import { snippet } from '@/lib/markup'

export function ScheduleSummary({
  source,
  chats,
  mediaCount,
  sendAt,
  sendNow,
  deleteAt,
  options
}: {
  source: string
  chats: Chat[]
  mediaCount: number
  sendAt: Date
  sendNow: boolean
  deleteAt: Date | null
  options: PostOptions
}) {
  return (
    <div className="summary">
      <div className="summary__quote">{snippet(source, 260) || <span className="subtle">Somente imagem</span>}</div>
      <div className="summary__targets">
        {chats.map((c) => (
          <span key={c.id} className="target-chip target-chip--static">
            <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={20} />
            <span className="truncate">{c.title}</span>
          </span>
        ))}
      </div>
      <div className="summary__timeline">
        <div className="summary__event">
          <span className="summary__event-icon is-send">
            <CalendarClock size={15} />
          </span>
          <div>
            <div className="summary__event-title">Publicação</div>
            <div className="muted">{sendNow ? 'Imediatamente após confirmar' : friendlyDateTime(sendAt)}</div>
          </div>
        </div>
        {deleteAt && (
          <div className="summary__event">
            <span className="summary__event-icon is-delete">
              <Timer size={15} />
            </span>
            <div>
              <div className="summary__event-title">Exclusão automática</div>
              <div className="muted">{friendlyDateTime(deleteAt)}</div>
            </div>
          </div>
        )}
      </div>
      <div className="summary__flags">
        {mediaCount > 0 && (
          <span>
            <ImageIcon size={13} /> {mediaCount} imagem(ns)
          </span>
        )}
        {options.silent && (
          <span>
            <BellOff size={13} /> Silencioso
          </span>
        )}
        {options.pin && (
          <span>
            <Pin size={13} /> Fixar
          </span>
        )}
        {options.disablePreview && (
          <span>
            <LinkIcon size={13} /> Sem prévia de link
          </span>
        )}
      </div>
    </div>
  )
}
