/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion } from 'motion/react'
import {
  Bell,
  Bug,
  Code2,
  Check,
  FolderOpen,
  Monitor,
  Moon,
  Palette,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Timer,
  User
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { AUTHOR, RELEASES_URL, REPO_URL } from '@shared/meta'
import type { Accent, AppInfo, ConfirmLevel, Settings, ThemeMode } from '@shared/types'
import { LogoMark } from '@/components/layout/Logo'
import { UpdatesCard } from '@/components/settings/UpdatesCard'
import { AccountsCard } from '@/components/accounts/AccountsCard'
import { Button } from '@/components/ui/Button'
import { Segmented, Switch } from '@/components/ui/Controls'
import { Card, PageHeader, Section } from '@/components/ui/Misc'
import { errorMessage, rpc } from '@/lib/rpc'
import { t, tk, type LangPref } from '@shared/i18n'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { confirm } from '@/store/confirm'
import { toast } from '@/store/toasts'

const ACCENTS: { id: Accent; color: string; label: string }[] = [
  { id: 'violet', color: '#8b5cf6', label: tk('Violeta') },
  { id: 'blue', color: '#3b82f6', label: tk('Azul') },
  { id: 'cyan', color: '#06b6d4', label: tk('Ciano') },
  { id: 'emerald', color: '#10b981', label: tk('Esmeralda') },
  { id: 'amber', color: '#f59e0b', label: tk('Âmbar') },
  { id: 'rose', color: '#f43f5e', label: tk('Rosa') }
]

const GRACE_OPTIONS = [15, 30, 60, 180, 360, 720, 1440]

export function SettingsPage() {
  const settings = useApp((s) => s.settings)
  const update = useApp((s) => s.updateSettings)
  const setTelegram = useApp((s) => s.setTelegram)
  const resetChats = useChats((s) => s.reset)
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    void window.calendarpos.app.info().then(setInfo)
  }, [])

  if (!settings) return null

  const set = <K extends keyof Settings>(key: K, value: Settings[K]): void => {
    update({ [key]: value } as Partial<Settings>).catch((err) => toast.error(t('Não foi possível salvar'), errorMessage(err)))
  }

  const logout = async (): Promise<void> => {
    const ok = await confirm({
      title: t('Desconectar conta?'),
      description: t('A sessão será encerrada neste computador. Posts agendados ficam salvos, mas só serão enviados após um novo login.'),
      checks: [t('Entendo que o agendador ficará pausado até eu entrar novamente')],
      confirmLabel: t('Desconectar'),
      danger: true,
      level: 'double'
    })
    if (!ok) return
    try {
      const st = await rpc('auth.logout')
      resetChats()
      setTelegram(st)
    } catch (err) {
      toast.error(t('Falha ao sair'), errorMessage(err))
    }
  }


  return (
    <div className="page settings">
      <PageHeader icon={<SettingsIcon size={22} />} title={t('Configurações')} subtitle={t('Personalize a aparência e o comportamento do agendador.')} />

      <div className="settings__grid">
        <Card className="settings__card">
          <Section title={<><Palette size={16} /> {t('Aparência')}</>}>
            <div className="setting-row">
              <span>{t('Tema')}</span>
              <Segmented<ThemeMode>
                layoutId="theme"
                size="sm"
                value={settings.theme}
                onChange={(v) => set('theme', v)}
                options={[
                  { value: 'dark', label: t('Escuro'), icon: <Moon size={13} /> },
                  { value: 'light', label: t('Claro'), icon: <Sun size={13} /> },
                  { value: 'system', label: t('Sistema'), icon: <Monitor size={13} /> }
                ]}
              />
            </div>
            <div className="setting-row">
              <span>{t('Idioma')}</span>
              <Segmented<LangPref>
                layoutId="language"
                size="sm"
                value={settings.language ?? 'system'}
                onChange={(v) => set('language', v)}
                options={[
                  { value: 'system', label: t('Sistema'), icon: <Monitor size={13} /> },
                  { value: 'pt-BR', label: 'Português' },
                  { value: 'en', label: 'English' }
                ]}
              />
            </div>
            <div className="setting-row">
              <span>{t('Cor de destaque')}</span>
              <div className="accent-picker">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    className={clsx('accent-swatch', settings.accent === a.id && 'is-active')}
                    style={{ background: a.color }}
                    title={t(a.label)}
                    onClick={() => set('accent', a.id)}
                  >
                    {settings.accent === a.id && (
                      <motion.span layoutId="accent-check" className="accent-swatch__check">
                        <Check size={14} strokeWidth={3} />
                      </motion.span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <Switch checked={settings.reduceMotion} onChange={(v) => set('reduceMotion', v)} label={t('Reduzir animações')} description={t('Desativa transições e efeitos de movimento')} />
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><ShieldCheck size={16} /> {t('Segurança das ações')}</>} description={t('Quantas etapas de confirmação antes de agendar, publicar ou apagar.')}>
            <Segmented<ConfirmLevel>
              layoutId="confirm-level"
              value={settings.confirmLevel}
              onChange={(v) => set('confirmLevel', v)}
              options={[
                { value: 'single', label: t('Simples') },
                { value: 'double', label: t('Dupla') },
                { value: 'triple', label: t('Tripla') }
              ]}
            />
            <p className="hint-line">
              {settings.confirmLevel === 'single' && t('Revisão + botão de confirmar.')}
              {settings.confirmLevel === 'double' && t('Revisão → checklist de verificação.')}
              {settings.confirmLevel === 'triple' && t('Revisão → checklist → segurar para confirmar (recomendado).')}
            </p>
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><Bell size={16} /> {t('Comportamento')}</>}>
            <Switch checked={settings.closeToTray} onChange={(v) => set('closeToTray', v)} label={t('Manter na bandeja ao fechar')} description={t('O agendador continua rodando em segundo plano (recomendado)')} />
            <Switch checked={settings.launchAtStartup} onChange={(v) => set('launchAtStartup', v)} label={t('Iniciar com o sistema')} description={t('Abre em silêncio na bandeja ao ligar o computador, para os posts e exclusões saírem na hora certa (recomendado)')} />
            <Switch checked={settings.notifications} onChange={(v) => set('notifications', v)} label={t('Notificações')} description={t('Avisa quando posts são publicados, apagados ou falham')} />
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><Timer size={16} /> {t('Agendador')}</>}>
            <div className="setting-row">
              <span>
                {t('Tolerância de atraso')}
                <small className="subtle">{t('Se o app estava fechado no horário, ainda envia até:')}</small>
              </span>
              <select className="select" value={settings.missedGraceMinutes} onChange={(e) => set('missedGraceMinutes', Number(e.target.value))}>
                {GRACE_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : `${m / 60} h`}
                  </option>
                ))}
              </select>
            </div>
            <Switch checked={settings.defaultSilent} onChange={(v) => set('defaultSilent', v)} label={t('Silencioso por padrão')} description={t('Novos posts começam com envio silencioso')} />
            <Switch checked={settings.defaultDisablePreview} onChange={(v) => set('defaultDisablePreview', v)} label={t('Sem prévia de links por padrão')} />
          </Section>
        </Card>

        <Card className="settings__card">
          <UpdatesCard settings={settings} set={set} appVersion={info?.version} />
        </Card>

        <Card className="settings__card">
          <Section title={<><User size={16} /> {t('Contas do Telegram')}</>}>
            <AccountsCard onLogout={() => void logout()} />
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><ShieldCheck size={16} /> {t('Privacidade e dados')}</>}>
            <div className={clsx('secure-note', !info?.secureStorage && 'is-warn')}>
              {info?.secureStorage ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
              <div>
                {info?.secureStorage
                  ? t('Sessão e credenciais criptografadas com o cofre do sistema operacional.')
                  : t('O cofre do sistema não está disponível: a chave fica em arquivo protegido. Instale/ative um keyring (Linux) para mais segurança.')}
              </div>
            </div>
            <div className="setting-row">
              <span>
                {t('Pasta de dados')}
                <small className="subtle mono truncate" style={{ maxWidth: 360 }}>
                  {info?.dataDir}
                </small>
              </span>
              <Button size="sm" icon={<FolderOpen size={14} />} onClick={() => void window.calendarpos.app.openDataDir()}>
                {t('Abrir')}
              </Button>
            </div>
          </Section>
        </Card>
      </div>

      <motion.footer
        className="credits"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="credits__glow" aria-hidden />
        <div className="credits__brand">
          <span className="credits__logo">
            <LogoMark size={44} />
          </span>
          <div className="credits__text">
            <b className="credits__name">
              CalendarPos<span className="accent-text">TG</span>
            </b>
            <span className="credits__author">
              {t('Desenvolvido por:')} <span className="credits__shine">{AUTHOR}</span>
            </span>
            <div className="credits__meta">
              <span className="chip-mini">v{info?.version ?? '—'}</span>
              <span className="chip-mini">{t('Licença MIT')}</span>
              <span className="chip-mini">Electron {info?.electron ?? '—'}</span>
              <span className="chip-mini">{info?.platform ?? '—'}</span>
            </div>
          </div>
        </div>
        <div className="credits__actions">
          <button className="credits__btn" onClick={() => void window.calendarpos.app.openExternal(REPO_URL)}>
            <Code2 size={15} /> {t('Código-fonte')}
          </button>
          <button className="credits__btn" onClick={() => void window.calendarpos.app.openExternal(RELEASES_URL)}>
            <Sparkles size={15} /> {t('Novidades')}
          </button>
          <button className="credits__btn" onClick={() => void window.calendarpos.app.openExternal(`${REPO_URL}/issues/new/choose`)}>
            <Bug size={15} /> {t('Reportar problema')}
          </button>
        </div>
      </motion.footer>
    </div>
  )
}
