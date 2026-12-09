/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Horário por destino: cada canal/grupo com o próprio envio e a própria exclusão.
 * Atalhos: escalonar (um destino a cada N minutos) e igualar (todos no horário base).
 *
 * Desenvolvido por: Bypass-dev
 */
import clsx from 'clsx'
import { addMinutes, isBefore } from 'date-fns'
import { motion } from 'motion/react'
import { AlignVerticalSpaceAround, CalendarClock, Equal, Trash2 } from 'lucide-react'
import type { Chat, ChatKind, TargetDeleteMode } from '@shared/types'
import { ChatAvatar } from '@/components/ui/Avatar'
import { useNow } from '@/hooks/useNow'
import { countdown, fmt, friendlyDateTime } from '@/lib/format'
import { DateTimePicker } from './DateTimePicker'

export interface TargetTiming {
  sendAt: Date | null
  deleteMode: TargetDeleteMode
  deleteAt: Date | null
}

const KIND: Record<ChatKind, string> = { channel: 'Canal', megagroup: 'Supergrupo', group: 'Grupo', self: 'Salvas' }
const STAGGER = [
  { min: 5, label: '5 min' },
  { min: 15, label: '15 min' },
  { min: 30, label: '30 min' },
  { min: 60, label: '1 h' },
  { min: 120, label: '2 h' }
]

export function TargetSchedule({
  chats,
  timings,
  base,
  defaultDelete,
  errors,
  touched,
  onChange,
  onReplace
}: {
  chats: Chat[]
  timings: Record<number, TargetTiming>
  /** Horário base (usado para escalonar e igualar) */
  base: Date | null
  /** Exclusão "padrão" para um envio (regra geral do bloco "Apagar automaticamente") */
  defaultDelete: (send: Date) => Date | null
  errors: Record<number, string>
  touched: boolean
  onChange: (chatId: number, patch: Partial<TargetTiming>) => void
  onReplace: (next: Record<number, TargetTiming>) => void
}) {
  const now = useNow(30_000)
  const sends = chats.map((c) => timings[c.id]?.sendAt).filter((d): d is Date => !!d)
  const first = sends.length ? new Date(Math.min(...sends.map((d) => d.getTime()))) : null
  const last = sends.length ? new Date(Math.max(...sends.map((d) => d.getTime()))) : null
  const start = base ?? first

  const stagger = (minutes: number): void => {
    if (!start) return
    const next = { ...timings }
    chats.forEach((c, i) => {
      next[c.id] = { ...(timings[c.id] ?? { deleteMode: 'default', deleteAt: null }), sendAt: addMinutes(start, i * minutes) }
    })
    onReplace(next)
  }

  const equalize = (): void => {
    if (!start) return
    const next = { ...timings }
    chats.forEach((c) => {
      next[c.id] = { ...(timings[c.id] ?? { deleteMode: 'default', deleteAt: null }), sendAt: start }
    })
    onReplace(next)
  }

  return (
    <motion.div
      className="tsched"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="tsched__inner">
        <div className="tsched__head">
          <div className="tsched__title">
            <CalendarClock size={15} /> Horário de cada destino
            {first && last && (
              <span className="tsched__range">
                {first.getTime() === last.getTime() ? `todos ${friendlyDateTime(first).toLowerCase()}` : `de ${fmt(first, "dd/MM HH:mm")} até ${fmt(last, "dd/MM HH:mm")}`}
              </span>
            )}
          </div>
          <div className="tsched__tools">
            <span className="subtle">
              <AlignVerticalSpaceAround size={13} /> Escalonar a cada
            </span>
            {STAGGER.map((s) => (
              <button key={s.min} type="button" className="chip" onClick={() => stagger(s.min)} disabled={!start} title={`Um destino a cada ${s.label}, a partir do horário base`}>
                {s.label}
              </button>
            ))}
            <button type="button" className="chip" onClick={equalize} disabled={!start} title="Todos no horário base">
              <Equal size={12} /> Igualar
            </button>
          </div>
        </div>

        <ol className="tsched__list">
          {chats.map((c, i) => {
            const t = timings[c.id] ?? { sendAt: null, deleteMode: 'default' as const, deleteAt: null }
            const del = !t.sendAt ? null : t.deleteMode === 'none' ? null : t.deleteMode === 'at' ? t.deleteAt : defaultDelete(t.sendAt)
            const err = errors[c.id]
            return (
              <motion.li
                key={c.id}
                layout="position"
                className={clsx('tsched__row', touched && err && 'is-invalid')}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.03 }}
              >
                <span className="tsched__index">{i + 1}</span>
                <div className="tsched__chat">
                  <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={30} />
                  <div className="tsched__chat-text">
                    <span className="truncate">{c.title}</span>
                    <small>
                      {KIND[c.kind]}
                      {t.sendAt && !isBefore(t.sendAt, now) && <> · em {countdown(t.sendAt, now)}</>}
                    </small>
                  </div>
                </div>
                <div className="tsched__send">
                  <DateTimePicker compact value={t.sendAt} onChange={(d) => onChange(c.id, { sendAt: d })} min={new Date()} invalid={touched && !!err} />
                </div>
                <div className="tsched__delete">
                  <span className="tsched__delete-label">
                    <Trash2 size={13} /> Exclusão
                  </span>
                  <select
                    className="select select--sm"
                    value={t.deleteMode}
                    onChange={(e) => onChange(c.id, { deleteMode: e.target.value as TargetDeleteMode })}
                    aria-label={`Exclusão em ${c.title}`}
                  >
                    <option value="default">Padrão</option>
                    <option value="none">Não apagar</option>
                    <option value="at">Data própria</option>
                  </select>
                  {t.deleteMode === 'at' ? (
                    <DateTimePicker
                      compact
                      value={t.deleteAt}
                      onChange={(d) => onChange(c.id, { deleteAt: d })}
                      min={t.sendAt ?? new Date()}
                      placeholder="Quando apagar"
                      invalid={touched && !!err}
                    />
                  ) : (
                    <span className="tsched__delete-info">{del ? `apaga ${fmt(del, "dd/MM 'às' HH:mm")}` : 'não será apagado'}</span>
                  )}
                </div>
                {touched && err && <p className="field__error tsched__error">{err}</p>}
              </motion.li>
            )
          })}
        </ol>
      </div>
    </motion.div>
  )
}
