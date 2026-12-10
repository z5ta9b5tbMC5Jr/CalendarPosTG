/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Aviso que aparece sozinho quando o app está numa versão mais antiga que a última Release.
 * Pede ao usuário que atualize (automático, ou baixando pelo repositório no GitHub).
 * "Depois" adia o aviso por 24 h; uma versão ainda mais nova volta a avisar na hora.
 *
 * Desenvolvido por: Bypass-dev
 */
import { ArrowDownToLine, ExternalLink, Rocket, ShieldCheck, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RELEASES_URL } from '@shared/meta'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useApp } from '@/store/app'
import { useUpdate } from '@/store/update'
import { t } from '@shared/i18n'

const STORAGE_KEY = 'calendarpos.updatePrompt.v1'
const SNOOZE_MS = 24 * 60 * 60 * 1000

function snoozed(key: string): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { key: string; at: number } | null
    return !!saved && saved.key === key && Date.now() - saved.at < SNOOZE_MS
  } catch {
    return false
  }
}

export function UpdatePrompt() {
  const status = useUpdate((s) => s.status)
  const autoUpdate = useApp((s) => s.settings?.autoUpdate ?? true)
  const navigate = useApp((s) => s.navigate)
  const [closedKey, setClosedKey] = useState<string | null>(null)

  // Quando o download é automático, só avisa quando estiver pronto para instalar
  const relevant =
    !!status?.version &&
    (status.state === 'downloaded' || (status.state === 'available' && (status.manual || !autoUpdate)))
  const key = relevant ? `${status.version}:${status.manual ? 'manual' : status.state}` : null
  const open = !!key && key !== closedKey && !snoozed(key)

  useEffect(() => {
    if (key && snoozed(key)) setClosedKey(key)
  }, [key])

  if (!status) return null

  const later = (): void => {
    if (!key) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ key, at: Date.now() }))
    setClosedKey(key)
  }

  const act = async (): Promise<void> => {
    if (status.manual) {
      await window.calendarpos.app.openExternal(status.releaseUrl ?? RELEASES_URL)
      later()
    } else if (status.state === 'downloaded') {
      setClosedKey(key)
      await useUpdate.getState().install()
    } else {
      setClosedKey(key)
      navigate('settings')
      await useUpdate.getState().download()
    }
  }

  const label = status.manual ? t('Baixar no GitHub') : status.state === 'downloaded' ? t('Reiniciar e atualizar') : t('Baixar e instalar')
  const icon = status.manual ? <ExternalLink size={16} /> : status.state === 'downloaded' ? <Rocket size={16} /> : <ArrowDownToLine size={16} />

  return (
    <Modal open={open} onClose={later} width={540} className="confirm update-prompt">
      <div className="confirm__head">
        <div className="confirm__icon">
          <Sparkles size={22} />
        </div>
        <div className="grow">
          <h2>{t('Nova versão {version} disponível', { version: status.version })}</h2>
          <p className="muted">
            {t('Você está usando a versão')} <b>{status.currentVersion}</b>{t(', que já está desatualizada.')}{' '}
            {status.manual
              ? t('Baixe a versão nova no repositório oficial do GitHub e instale por cima: seus dados continuam.')
              : t('Atualize para receber as correções e novidades.')}
          </p>
        </div>
      </div>

      <div className="confirm__body col" style={{ gap: 12 }}>
        {status.releaseNotes && (
          <div>
            <p className="update-prompt__label">{t('Novidades')}</p>
            <pre className="update-notes">{status.releaseNotes}</pre>
          </div>
        )}
        <ul className="update-guarantees">
          <li>
            <ShieldCheck size={15} /> {t('Conta conectada, posts agendados e rascunhos continuam intactos.')}
          </li>
          <li>
            <ShieldCheck size={15} /> {status.manual ? t('Instale por cima da versão atual, sem desinstalar.') : t('Envios em andamento terminam antes de reiniciar.')}
          </li>
        </ul>
      </div>

      <div className="confirm__foot">
        <Button variant="ghost" onClick={later}>
          {t('Depois')}
        </Button>
        <div className="grow" />
        {!status.manual && (
          <Button variant="ghost" icon={<ExternalLink size={15} />} onClick={() => void window.calendarpos.app.openExternal(status.releaseUrl ?? RELEASES_URL)}>
            {t('Ver no GitHub')}
          </Button>
        )}
        <Button variant="primary" icon={icon} onClick={() => void act()}>
          {label}
        </Button>
      </div>
    </Modal>
  )
}
