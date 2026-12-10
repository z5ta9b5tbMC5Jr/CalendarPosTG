/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ConfirmLevel } from '@shared/types'
import { t, tk } from '@shared/i18n'
import { useApp } from '@/store/app'
import { useConfirm } from '@/store/confirm'
import { Button } from './Button'
import { Checkbox } from './Controls'
import { HoldButton } from './HoldButton'
import { Modal } from './Modal'

type Step = 'review' | 'verify' | 'hold'

function stepsFor(level: ConfirmLevel, hasChecks: boolean): Step[] {
  if (level === 'single') return ['review']
  if (level === 'double') return hasChecks ? ['review', 'verify'] : ['review', 'hold']
  return hasChecks ? ['review', 'verify', 'hold'] : ['review', 'hold']
}

const STEP_LABEL: Record<Step, string> = { review: tk('Revisar'), verify: tk('Verificar'), hold: tk('Confirmar') }

/**
 * Confirmação em múltiplas etapas, conforme o nível escolhido nas configurações:
 *  - simples: revisão + botão
 *  - dupla:   revisão → checklist (ou segurar)
 *  - tripla:  revisão → checklist → segurar para confirmar
 */
export function ConfirmHost() {
  const request = useConfirm((s) => s.request)
  const close = useConfirm((s) => s.close)
  const configured = useApp((s) => s.settings?.confirmLevel ?? 'triple')

  const level = request?.level ?? configured
  const checks = request?.checks ?? []
  const steps = useMemo(() => stepsFor(level, checks.length > 0), [level, checks.length])
  const [index, setIndex] = useState(0)
  const [checked, setChecked] = useState<boolean[]>([])
  const [dir, setDir] = useState(1)

  useEffect(() => {
    setIndex(0)
    setChecked(checks.map(() => false))
  }, [request])

  const step = steps[index]
  const isLast = index === steps.length - 1
  const allChecked = checked.length > 0 && checked.every(Boolean)

  const go = (delta: number): void => {
    setDir(delta)
    setIndex((i) => Math.max(0, Math.min(steps.length - 1, i + delta)))
  }

  return (
    <Modal open={!!request} onClose={() => close(false)} width={560} className="confirm">
      {request && (
        <>
          <div className="confirm__head">
            <div className={clsx('confirm__icon', request.danger && 'is-danger')}>
              {request.icon ?? (request.danger ? <AlertTriangle size={22} /> : <ShieldCheck size={22} />)}
            </div>
            <div className="grow">
              <h2>{request.title}</h2>
              {request.description && <p className="muted">{request.description}</p>}
            </div>
          </div>

          {steps.length > 1 && (
            <div className="stepper">
              {steps.map((s, i) => (
                <div key={s} className={clsx('stepper__item', i === index && 'is-current', i < index && 'is-done')}>
                  <span className="stepper__dot">{i + 1}</span>
                  <span className="stepper__label">{t(STEP_LABEL[s])}</span>
                  {i < steps.length - 1 && <span className="stepper__bar" />}
                </div>
              ))}
            </div>
          )}

          <div className="confirm__body">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.div
                key={step}
                custom={dir}
                initial={{ opacity: 0, x: dir * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -24 }}
                transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {step === 'review' && (request.summary ?? <p className="muted">{t('Deseja continuar?')}</p>)}
                {step === 'verify' && (
                  <div className="confirm__checks">
                    <p className="muted">{t('Marque cada item para confirmar que você revisou:')}</p>
                    {checks.map((c, i) => (
                      <Checkbox
                        key={c}
                        checked={!!checked[i]}
                        onChange={(v) => setChecked((arr) => arr.map((x, j) => (j === i ? v : x)))}
                      >
                        {c}
                      </Checkbox>
                    ))}
                  </div>
                )}
                {step === 'hold' && (
                  <div className="confirm__hold">
                    <p className="muted">{t('Última etapa: pressione e segure o botão abaixo para confirmar.')}</p>
                    <HoldButton danger={request.danger} onConfirm={() => setTimeout(() => close(true), 350)}>
                      {t('Segure para {action}', { action: request.confirmLabel?.toLowerCase() ?? t('confirmar') })}
                    </HoldButton>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="confirm__foot">
            {index > 0 ? (
              <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => go(-1)}>
                {t('Voltar')}
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => close(false)}>
                {t('Cancelar')}
              </Button>
            )}
            <div className="grow" />
            {!isLast && (
              <Button
                variant="primary"
                iconRight={<ArrowRight size={16} />}
                disabled={step === 'verify' && !allChecked}
                onClick={() => go(1)}
              >
                {t('Continuar')}
              </Button>
            )}
            {isLast && step !== 'hold' && (
              <Button
                variant={request.danger ? 'danger' : 'primary'}
                disabled={step === 'verify' && !allChecked}
                onClick={() => close(true)}
                autoFocus
              >
                {request.confirmLabel ?? t('Confirmar')}
              </Button>
            )}
          </div>
        </>
      )}
    </Modal>
  )
}
