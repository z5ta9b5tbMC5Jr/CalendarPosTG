/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion, useAnimationControls } from 'motion/react'
import { Fingerprint } from 'lucide-react'
import { t } from '@shared/i18n'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Botão "segure para confirmar": evita cliques acidentais em ações críticas.
 * Funciona com mouse, toque e teclado (Espaço/Enter pressionados).
 */
export function HoldButton({
  onConfirm,
  duration = 1400,
  children,
  danger,
  disabled
}: {
  onConfirm: () => void
  duration?: number
  children: ReactNode
  danger?: boolean
  disabled?: boolean
}) {
  const controls = useAnimationControls()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [holding, setHolding] = useState(false)
  const [done, setDone] = useState(false)

  const start = useCallback(() => {
    if (disabled || done) return
    setHolding(true)
    void controls.start({ scaleX: 1, transition: { duration: duration / 1000, ease: 'linear' } })
    timer.current = setTimeout(() => {
      setDone(true)
      setHolding(false)
      onConfirm()
    }, duration)
  }, [controls, disabled, done, duration, onConfirm])

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (!done) {
      setHolding(false)
      void controls.start({ scaleX: 0, transition: { duration: 0.25, ease: 'easeOut' } })
    }
  }, [controls, done])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return (
    <button
      type="button"
      className={clsx('hold-btn', danger && 'hold-btn--danger', holding && 'is-holding', done && 'is-done')}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          start()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') cancel()
      }}
    >
      <motion.span className="hold-btn__fill" initial={{ scaleX: 0 }} animate={controls} />
      <span className="hold-btn__content">
        <Fingerprint size={18} />
        {done ? t('Confirmado!') : holding ? t('Continue segurando…') : children}
      </span>
    </button>
  )
}
