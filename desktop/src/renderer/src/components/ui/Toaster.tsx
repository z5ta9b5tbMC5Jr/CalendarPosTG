/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useToasts, type ToastLevel } from '@/store/toasts'
import { t } from '@shared/i18n'

const ICONS: Record<ToastLevel, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div className="toaster" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((item) => {
          const Icon = ICONS[item.level]
          return (
            <motion.div
              key={item.id}
              layout
              className={`toast toast--${item.level}`}
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            >
              <Icon size={18} className="toast__icon" />
              <div className="grow">
                <div className="toast__title">{item.title}</div>
                {item.description && <div className="toast__desc">{item.description}</div>}
              </div>
              <button className="toast__close" onClick={() => dismiss(item.id)} aria-label={t('Fechar')}>
                <X size={14} />
              </button>
              <motion.span
                className="toast__progress"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: item.duration / 1000, ease: 'linear' }}
              />
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
