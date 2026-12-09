/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

type Placement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end' | 'bottom' | 'top'

/**
 * Popover posicionado em portal, com fechamento por clique fora / Esc e
 * reposicionamento automático quando não cabe na tela.
 */
export function Popover({
  anchor,
  open,
  onClose,
  children,
  placement = 'bottom-start',
  offset = 8,
  className,
  matchWidth
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  children: ReactNode
  placement?: Placement
  offset?: number
  className?: string
  matchWidth?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; width?: number; origin: string } | null>(null)

  useLayoutEffect(() => {
    if (!open) return
    const update = (): void => {
      const a = anchor.current?.getBoundingClientRect()
      const el = ref.current
      if (!a) return
      const w = el?.offsetWidth ?? 0
      const h = el?.offsetHeight ?? 0
      let [side, align] = placement.split('-') as [string, string | undefined]
      if (side === 'bottom' && a.bottom + offset + h > window.innerHeight - 8 && a.top - offset - h > 8) side = 'top'
      if (side === 'top' && a.top - offset - h < 8) side = 'bottom'
      let left = align === 'end' ? a.right - w : align === 'start' ? a.left : a.left + a.width / 2 - w / 2
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
      const top = side === 'bottom' ? a.bottom + offset : a.top - offset - h
      setPos({
        top,
        left,
        width: matchWidth ? a.width : undefined,
        origin: `${side === 'bottom' ? 'top' : 'bottom'} ${align === 'end' ? 'right' : align === 'start' ? 'left' : 'center'}`
      })
    }
    update()
    const raf = requestAnimationFrame(update)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, anchor, placement, offset, matchWidth])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      const t = e.target as Node
      if (ref.current?.contains(t) || anchor.current?.contains(t)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, onClose, anchor])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          className={clsx('popover', className)}
          style={{
            top: pos?.top ?? -9999,
            left: pos?.left ?? -9999,
            width: pos?.width,
            transformOrigin: pos?.origin
          }}
          initial={{ opacity: 0, scale: 0.96, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -2, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 520, damping: 34 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
  hint?: string
}

export function Menu({
  anchor,
  open,
  onClose,
  items,
  placement = 'bottom-end'
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  items: (MenuItem | 'separator')[]
  placement?: Placement
}) {
  return (
    <Popover anchor={anchor} open={open} onClose={onClose} placement={placement} className="menu">
      {items.map((it, i) =>
        it === 'separator' ? (
          <div key={`sep-${i}`} className="menu__sep" />
        ) : (
          <button
            key={it.label}
            className={clsx('menu__item', it.danger && 'is-danger')}
            disabled={it.disabled}
            onClick={() => {
              onClose()
              it.onSelect()
            }}
          >
            <span className="menu__icon">{it.icon}</span>
            <span className="grow">{it.label}</span>
            {it.hint && <span className="menu__hint">{it.hint}</span>}
          </button>
        )
      )}
    </Popover>
  )
}
