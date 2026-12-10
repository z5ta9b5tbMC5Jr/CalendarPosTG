/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Minus } from 'lucide-react'
import type { MouseEvent } from 'react'
import { t } from '@shared/i18n'

/** Caixinha de seleção em lote dos cards (aceita Shift+clique para marcar um intervalo) */
export function SelectCheck({
  checked,
  partial,
  onClick,
  label
}: {
  checked: boolean
  partial?: boolean
  onClick: (e: MouseEvent) => void
  label?: string
}) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={partial ? 'mixed' : checked}
      aria-label={label ?? t('Selecionar')}
      className={clsx('select-check', (checked || partial) && 'is-on')}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      onClick={(e) => {
        e.stopPropagation()
        onClick(e)
      }}
    >
      <AnimatePresence initial={false}>
        {(checked || partial) && (
          <motion.span key={partial ? 'p' : 'c'} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 28 }}>
            {partial ? <Minus size={12} strokeWidth={3.5} /> : <Check size={12} strokeWidth={3.5} />}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}
