/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { motion } from 'motion/react'
import { AlertOctagon, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CREDITS } from '@shared/meta'
import type { BackendState } from '@shared/types'
import { LogoMark } from '@/components/layout/Logo'

export function Splash({ state }: { state: BackendState | null }) {
  const failed = state === 'failed'
  const [reason, setReason] = useState<string | null>(null)

  useEffect(() => {
    if (failed) void window.calendarpos.backend.error().then(setReason)
  }, [failed])
  return (
    <div className="splash drag">
      <motion.div
        className="splash__logo"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 18 }}
      >
        <LogoMark size={72} />
        {!failed && <span className="splash__ring" />}
      </motion.div>
      {failed ? (
        <div className="splash__error">
          <AlertOctagon size={20} />
          <div>
            <b>Não foi possível iniciar o serviço interno.</b>
            <p className="muted">
              {reason ?? 'Verifique se o Python e as dependências do backend estão instalados (veja o README) e reinicie o app.'}
            </p>
          </div>
        </div>
      ) : (
        <motion.p className="muted splash__text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          {state === 'restarting' ? (
            <>
              <RotateCw size={14} className="spin" /> Reiniciando serviço…
            </>
          ) : (
            'Preparando o agendador…'
          )}
        </motion.p>
      )}
      <p className="credit-line splash__credit">{CREDITS}</p>
    </div>
  )
}
