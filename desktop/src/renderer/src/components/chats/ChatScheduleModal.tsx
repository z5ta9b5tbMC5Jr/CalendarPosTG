/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Postagens agendadas para um destino específico. Desenvolvido por: Bypass-dev */
import { motion } from 'motion/react'
import { CalendarClock, Hash, ImageIcon, PenSquare, Send, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import type { Chat, Post, PostTarget } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { compactNumber, countdown, friendlyDateTime } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { useApp } from '@/store/app'
import { usePosts } from '@/store/posts'
import { t, tn } from '@shared/i18n'

interface Row {
  post: Post
  target: PostTarget
  others: number
}

/** Posts ainda por enviar a este destino, do mais próximo ao mais distante */
export function scheduledFor(byId: Record<number, Post>, chatId: number): Row[] {
  const rows: Row[] = []
  for (const post of Object.values(byId)) {
    if (post.status !== 'scheduled') continue
    const target = post.targets.find((t) => t.chatId === chatId && t.status === 'pending')
    if (!target) continue
    rows.push({ post, target, others: post.targets.filter((t) => t.chatId !== chatId).length })
  }
  const at = (r: Row): string => r.target.sendAt ?? r.post.sendAt ?? ''
  return rows.sort((a, b) => at(a).localeCompare(at(b)))
}

export function ChatScheduleModal({ chat, onClose, onPostHere }: { chat: Chat | null; onClose: () => void; onPostHere: (c: Chat) => void }) {
  const byId = usePosts((s) => s.byId)
  const navigate = useApp((s) => s.navigate)
  const rows = useMemo(() => (chat ? scheduledFor(byId, chat.id) : []), [byId, chat])

  return (
    <Modal open={!!chat} onClose={onClose} width={620} className="confirm chat-schedule">
      {chat && (
        <>
          <div className="confirm__head">
            <ChatAvatar id={chat.id} title={chat.title} kind={chat.kind} size={46} />
            <div className="grow" style={{ minWidth: 0 }}>
              <h2 className="truncate">{chat.title}</h2>
              <p className="muted">
                {rows.length
                  ? tn(rows.length, '{n} postagem agendada para este destino', '{n} postagens agendadas para este destino')
                  : t('Nada agendado para este destino')}
                {chat.members != null && ` · ${t('{count} membros', { count: compactNumber(chat.members) })}`}
              </p>
            </div>
          </div>

          <div className="confirm__body chat-schedule__list">
            {rows.length === 0 ? (
              <div className="chat-schedule__empty">
                <CalendarClock size={26} />
                <p>{t('Nenhuma postagem na fila deste destino.')}</p>
              </div>
            ) : (
              rows.map(({ post, target, others }, i) => {
                const at = target.sendAt ?? post.sendAt
                const text = snippet(post.source, 160)
                return (
                  <motion.div
                    key={post.id}
                    className="chat-schedule__row"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.25) }}
                  >
                    <div className="chat-schedule__when">
                      <b>{at ? friendlyDateTime(at) : '—'}</b>
                      {at && <span>{t('em {time}', { time: countdown(at) })}</span>}
                    </div>
                    <div className="grow chat-schedule__body">
                      <p className={text ? undefined : 'muted'}>{text || t('Post só com imagem')}</p>
                      <div className="chat-schedule__meta">
                        <span>#{post.id}</span>
                        {post.media.length > 0 && (
                          <span>
                            <ImageIcon size={11} /> {post.media.length}
                          </span>
                        )}
                        {target.topicTitle && (
                          <span>
                            <Hash size={11} /> {target.topicTitle}
                          </span>
                        )}
                        {target.deleteAt && (
                          <span>
                            <Trash2 size={11} /> {t('apaga {date}', { date: friendlyDateTime(target.deleteAt) })}
                          </span>
                        )}
                        {others > 0 && (
                          <span>
                            <Send size={11} /> {tn(others, '+{n} destino', '+{n} destinos')}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<PenSquare size={14} />}
                      onClick={() => {
                        onClose()
                        navigate('composer', { composer: { editId: post.id } })
                      }}
                    >
                      {t('Editar')}
                    </Button>
                  </motion.div>
                )
              })
            )}
          </div>

          <div className="confirm__foot">
            <span className="grow" />
            <Button variant="ghost" onClick={onClose}>
              {t('Fechar')}
            </Button>
            <Button icon={<PenSquare size={15} />} onClick={() => onPostHere(chat)}>
              {t('Novo post aqui')}
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}
