/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { AUTHOR } from '@shared/meta'
import clsx from 'clsx'
import { motion } from 'motion/react'
import {
  Activity,
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  PenSquare,
  Radio,
  Settings,
  type LucideIcon
} from 'lucide-react'
import { useMemo } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { useApp, type Page } from '@/store/app'
import { confirm } from '@/store/confirm'
import { usePosts } from '@/store/posts'
import { Logo } from './Logo'

interface NavItem {
  page: Page
  label: string
  icon: LucideIcon
  badge?: number
}

/** Navegação com proteção contra perda de alterações no compositor. */
export function useGuardedNavigate() {
  const navigate = useApp((s) => s.navigate)
  return async (...args: Parameters<typeof navigate>): Promise<void> => {
    const { page, composerDirty, params } = useApp.getState()
    if (page === 'composer' && composerDirty && args[0] !== 'composer') {
      const editing = !!params.composer?.editId
      const ok = await confirm({
        title: editing ? 'Sair sem salvar?' : 'Sair do compositor?',
        description: editing
          ? 'As alterações feitas neste post serão perdidas.'
          : 'Seu rascunho (texto, destinos e opções) fica salvo e será restaurado ao voltar.',
        confirmLabel: 'Sair',
        level: 'single',
        danger: editing
      })
      if (!ok) return
    }
    navigate(...args)
  }
}

export function Sidebar() {
  const page = useApp((s) => s.page)
  const user = useApp((s) => s.telegram?.user)
  const tgState = useApp((s) => s.telegram?.state)
  const byId = usePosts((s) => s.byId)
  const go = useGuardedNavigate()

  const counts = useMemo(() => {
    let scheduled = 0
    let problems = 0
    for (const p of Object.values(byId)) {
      if (p.status === 'scheduled' || p.status === 'sending') scheduled++
      if (p.status === 'failed' || p.status === 'partial' || p.status === 'missed') problems++
    }
    return { scheduled, problems }
  }, [byId])

  const items: NavItem[] = [
    { page: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { page: 'queue', label: 'Postagens', icon: ListChecks, badge: counts.scheduled },
    { page: 'calendar', label: 'Calendário', icon: CalendarDays },
    { page: 'channels', label: 'Canais e grupos', icon: Radio },
    { page: 'activity', label: 'Atividade', icon: Activity, badge: counts.problems || undefined }
  ]

  const online = tgState === 'ready'

  return (
    <aside className="sidebar">
      <div className="sidebar__brand drag">
        <Logo />
      </div>

      <div className="sidebar__cta">
        <motion.button
          className="new-post-btn"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => void go('composer')}
        >
          <PenSquare size={17} />
          Novo post
          <kbd>Ctrl N</kbd>
        </motion.button>
      </div>

      <nav className="sidebar__nav">
        {items.map((it) => {
          const active = page === it.page
          const Icon = it.icon
          return (
            <button key={it.page} className={clsx('nav-item', active && 'is-active')} onClick={() => void go(it.page)}>
              {active && <motion.span layoutId="nav-active" className="nav-item__bg" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <Icon size={18} className="nav-item__icon" />
              <span className="nav-item__label">{it.label}</span>
              {!!it.badge && (
                <span className={clsx('nav-item__badge', it.page === 'activity' && 'is-warn')}>{it.badge}</span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="grow" />

      <button className={clsx('nav-item', page === 'settings' && 'is-active')} onClick={() => void go('settings')}>
        {page === 'settings' && <motion.span layoutId="nav-active" className="nav-item__bg" />}
        <Settings size={18} className="nav-item__icon" />
        <span className="nav-item__label">Configurações</span>
      </button>

      {user && (
        <div className="sidebar__user">
          <span className="sidebar__avatar">
            <Avatar src={user.avatar} title={`${user.firstName} ${user.lastName}`} seed={user.id} size={34} />
            <span className={clsx('status-dot', online ? 'is-online' : 'is-offline')} />
          </span>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="sidebar__user-name truncate">
              {user.firstName} {user.lastName}
            </div>
            <div className="sidebar__user-sub truncate">
              {online ? (user.username ? `@${user.username}` : 'Conectado') : tgState === 'connecting' ? 'Conectando…' : 'Offline'}
            </div>
          </div>
        </div>
      )}
      <p className="credit-line sidebar__credit">
        Desenvolvido por: <b>{AUTHOR}</b>
      </p>
    </aside>
  )
}
