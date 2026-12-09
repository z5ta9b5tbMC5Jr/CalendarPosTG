/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion } from 'motion/react'
import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: ReactNode
  description?: ReactNode
  disabled?: boolean
}) {
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={clsx('switch', checked && 'is-on')}
      onClick={() => onChange(!checked)}
    >
      <motion.span className="switch__thumb" layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} />
    </button>
  )
  if (!label) return control
  return (
    <label className={clsx('switch-row', disabled && 'is-disabled')}>
      <span className="switch-row__text">
        <span className="switch-row__label">{label}</span>
        {description && <span className="switch-row__desc">{description}</span>}
      </span>
      {control}
    </label>
  )
}

export function Checkbox({
  checked,
  onChange,
  children
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
}) {
  return (
    // A linha inteira é UM botão: clicar no quadrado, no texto ou em qualquer parte alterna uma vez só.
    // (Antes era um <label> com dois cliques: o do texto e o que o label repassa ao botão, que se anulavam.)
    <button type="button" role="checkbox" aria-checked={checked} className={clsx('checkbox', checked && 'is-checked')} onClick={() => onChange(!checked)}>
      <span className="checkbox__box" aria-hidden>
        <motion.span
          initial={false}
          animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 700, damping: 30 }}
        >
          <Check size={13} strokeWidth={3} />
        </motion.span>
      </span>
      <span className="checkbox__label">{children}</span>
    </button>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  count?: number
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  layoutId,
  size = 'md'
}: {
  value: T
  onChange: (v: T) => void
  options: SegmentOption<T>[]
  layoutId: string
  size?: 'sm' | 'md'
}) {
  return (
    <div className={clsx('segmented', `segmented--${size}`)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          className={clsx('segmented__item', value === o.value && 'is-active')}
          onClick={() => onChange(o.value)}
        >
          {value === o.value && (
            <motion.span layoutId={layoutId} className="segmented__pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
          )}
          <span className="segmented__content">
            {o.icon}
            {o.label}
            {o.count !== undefined && o.count > 0 && <span className="segmented__count">{o.count}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
