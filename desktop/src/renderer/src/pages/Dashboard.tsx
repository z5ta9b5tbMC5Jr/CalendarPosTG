/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { addDays, format, isSameDay, startOfDay } from 'date-fns'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Hourglass, PenSquare, Rocket, Timer } from 'lucide-react'
import { useEffect, useMemo, type ReactNode } from 'react'
import { ActivityItem } from '@/components/posts/ActivityItem'
import { PostCard } from '@/components/posts/PostCard'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState } from '@/components/ui/Misc'
import { useNow } from '@/hooks/useNow'
import { getLang, intlLocale, t, tn } from '@shared/i18n'
import { countdown, dateLocale, greeting } from '@/lib/format'
import { useActivity } from '@/store/activity'
import { useApp } from '@/store/app'
import { sortBySendAt, usePosts } from '@/store/posts'

function Counter({ value }: { value: number }) {
  const mv = useMotionValue(0)
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString(intlLocale()))
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.8, ease: [0.2, 0.8, 0.2, 1] })
    return () => c.stop()
  }, [mv, value])
  return <motion.span>{rounded}</motion.span>
}

function StatCard({ icon, label, value, tone, delay, onClick }: { icon: ReactNode; label: string; value: number; tone: string; delay: number; onClick?: () => void }) {
  return (
    <motion.button
      className={`stat-card stat-card--${tone}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 300, damping: 28 }}
      whileHover={{ y: -2 }}
      onClick={onClick}
    >
      <span className="stat-card__icon">{icon}</span>
      <span className="stat-card__value">
        <Counter value={value} />
      </span>
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__glow" />
    </motion.button>
  )
}

export function Dashboard() {
  const user = useApp((s) => s.telegram?.user)
  const navigate = useApp((s) => s.navigate)
  const byId = usePosts((s) => s.byId)
  const stats = usePosts((s) => s.stats)
  const activity = useActivity((s) => s.items)
  const loadActivity = useActivity((s) => s.load)
  const loadedActivity = useActivity((s) => s.loaded)
  const now = useNow(1000)

  useEffect(() => {
    if (!loadedActivity) void loadActivity()
  }, [loadedActivity, loadActivity])

  const posts = useMemo(() => Object.values(byId), [byId])
  const upcoming = useMemo(() => sortBySendAt(posts.filter((p) => p.status === 'scheduled' || p.status === 'sending')).slice(0, 5), [posts])
  const c = stats?.counts ?? {}
  const problems = (c.failed ?? 0) + (c.partial ?? 0) + (c.missed ?? 0)
  const next = upcoming[0]

  const week = useMemo(() => {
    const start = startOfDay(new Date())
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(start, i)
      const send = posts.filter((p) => p.status === 'scheduled' && isSameDay(new Date(p.sendAt), day)).length
      const del = posts.filter((p) => p.deleteAt && ['scheduled', 'sent', 'partial'].includes(p.status) && isSameDay(new Date(p.deleteAt), day)).length
      return { day, send, del }
    })
  }, [posts])
  const maxWeek = Math.max(1, ...week.map((w) => w.send + w.del))

  return (
    <div className="page dashboard">
      <motion.section className="hero" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="hero__text">
          <span className="hero__eyebrow">{format(now, getLang() === 'en' ? 'EEEE, MMMM d' : "EEEE, d 'de' MMMM", { locale: dateLocale() })}</span>
          <h1>
            {greeting()}, <span className="gradient-text">{user?.firstName || t('criador')}</span> 👋
          </h1>
          <p className="muted">
            {next ? (
              t('Próxima publicação em {countdown} para {target}.')
                .split(/(\{countdown\}|\{target\})/)
                .map((part, i) =>
                  part === '{countdown}' ? (
                    <b key={i} className="hero__countdown">
                      {countdown(next.sendAt, now)}
                    </b>
                  ) : part === '{target}' ? (
                    <b key={i}>{next.targets.length === 1 ? next.targets[0].chatTitle : tn(next.targets.length, '{n} destino', '{n} destinos')}</b>
                  ) : (
                    part
                  )
                )
            ) : (
              t('Nenhuma publicação na fila. Que tal agendar a próxima?')
            )}
          </p>
        </div>
        <div className="hero__actions">
          <Button variant="primary" size="lg" icon={<PenSquare size={17} />} onClick={() => navigate('composer')}>
            {t('Novo post')}
          </Button>
          <Button size="lg" icon={<CalendarClock size={17} />} onClick={() => navigate('calendar')}>
            {t('Calendário')}
          </Button>
        </div>
        <div className="hero__art" aria-hidden>
          <Rocket size={120} strokeWidth={1} />
        </div>
      </motion.section>

      <div className="stats">
        <StatCard icon={<Hourglass size={19} />} label={t('Agendados')} value={c.scheduled ?? 0} tone="accent" delay={0.05} onClick={() => navigate('queue')} />
        <StatCard icon={<CheckCircle2 size={19} />} label={t('Publicados')} value={(c.sent ?? 0) + (c.deleted ?? 0)} tone="success" delay={0.1} onClick={() => navigate('queue')} />
        <StatCard icon={<Timer size={19} />} label={t('Exclusões pendentes')} value={stats?.pendingDeletes ?? 0} tone="info" delay={0.15} onClick={() => navigate('queue')} />
        <StatCard icon={<AlertTriangle size={19} />} label={t('Precisam de atenção')} value={problems} tone="warning" delay={0.2} onClick={() => navigate('activity')} />
      </div>

      <div className="dashboard__grid">
        <Card className="panel">
          <div className="panel__head">
            <h3>{t('Próximas publicações')}</h3>
            <button className="link-btn" onClick={() => navigate('queue')}>
              {t('Ver todas')} <ArrowRight size={14} />
            </button>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              icon={<CalendarClock size={26} />}
              title={t('Fila vazia')}
              description={t('Seus posts agendados aparecem aqui com contagem regressiva.')}
              action={
                <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
                  {t('Agendar primeiro post')}
                </Button>
              }
            />
          ) : (
            <div className="post-list">
              {upcoming.map((p) => (
                <PostCard key={p.id} post={p} compact />
              ))}
            </div>
          )}
        </Card>

        <div className="col" style={{ gap: 16 }}>
          <Card className="panel">
            <div className="panel__head">
              <h3>{t('Próximos 7 dias')}</h3>
              <span className="legend">
                <i className="legend__send" /> {t('publicar')} <i className="legend__del" /> {t('apagar')}
              </span>
            </div>
            <div className="week-chart">
              {week.map((w, i) => (
                <button
                  key={w.day.toISOString()}
                  className="week-chart__col"
                  onClick={() => navigate('calendar')}
                  title={`${tn(w.send, '{n} publicação', '{n} publicações')}, ${tn(w.del, '{n} exclusão', '{n} exclusões')}`}
                >
                  <span className="week-chart__count">{w.send + w.del || ''}</span>
                  <span className="week-chart__bar">
                    <motion.span
                      className="week-chart__del"
                      initial={{ height: 0 }}
                      animate={{ height: `${(w.del / maxWeek) * 100}%` }}
                      transition={{ delay: 0.2 + i * 0.04, type: 'spring', stiffness: 160, damping: 22 }}
                    />
                    <motion.span
                      className="week-chart__send"
                      initial={{ height: 0 }}
                      animate={{ height: `${(w.send / maxWeek) * 100}%` }}
                      transition={{ delay: 0.15 + i * 0.04, type: 'spring', stiffness: 160, damping: 22 }}
                    />
                  </span>
                  <span className="week-chart__day">{i === 0 ? t('Hoje') : format(w.day, 'EEEEEE', { locale: dateLocale() })}</span>
                </button>
              ))}
            </div>
          </Card>

          <Card className="panel">
            <div className="panel__head">
              <h3>{t('Atividade recente')}</h3>
              <button className="link-btn" onClick={() => navigate('activity')}>
                {t('Histórico')} <ArrowRight size={14} />
              </button>
            </div>
            {activity.length === 0 ? (
              <p className="subtle" style={{ padding: '8px 2px' }}>
                {t('Nenhuma atividade ainda.')}
              </p>
            ) : (
              <div className="activity-list">
                {activity.slice(0, 6).map((a) => (
                  <ActivityItem key={a.id} item={a} onOpen={(id) => navigate('queue', { focusPostId: id })} />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
