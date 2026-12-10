/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  setHours,
  setMinutes,
  startOfDay,
  startOfMonth,
  startOfWeek
} from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Popover } from '@/components/ui/Popover'
import { dateLocale } from '@/lib/format'
import { getLang, t } from '@shared/i18n'

const WEEKDAYS_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WEEKDAYS_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const QUICK_TIMES = ['08:00', '09:00', '12:00', '15:00', '18:00', '20:00', '21:00', '22:00']

function TimeSpinner({ value, max, onChange, label }: { value: number; max: number; onChange: (v: number) => void; label: string }) {
  const clamp = (v: number): number => ((v % (max + 1)) + (max + 1)) % (max + 1)
  return (
    <div className="time-spinner">
      <button type="button" onClick={() => onChange(clamp(value + 1))} aria-label={t('Aumentar {unit}', { unit: label })}>
        <ChevronLeft size={14} style={{ transform: 'rotate(90deg)' }} />
      </button>
      <input
        value={String(value).padStart(2, '0')}
        inputMode="numeric"
        aria-label={label}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, '').slice(-2), 10)
          if (!Number.isNaN(n) && n <= max) onChange(n)
        }}
        onWheel={(e) => onChange(clamp(value + (e.deltaY < 0 ? 1 : -1)))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            onChange(clamp(value + 1))
          } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            onChange(clamp(value - 1))
          }
        }}
      />
      <button type="button" onClick={() => onChange(clamp(value - 1))} aria-label={t('Diminuir {unit}', { unit: label })}>
        <ChevronRight size={14} style={{ transform: 'rotate(90deg)' }} />
      </button>
    </div>
  )
}

export function DateTimePicker({
  value,
  onChange,
  min,
  placeholder,
  invalid,
  compact
}: {
  value: Date | null
  onChange: (d: Date) => void
  min?: Date
  placeholder?: string
  invalid?: boolean
  /** Versão curta ("qua, 09/12"), para listas */
  compact?: boolean
}) {
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => startOfMonth(value ?? new Date()))
  const [dir, setDir] = useState(0)
  const [draft, setDraft] = useState<Date>(() => value ?? setMinutes(setHours(new Date(), new Date().getHours() + 1), 0))

  const openPicker = (): void => {
    const base = value ?? setMinutes(setHours(new Date(), new Date().getHours() + 1), 0)
    setDraft(base)
    setMonth(startOfMonth(base))
    setOpen(true)
  }

  const en = getLang() === 'en'
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) })
  const minDay = min ? startOfDay(min) : null
  const tooEarly = min ? isBefore(draft, min) : false

  const shift = (delta: number): void => {
    setDir(delta)
    setMonth((m) => addMonths(m, delta))
  }

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={clsx('dt-trigger', compact && 'dt-trigger--compact', open && 'is-open', invalid && 'is-invalid', !value && 'is-empty')}
        onClick={() => (open ? setOpen(false) : openPicker())}
      >
        <CalendarDays size={16} />
        <span className="grow">
          {value
            ? format(value, compact ? (en ? 'EEE, MM/dd' : 'EEE, dd/MM') : en ? 'EEE, MMM d, yyyy' : "EEE, d 'de' MMM yyyy", { locale: dateLocale() })
            : (placeholder ?? t('Escolher data e hora'))}
        </span>
        {value && (
          <span className="dt-trigger__time">
            <Clock size={13} />
            {format(value, 'HH:mm')}
          </span>
        )}
      </button>

      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="dt-popover">
        <div className="dt">
          <div className="dt__cal">
            <div className="dt__head">
              <button type="button" className="icon-btn icon-btn--sm icon-btn--ghost" onClick={() => shift(-1)} aria-label={t('Mês anterior')}>
                <ChevronLeft size={16} />
              </button>
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <motion.span
                  key={month.toISOString()}
                  className="dt__month"
                  initial={{ opacity: 0, y: dir * 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: dir * -8 }}
                >
                  {format(month, 'MMMM yyyy', { locale: dateLocale() })}
                </motion.span>
              </AnimatePresence>
              <button type="button" className="icon-btn icon-btn--sm icon-btn--ghost" onClick={() => shift(1)} aria-label={t('Próximo mês')}>
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="dt__grid">
              {(en ? WEEKDAYS_EN : WEEKDAYS_PT).map((w, i) => (
                <span key={i} className="dt__wd">
                  {w}
                </span>
              ))}
              {days.map((d) => {
                const disabled = minDay ? isBefore(d, minDay) : false
                const selected = isSameDay(d, draft)
                return (
                  <button
                    key={d.toISOString()}
                    type="button"
                    disabled={disabled}
                    className={clsx(
                      'dt__day',
                      !isSameMonth(d, month) && 'is-outside',
                      isToday(d) && 'is-today',
                      selected && 'is-selected'
                    )}
                    onClick={() => setDraft((cur) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), cur.getHours(), cur.getMinutes()))}
                  >
                    {selected && <motion.span layoutId="dt-sel" className="dt__day-bg" transition={{ type: 'spring', stiffness: 600, damping: 40 }} />}
                    <span>{d.getDate()}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="dt__time">
            <div className="dt__time-label">
              <Clock size={14} /> {t('Horário')}
            </div>
            <div className="dt__spinners">
              <TimeSpinner label={t('hora')} value={draft.getHours()} max={23} onChange={(h) => setDraft((d) => setHours(d, h))} />
              <span className="dt__colon">:</span>
              <TimeSpinner label={t('minuto')} value={draft.getMinutes()} max={59} onChange={(m) => setDraft((d) => setMinutes(d, m))} />
            </div>
            <div className="dt__quick">
              {QUICK_TIMES.map((qt) => {
                const [h, m] = qt.split(':').map(Number)
                const active = draft.getHours() === h && draft.getMinutes() === m
                return (
                  <button key={qt} type="button" className={clsx('chip', active && 'is-active')} onClick={() => setDraft((d) => setMinutes(setHours(d, h), m))}>
                    {qt}
                  </button>
                )
              })}
            </div>
            <div className="grow" />
            {tooEarly && <p className="dt__warn">{t('Escolha um horário futuro.')}</p>}
            <Button
              variant="primary"
              block
              disabled={tooEarly}
              onClick={() => {
                onChange(new Date(draft.getFullYear(), draft.getMonth(), draft.getDate(), draft.getHours(), draft.getMinutes(), 0, 0))
                setOpen(false)
              }}
            >
              {t('Definir {when}', { when: format(draft, en ? "MM/dd 'at' HH:mm" : "dd/MM 'às' HH:mm") })}
            </Button>
          </div>
        </div>
      </Popover>
    </>
  )
}
