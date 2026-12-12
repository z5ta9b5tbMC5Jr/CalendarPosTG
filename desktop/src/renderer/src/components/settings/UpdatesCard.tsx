/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Cartão "Atualizações" nas Configurações. Desenvolvido por: Bypass-dev */
import clsx from 'clsx'
import { motion } from 'motion/react'
import { AlertTriangle, ArrowDownToLine, CheckCircle2, DownloadCloud, ExternalLink, Info, RefreshCw, Rocket, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { RELEASES_URL } from '@shared/meta'
import type { Settings } from '@shared/types'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Controls'
import { Section } from '@/components/ui/Misc'
import { Spinner } from '@/components/ui/Spinner'
import { relative } from '@/lib/format'
import { confirm } from '@/store/confirm'
import { useUpdate } from '@/store/update'
import { t } from '@shared/i18n'

export function UpdatesCard({
  settings,
  set,
  appVersion
}: {
  settings: Settings
  set: <K extends keyof Settings>(k: K, v: Settings[K]) => void
  /** Versão do app (fallback enquanto o status do atualizador não chega) */
  appVersion?: string
}) {
  const status = useUpdate((s) => s.status)
  const { check, download, install } = useUpdate.getState()
  const [showNotes, setShowNotes] = useState(false)

  const openReleases = (): void => void window.calendarpos.app.openExternal(RELEASES_URL)
  const openRelease = (url: string | null): void => void window.calendarpos.app.openExternal(url ?? RELEASES_URL)

  const askInstall = async (): Promise<void> => {
    const ok = await confirm({
      title: t('Atualizar para a versão {version}?', { version: status?.version }),
      description: t('O CalendarPosTG vai fechar, instalar a nova versão e abrir de novo sozinho em alguns segundos.'),
      summary: (
        <ul className="update-guarantees">
          <li>
            <ShieldCheck size={15} /> {t('Sua conta continua conectada.')}
          </li>
          <li>
            <ShieldCheck size={15} /> {t('Posts agendados, rascunhos, histórico e configurações ficam intactos.')}
          </li>
          <li>
            <ShieldCheck size={15} /> {t('Se houver um envio em andamento, ele termina antes de fechar.')}
          </li>
          <li>
            <ShieldCheck size={15} /> {t('Um backup do banco é feito automaticamente antes de qualquer mudança.')}
          </li>
        </ul>
      ),
      confirmLabel: t('Reiniciar e atualizar'),
      icon: <Rocket size={22} />,
      level: 'single'
    })
    if (ok) await install()
  }

  const state = status?.state ?? 'idle'

  return (
    <Section title={<><DownloadCloud size={16} /> {t('Atualizações')}</>} description={t('Novas versões chegam pelas Releases oficiais no GitHub.')}>
      <div className="setting-row">
        <span>
          {t('Versão instalada')}
          <small className="subtle">
            v{status?.currentVersion ?? appVersion ?? '—'}
            {status?.checkedAt && ` · ${t('verificado {time}', { time: relative(status.checkedAt) })}`}
          </small>
        </span>
        {(state === 'idle' || state === 'not-available' || state === 'error') && (
          <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => void check()}>
            {t('Verificar agora')}
          </Button>
        )}
      </div>

      {state === 'unsupported' && (
        <div className="update-box">
          <Info size={18} />
          <div className="grow">
            {status?.reason}
            <button className="link-btn" onClick={openReleases}>
              {t('Ver Releases')} <ExternalLink size={12} />
            </button>
          </div>
        </div>
      )}

      {state === 'checking' && (
        <div className="update-box">
          <Spinner size={16} />
          <div className="grow">{t('Procurando atualizações…')}</div>
        </div>
      )}

      {state === 'not-available' && (
        <div className="update-box is-ok">
          <CheckCircle2 size={18} />
          <div className="grow">{t('Você já está na versão mais recente.')}</div>
        </div>
      )}

      {state === 'error' && (
        <div className="update-box is-warn">
          <AlertTriangle size={18} />
          <div className="grow">{status?.error}</div>
        </div>
      )}

      {(state === 'available' || state === 'downloading' || state === 'downloaded' || state === 'installing') && (
        <div className={clsx('update-box is-accent', state === 'downloaded' && 'is-ok')}>
          {state === 'downloaded' ? <CheckCircle2 size={18} /> : <ArrowDownToLine size={18} />}
          <div className="grow col" style={{ gap: 8 }}>
            <div>
              <b>{t('Versão {version}', { version: status?.version })}</b>{' '}
              {state === 'available' && t('disponível')}
              {state === 'downloading' && t('baixando… {percent}%', { percent: status?.percent ?? 0 })}
              {state === 'downloaded' && t('pronta para instalar')}
              {state === 'installing' && t('— finalizando envios em andamento e reiniciando…')}
            </div>
            {state === 'downloading' && (
              <div className="progress">
                <motion.div className="progress__bar" animate={{ width: `${status?.percent ?? 0}%` }} transition={{ ease: 'easeOut' }} />
              </div>
            )}
            {status?.releaseNotes && (
              <>
                <button className="link-btn" onClick={() => setShowNotes((v) => !v)}>
                  {showNotes ? t('Ocultar novidades') : t('Ver novidades desta versão')}
                </button>
                {showNotes && <pre className="update-notes">{status.releaseNotes}</pre>}
              </>
            )}
            <div className="row" style={{ gap: 8 }}>
              {state === 'available' && !status?.manual && (
                <Button size="sm" variant="primary" icon={<ArrowDownToLine size={14} />} onClick={() => void download()}>
                  {t('Baixar agora')}
                </Button>
              )}
              {state === 'available' && status?.manual && (
                <Button size="sm" variant="primary" icon={<ExternalLink size={14} />} onClick={() => openRelease(status.releaseUrl)}>
                  {t('Baixar no GitHub')}
                </Button>
              )}
              {state === 'downloaded' && (
                <Button size="sm" variant="primary" icon={<Rocket size={14} />} onClick={() => void askInstall()}>
                  {t('Reiniciar e atualizar')}
                </Button>
              )}
              {state === 'installing' && <Spinner size={16} />}
            </div>
          </div>
        </div>
      )}

      {status?.manual && state !== 'available' && <p className="update-safety">{status.reason} {t('O app avisa quando houver versão nova.')}</p>}

      <Switch
        disabled={status?.manual}
        checked={settings.autoUpdate}
        onChange={(v) => set('autoUpdate', v)}
        label={t('Atualizar automaticamente')}
        description={t('Com o app na bandeja, a nova versão é instalada em silêncio e ele volta sozinho, já atualizado. Nunca no meio do uso nem de um envio')}
      />

      <p className="update-safety">
        <ShieldCheck size={14} /> {t('Atualizar não mexe nos seus dados: conta, posts agendados e rascunhos ficam guardados fora da pasta do programa.')}
      </p>
    </Section>
  )
}
