/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Abertura do app (e da troca de conta): sequência cinematográfica.
 *
 *   0.0s  escuridão, aurora e estrelas surgem; um feixe de luz atravessa a tela
 *   0.3s  o contorno do ícone é desenhado e preenchido
 *   0.7s  o avião de papel chega voando em curva, com rastro, e pousa no ícone
 *   1.1s  onda de choque + brilho; o nome se revela letra a letra
 *   1.5s  status com reflexo e linha de progresso luminosa
 *
 * Com "reduzir movimento" no sistema, tudo aparece de forma simples.
 *
 * Desenvolvido por: Bypass-dev
 */

import { motion, useReducedMotion } from 'motion/react'
import { AlertOctagon, Download, ExternalLink, RefreshCw, RotateCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { CREDITS, RELEASES_URL } from '@shared/meta'
import { t } from '@shared/i18n'
import type { BackendState } from '@shared/types'
import { useUpdate } from '@/store/update'

const EASE = [0.16, 1, 0.3, 1] as const
const WORD = 'CalendarPos'

/** Duração mínima da abertura para a sequência não ser cortada no meio */
export const SPLASH_MIN_MS = 1900

function CinematicMark({ still }: { still: boolean }) {
  const at = (delay: number): { delay: number } => ({ delay: still ? 0 : delay })
  return (
    <div className="cine-mark">
      <motion.span
        className="cine-mark__glow"
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: [0, 0.9, 0.55], scale: [0.4, 1.25, 1] }}
        transition={{ duration: still ? 0 : 1.6, ...at(0.9), ease: EASE }}
      />
      {!still && (
        <>
          <motion.span
            className="cine-mark__shock"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 0.7, 0], scale: [0.5, 1.15, 2.4] }}
            transition={{ duration: 1.1, delay: 1.08, ease: 'easeOut' }}
          />
          <motion.span
            className="cine-mark__shock cine-mark__shock--late"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 0.4, 0], scale: [0.5, 1.3, 3.1] }}
            transition={{ duration: 1.5, delay: 1.2, ease: 'easeOut' }}
          />
          <motion.div className="cine-mark__orbit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 0.8 }}>
            <span />
            <span />
            <span />
          </motion.div>
        </>
      )}
      <svg className="cine-mark__svg" viewBox="-40 -40 144 144" aria-hidden>
        <defs>
          <linearGradient id="cine-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-2)" />
          </linearGradient>
          <linearGradient id="cine-stroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="1" stopColor="var(--accent-2)" />
          </linearGradient>
          <linearGradient id="cine-trail" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.85" />
          </linearGradient>
          <filter id="cine-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.2" />
          </filter>
        </defs>
        {/* Contorno desenhado e preenchimento */}
        <motion.rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="17"
          fill="url(#cine-fill)"
          initial={{ fillOpacity: 0 }}
          animate={{ fillOpacity: 1 }}
          transition={{ duration: still ? 0 : 0.7, ...at(0.62), ease: EASE }}
        />
        <motion.rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="17"
          fill="none"
          stroke="url(#cine-stroke)"
          strokeWidth="1.6"
          initial={{ pathLength: 0, opacity: 1 }}
          animate={{ pathLength: 1, opacity: [1, 1, 0] }}
          transition={{ pathLength: { duration: still ? 0 : 0.75, ...at(0.25), ease: 'easeInOut' }, opacity: { duration: still ? 0 : 1.6, ...at(0.25), times: [0, 0.7, 1] } }}
        />
        {/* Rastro do voo */}
        {!still && (
          <motion.path
            d="M-34 96 C -6 78, 4 52, 30 34"
            fill="none"
            stroke="url(#cine-trail)"
            strokeWidth="1.4"
            strokeLinecap="round"
            filter="url(#cine-soft)"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1], opacity: [0, 0.9, 0] }}
            transition={{ duration: 1, delay: 0.55, ease: 'easeOut', times: [0, 0.55, 1] }}
          />
        )}
        {/* Avião de papel chegando em curva */}
        <motion.g
          initial={still ? false : { x: -62, y: 58, rotate: -28, scale: 0.55, opacity: 0 }}
          animate={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
          transition={{
            duration: 0.85,
            delay: 0.55,
            ease: EASE,
            opacity: { duration: 0.25, delay: 0.55 }
          }}
          style={{ transformOrigin: '32px 32px', transformBox: 'view-box' }}
        >
          <path d="M13 31 50 17 27 36.5Z" fill="#fff" />
          <path d="M27 36.5 50 17 42 47 30.5 39.5Z" fill="#ece8ff" />
          <path d="M27 36.5 30.5 39.5 27 45Z" fill="#c4bcff" />
        </motion.g>
      </svg>
    </div>
  )
}

/**
 * Na falha de abertura (ex.: dados de uma versão mais nova), oferece a atualização ali mesmo:
 * baixa e instala sozinho quando dá; senão leva à página de downloads no GitHub.
 */
function SplashUpdate() {
  const status = useUpdate((s) => s.status)
  const { check, download, install } = useUpdate.getState()

  useEffect(() => {
    void check()
  }, [check])

  const open = (url: string): void => void window.calendarpos.app.openExternal(url)
  const pageUrl = status?.releaseUrl ?? `${RELEASES_URL}/latest`
  const state = status?.state
  const auto = status && !status.manual && state !== 'unsupported'

  let main: ReactNode = null
  if (state === 'checking') {
    main = (
      <p className="splash-update__info">
        <RotateCw size={13} className="spin" /> {t('Procurando a versão mais recente…')}
      </p>
    )
  } else if (auto && state === 'available') {
    main = (
      <button className="btn btn--primary" onClick={() => void download()}>
        <Download size={15} /> {t('Baixar e instalar a versão {version}', { version: status.version })}
      </button>
    )
  } else if (auto && state === 'downloading') {
    main = (
      <div className="splash-update__progress">
        <span>{t('Baixando a versão {version}… {percent}%', { version: status.version, percent: Math.round(status.percent ?? 0) })}</span>
        <i>
          <b style={{ width: `${Math.max(3, status.percent ?? 0)}%` }} />
        </i>
      </div>
    )
  } else if (auto && (state === 'downloaded' || state === 'installing')) {
    main = (
      <button className="btn btn--primary" disabled={state === 'installing'} onClick={() => void install()}>
        <RefreshCw size={15} className={state === 'installing' ? 'spin' : undefined} />
        {state === 'installing' ? t('Instalando…') : t('Reiniciar e instalar agora')}
      </button>
    )
  } else {
    main = (
      <button className="btn btn--primary" onClick={() => open(pageUrl)}>
        <Download size={15} /> {t('Baixar a versão mais recente')}
      </button>
    )
  }

  return (
    <div className="splash-update">
      {main}
      <button className="link-btn" onClick={() => open(pageUrl)}>
        {t('Abrir a página de downloads')} <ExternalLink size={12} />
      </button>
      <span className="splash-update__note">{t('Seus agendamentos, rascunhos e contas são mantidos.')}</span>
    </div>
  )
}

export function Splash({ state }: { state: BackendState | null }) {
  const failed = state === 'failed'
  const still = !!useReducedMotion()
  const [reason, setReason] = useState<string | null>(null)

  useEffect(() => {
    if (failed) void window.calendarpos.backend.error().then(setReason)
  }, [failed])

  const d = (s: number): number => (still ? 0 : s)
  // Dados gravados por uma versão mais nova: não é defeito, só falta atualizar
  const outdated = !!reason && /versão mais nova|newer version/i.test(reason)

  return (
    <div className={`splash cine drag${still ? ' is-still' : ''}`}>
      {/* Cenário */}
      <div className="cine__aurora" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <div className="cine__stars" aria-hidden />
      <div className="cine__stars cine__stars--far" aria-hidden />
      {!still && <span className="cine__flare" aria-hidden />}
      <div className="cine__grain" aria-hidden />
      <div className="cine__vignette" aria-hidden />

      {/* Cena */}
      <motion.div className="cine__stage" initial={{ scale: still ? 1 : 1.06 }} animate={{ scale: 1 }} transition={{ duration: 3.2, ease: EASE }}>
        <CinematicMark still={still} />

        <h1 className="cine__word" aria-label="CalendarPosTG">
          {WORD.split('').map((ch, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: still ? 0 : 14, filter: still ? 'blur(0px)' : 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.7, delay: d(1.05 + i * 0.035), ease: EASE }}
            >
              {ch}
            </motion.span>
          ))}
          <motion.b
            initial={{ opacity: 0, scale: still ? 1 : 0.6, filter: still ? 'blur(0px)' : 'blur(12px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, delay: d(1.05 + WORD.length * 0.035), ease: EASE }}
          >
            TG
          </motion.b>
        </h1>

        {failed ? (
          <motion.div className="splash__error" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <AlertOctagon size={20} />
            <div>
              <b>{outdated ? t('Este app está desatualizado.') : t('Não foi possível iniciar o serviço interno.')}</b>
              <p className="muted">
                {reason ?? t('Verifique se o Python e as dependências do backend estão instalados (veja o README) e reinicie o app.')}
              </p>
              <SplashUpdate />
            </div>
          </motion.div>
        ) : (
          <motion.div className="cine__status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: d(1.5), duration: 0.6 }}>
            <p className="cine__text">
              {state === 'restarting' ? (
                <>
                  <RotateCw size={13} className="spin" /> {t('Reiniciando serviço…')}
                </>
              ) : (
                t('Preparando o agendador')
              )}
            </p>
            <span className="cine__progress">
              <span />
            </span>
          </motion.div>
        )}
      </motion.div>

      <motion.p className="credit-line splash__credit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d(1.9), duration: 0.8 }}>
        {t(CREDITS)}
      </motion.p>
    </div>
  )
}
