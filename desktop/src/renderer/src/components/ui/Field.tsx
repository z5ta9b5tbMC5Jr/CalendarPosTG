/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { t } from '@shared/i18n'

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  hint?: ReactNode
  error?: string | null
  icon?: ReactNode
  suffix?: ReactNode
  inputSize?: 'md' | 'lg'
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hint, error, icon, suffix, className, type, inputSize = 'md', id, ...rest },
  ref
) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'
  return (
    <div className={clsx('field', error && 'has-error', className)}>
      {label && (
        <label className="field__label" htmlFor={fieldId}>
          {label}
        </label>
      )}
      <div className={clsx('field__control', `field__control--${inputSize}`)}>
        {icon && <span className="field__icon">{icon}</span>}
        <input
          ref={ref}
          id={fieldId}
          type={isPassword && reveal ? 'text' : type}
          aria-invalid={!!error}
          spellCheck={false}
          autoComplete="off"
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            className="field__suffix-btn"
            onClick={() => setReveal((r) => !r)}
            aria-label={reveal ? t('Ocultar') : t('Mostrar')}
            tabIndex={-1}
          >
            {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
        {suffix}
      </div>
      {error ? <p className="field__error">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  )
})
