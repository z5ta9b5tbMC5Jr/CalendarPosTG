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
  startOfDay,
  startOfMonth,
  startOfWeek
} from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Post } from '@shared/types'
import { PostCard } from '@/components/posts/PostCard'
import { STATUS_META } from '@/components/posts/status'
import { Button, IconButton } from '@/components/ui/Button'
import { Card, EmptyState, PageHeader } from '@/components/ui/Misc'
import { getLang, t } from '@shared/i18n'
import { dateLocale } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { useApp } from '@/store/app'
import { sortBySendAt, usePosts } from '@/store/posts'

interface DayEvent {
  post: Post
  kind: 'send' | 'delete'
  at: Date
}

export function CalendarPage() {
  const byId = usePosts((s) => s.byId)
  const navigate = useApp((s) => s.navigate)
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState<Date>(() => startOfDay(new Date()))
  const [dir, setDir] = useState(0)

  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) }), [month])

  /** Cabeçalho dos dias da semana no idioma atual, na mesma ordem da grade */
  const weekdays = useMemo(
    () =>
      days.slice(0, 7).map((d) => {
        const w = format(d, 'EEE', { locale: dateLocale() })
        return w.charAt(0).toUpperCase() + w.slice(1)
      }),
    [days]
  )

  const eventsByDay = useMemo(() => {
    const map = new Map<string, DayEvent[]>()
    const add = (d: Date, e: DayEvent): void => {
      const k = format(d, 'yyyy-MM-dd')
      map.set(k, [...(map.get(k) ?? []), e])
    }
    for (const p of Object.values(byId)) {
      if (p.status === 'cancelled') continue
      const s = new Date(p.sendAt)
      add(s, { post: p, kind: 'send', at: s })
      if (p.deleteAt && p.status !== 'deleted') {
        const d = new Date(p.deleteAt)
        add(d, { post: p, kind: 'delete', at: d })
      }
    }
    for (const [k, v] of map) map.set(k, v.sort((a, b) => a.at.getTime() - b.at.getTime()))
    return map
  }, [byId])

  const selectedEvents = eventsByDay.get(format(selected, 'yyyy-MM-dd')) ?? []
  const selectedPosts = sortBySendAt([...new Map(selectedEvents.map((e) => [e.post.id, e.post])).values()])

  const shift = (delta: number): void => {
    setDir(delta)
    setMonth((m) => addMonths(m, delta))
  }

  return (
    <div className="page calendar-page">
      <PageHeader
        icon={<CalendarDays size={22} />}
        title={t('Calendário')}
        subtitle={t('Visualize publicações e exclusões programadas ao longo do mês.')}
        actions={
          <div className="row">
            <Button
              size="sm"
              onClick={() => {
                setDir(0)
                setMonth(startOfMonth(new Date()))
                setSelected(startOfDay(new Date()))
              }}
            >
              {t('Hoje')}
            </Button>
            <IconButton label={t('Mês anterior')} variant="soft" onClick={() => shift(-1)}>
              <ChevronLeft size={18} />
            </IconButton>
            <span className="calendar-page__month">{format(month, 'MMMM yyyy', { locale: dateLocale() })}</span>
            <IconButton label={t('Próximo mês')} variant="soft" onClick={() => shift(1)}>
              <ChevronRight size={18} />
            </IconButton>
          </div>
        }
      />

      <div className="calendar-layout">
        <Card className="calendar">
          <div className="calendar__weekdays">
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={month.toISOString()}
              className="calendar__grid"
              initial={{ opacity: 0, x: dir * 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -30 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              style={{ gridTemplateRows: `repeat(${days.length / 7}, 1fr)` }}
            >
              {days.map((d) => {
                const evs = eventsByDay.get(format(d, 'yyyy-MM-dd')) ?? []
                const isSel = isSameDay(d, selected)
                return (
                  <button
                    key={d.toISOString()}
                    className={clsx(
                      'calendar__day',
                      !isSameMonth(d, month) && 'is-outside',
                      isToday(d) && 'is-today',
                      isSel && 'is-selected',
                      isBefore(d, startOfDay(new Date())) && 'is-past'
                    )}
                    onClick={() => setSelected(startOfDay(d))}
                    onDoubleClick={() => !isBefore(d, startOfDay(new Date())) && navigate('composer', { composer: { date: d.toISOString() } })}
                  >
                    <span className="calendar__num">{d.getDate()}</span>
                    <span className="calendar__events">
                      {evs.slice(0, 3).map((e) => (
                        <span
                          key={`${e.kind}-${e.post.id}`}
                          className={clsx('cal-event', e.kind === 'delete' && 'cal-event--delete')}
                          style={{ ['--ev-color' as string]: e.kind === 'delete' ? 'var(--danger)' : STATUS_META[e.post.status].color }}
                        >
                          {e.kind === 'delete' && <Trash2 size={10} />}
                          <b>{format(e.at, 'HH:mm')}</b>
                          <span className="truncate">{snippet(e.post.source, 40) || t('Imagem')}</span>
                        </span>
                      ))}
                      {evs.length > 3 && <span className="cal-more">{t('+{n} mais', { n: evs.length - 3 })}</span>}
                    </span>
                  </button>
                )
              })}
            </motion.div>
          </AnimatePresence>
        </Card>

        <Card className="day-panel">
          <div className="day-panel__head">
            <div>
              <div className="day-panel__weekday">{format(selected, 'EEEE', { locale: dateLocale() })}</div>
              <div className="day-panel__date">{format(selected, getLang() === 'en' ? 'MMMM d' : "d 'de' MMMM", { locale: dateLocale() })}</div>
            </div>
            {!isBefore(selected, startOfDay(new Date())) && (
              <Button size="sm" variant="primary" icon={<Plus size={15} />} onClick={() => navigate('composer', { composer: { date: selected.toISOString() } })}>
                {t('Agendar')}
              </Button>
            )}
          </div>
          {selectedEvents.some((e) => e.kind === 'delete') && (
            <div className="day-panel__deletes">
              {selectedEvents
                .filter((e) => e.kind === 'delete')
                .map((e) => (
                  <div key={e.post.id} className="row">
                    <Trash2 size={13} /> <b>{format(e.at, 'HH:mm')}</b> {t('apaga o post #{id}', { id: e.post.id })}
                  </div>
                ))}
            </div>
          )}
          <div className="day-panel__list">
            {selectedPosts.length === 0 ? (
              <EmptyState icon={<CalendarDays size={24} />} title={t('Dia livre')} description={t('Dê um duplo clique em um dia para agendar rapidamente.')} />
            ) : (
              selectedPosts.map((p) => <PostCard key={p.id} post={p} compact />)
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
