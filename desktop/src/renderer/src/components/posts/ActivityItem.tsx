/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import type { ActivityEntry } from '@shared/types'
import { getLang } from '@shared/i18n'
import { fmt, relative } from '@/lib/format'

const ICON = { info: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle }

export function ActivityItem({ item, onOpen }: { item: ActivityEntry; onOpen?: (postId: number) => void }) {
  const Icon = ICON[item.level] ?? Info
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className={clsx('activity-item', `activity-item--${item.level}`, item.postId && onOpen && 'is-clickable')}
      onClick={() => item.postId && onOpen?.(item.postId)}
    >
      <span className="activity-item__icon">
        <Icon size={15} />
      </span>
      <div className="grow">
        <div className="activity-item__msg">{item.message}</div>
        <div className="activity-item__time" title={fmt(item.ts, getLang() === 'en' ? "MM/dd/yyyy 'at' h:mm:ss a" : "dd/MM/yyyy 'às' HH:mm:ss")}>
          {relative(item.ts)}
        </div>
      </div>
    </motion.div>
  )
}
