/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion } from 'motion/react'
import type { HTMLAttributes, ReactNode } from 'react'

export function Card({ className, children, hover, ...rest }: HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div className={clsx('card', hover && 'card--hover', className)} {...rest}>
      {children}
    </div>
  )
}

export function Badge({
  tone = 'neutral',
  children,
  dot,
  pulse,
  icon
}: {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'
  children: ReactNode
  dot?: boolean
  pulse?: boolean
  icon?: ReactNode
}) {
  return (
    <span className={clsx('badge', `badge--${tone}`)}>
      {dot && <span className={clsx('badge__dot', pulse && 'is-pulsing')} />}
      {icon}
      {children}
    </span>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <motion.div className="empty" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <div className="empty__icon">{icon}</div>
      <h3>{title}</h3>
      {description && <p className="muted">{description}</p>}
      {action && <div className="empty__action">{action}</div>}
    </motion.div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
  icon
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  icon?: ReactNode
}) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        <h1>
          {icon && <span className="page-header__icon">{icon}</span>}
          {title}
        </h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  )
}

export function Section({ title, description, children, actions }: { title: ReactNode; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="section">
      <div className="section__head">
        <div>
          <h3 className="section__title">{title}</h3>
          {description && <p className="section__desc">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}
