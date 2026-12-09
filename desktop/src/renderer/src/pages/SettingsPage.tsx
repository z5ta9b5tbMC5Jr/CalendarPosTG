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
  LogOut,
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
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Segmented, Switch } from '@/components/ui/Controls'
import { Card, PageHeader, Section } from '@/components/ui/Misc'
import { errorMessage, rpc } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { confirm } from '@/store/confirm'
import { toast } from '@/store/toasts'

const ACCENTS: { id: Accent; color: string; label: string }[] = [
  { id: 'violet', color: '#8b5cf6', label: 'Violeta' },
  { id: 'blue', color: '#3b82f6', label: 'Azul' },
  { id: 'cyan', color: '#06b6d4', label: 'Ciano' },
  { id: 'emerald', color: '#10b981', label: 'Esmeralda' },
  { id: 'amber', color: '#f59e0b', label: 'Âmbar' },
  { id: 'rose', color: '#f43f5e', label: 'Rosa' }
]

const GRACE_OPTIONS = [15, 30, 60, 180, 360, 720, 1440]

export function SettingsPage() {
  const settings = useApp((s) => s.settings)
  const update = useApp((s) => s.updateSettings)
  const telegram = useApp((s) => s.telegram)
  const setTelegram = useApp((s) => s.setTelegram)
  const resetChats = useChats((s) => s.reset)
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    void window.calendarpos.app.info().then(setInfo)
  }, [])

  if (!settings) return null

  const set = <K extends keyof Settings>(key: K, value: Settings[K]): void => {
    update({ [key]: value } as Partial<Settings>).catch((err) => toast.error('Não foi possível salvar', errorMessage(err)))
  }

  const logout = async (): Promise<void> => {
    const ok = await confirm({
      title: 'Desconectar conta?',
      description: 'A sessão será encerrada neste computador. Posts agendados ficam salvos, mas só serão enviados após um novo login.',
      checks: ['Entendo que o agendador ficará pausado até eu entrar novamente'],
      confirmLabel: 'Desconectar',
      danger: true,
      level: 'double'
    })
    if (!ok) return
    try {
      const st = await rpc('auth.logout')
      resetChats()
      setTelegram(st)
    } catch (err) {
      toast.error('Falha ao sair', errorMessage(err))
    }
  }

  const user = telegram?.user

  return (
    <div className="page settings">
      <PageHeader icon={<SettingsIcon size={22} />} title="Configurações" subtitle="Personalize a aparência e o comportamento do agendador." />

      <div className="settings__grid">
        <Card className="settings__card">
          <Section title={<><Palette size={16} /> Aparência</>}>
            <div className="setting-row">
              <span>Tema</span>
              <Segmented<ThemeMode>
                layoutId="theme"
                size="sm"
                value={settings.theme}
                onChange={(v) => set('theme', v)}
                options={[
                  { value: 'dark', label: 'Escuro', icon: <Moon size={13} /> },
                  { value: 'light', label: 'Claro', icon: <Sun size={13} /> },
                  { value: 'system', label: 'Sistema', icon: <Monitor size={13} /> }
                ]}
              />
            </div>
            <div className="setting-row">
              <span>Cor de destaque</span>
              <div className="accent-picker">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    className={clsx('accent-swatch', settings.accent === a.id && 'is-active')}
                    style={{ background: a.color }}
                    title={a.label}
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
            <Switch checked={settings.reduceMotion} onChange={(v) => set('reduceMotion', v)} label="Reduzir animações" description="Desativa transições e efeitos de movimento" />
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><ShieldCheck size={16} /> Segurança das ações</>} description="Quantas etapas de confirmação antes de agendar, publicar ou apagar.">
            <Segmented<ConfirmLevel>
              layoutId="confirm-level"
              value={settings.confirmLevel}
              onChange={(v) => set('confirmLevel', v)}
              options={[
                { value: 'single', label: 'Simples' },
                { value: 'double', label: 'Dupla' },
                { value: 'triple', label: 'Tripla' }
              ]}
            />
            <p className="hint-line">
              {settings.confirmLevel === 'single' && 'Revisão + botão de confirmar.'}
              {settings.confirmLevel === 'double' && 'Revisão → checklist de verificação.'}
              {settings.confirmLevel === 'triple' && 'Revisão → checklist → segurar para confirmar (recomendado).'}
            </p>
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><Bell size={16} /> Comportamento</>}>
            <Switch checked={settings.closeToTray} onChange={(v) => set('closeToTray', v)} label="Manter na bandeja ao fechar" description="O agendador continua rodando em segundo plano (recomendado)" />
            <Switch checked={settings.launchAtStartup} onChange={(v) => set('launchAtStartup', v)} label="Iniciar com o sistema" description="Abre minimizado na bandeja ao ligar o computador" />
            <Switch checked={settings.notifications} onChange={(v) => set('notifications', v)} label="Notificações" description="Avisa quando posts são publicados, apagados ou falham" />
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><Timer size={16} /> Agendador</>}>
            <div className="setting-row">
              <span>
                Tolerância de atraso
                <small className="subtle">Se o app estava fechado no horário, ainda envia até:</small>
              </span>
              <select className="select" value={settings.missedGraceMinutes} onChange={(e) => set('missedGraceMinutes', Number(e.target.value))}>
                {GRACE_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : `${m / 60} h`}
                  </option>
                ))}
              </select>
            </div>
            <Switch checked={settings.defaultSilent} onChange={(v) => set('defaultSilent', v)} label="Silencioso por padrão" description="Novos posts começam com envio silencioso" />
            <Switch checked={settings.defaultDisablePreview} onChange={(v) => set('defaultDisablePreview', v)} label="Sem prévia de links por padrão" />
          </Section>
        </Card>

        <Card className="settings__card">
          <UpdatesCard settings={settings} set={set} appVersion={info?.version} />
        </Card>

        <Card className="settings__card">
          <Section title={<><User size={16} /> Conta do Telegram</>}>
            {user ? (
              <div className="account">
                <Avatar src={user.avatar} title={`${user.firstName} ${user.lastName}`} seed={user.id} size={48} />
                <div className="grow">
                  <b>
                    {user.firstName} {user.lastName} {user.premium && <span className="badge badge--accent">Premium</span>}
                  </b>
                  <div className="subtle">
                    {user.username ? `@${user.username}` : ''} {user.phoneMasked && `· ${user.phoneMasked}`}
                  </div>
                </div>
                <Button variant="danger" icon={<LogOut size={15} />} onClick={() => void logout()}>
                  Desconectar
                </Button>
              </div>
            ) : (
              <p className="subtle">Nenhuma conta conectada.</p>
            )}
          </Section>
        </Card>

        <Card className="settings__card">
          <Section title={<><ShieldCheck size={16} /> Privacidade e dados</>}>
            <div className={clsx('secure-note', !info?.secureStorage && 'is-warn')}>
              {info?.secureStorage ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
              <div>
                {info?.secureStorage
                  ? 'Sessão e credenciais criptografadas com o cofre do sistema operacional.'
                  : 'O cofre do sistema não está disponível: a chave fica em arquivo protegido. Instale/ative um keyring (Linux) para mais segurança.'}
              </div>
            </div>
            <div className="setting-row">
              <span>
                Pasta de dados
                <small className="subtle mono truncate" style={{ maxWidth: 360 }}>
                  {info?.dataDir}
                </small>
              </span>
              <Button size="sm" icon={<FolderOpen size={14} />} onClick={() => void window.calendarpos.app.openDataDir()}>
                Abrir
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
              Desenvolvido por: <span className="credits__shine">{AUTHOR}</span>
            </span>
            <div className="credits__meta">
              <span className="chip-mini">v{info?.version ?? '—'}</span>
              <span className="chip-mini">Licença MIT</span>
              <span className="chip-mini">Electron {info?.electron ?? '—'}</span>
              <span className="chip-mini">{info?.platform ?? '—'}</span>
            </div>
          </div>
        </div>
        <div className="credits__actions">
          <button className="credits__btn" onClick={() => void window.calendarpos.app.openExternal(REPO_URL)}>
            <Code2 size={15} /> Código-fonte
          </button>
          <button className="credits__btn" onClick={() => void window.calendarpos.app.openExternal(RELEASES_URL)}>
            <Sparkles size={15} /> Novidades
          </button>
          <button className="credits__btn" onClick={() => void window.calendarpos.app.openExternal(`${REPO_URL}/issues/new/choose`)}>
            <Bug size={15} /> Reportar problema
          </button>
        </div>
      </motion.footer>
    </div>
  )
}
