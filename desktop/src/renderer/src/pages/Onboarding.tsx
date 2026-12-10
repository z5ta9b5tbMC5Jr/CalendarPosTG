/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { CREDITS } from '@shared/meta'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ExternalLink,
  KeyRound,
  Lock,
  MessageSquareCode,
  PartyPopper,
  Phone,
  ShieldCheck,
  Sparkles,
  Timer
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { LogoMark } from '@/components/layout/Logo'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { errorMessage, rpc } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { accountName, useAccounts } from '@/store/accounts'
import { toast } from '@/store/toasts'

type Step = 'welcome' | 'api' | 'phone' | 'code' | 'password' | 'done'
const ORDER: Step[] = ['welcome', 'api', 'phone', 'code', 'password', 'done']

function StepShell({ icon, title, subtitle, children }: { icon: ReactNode; title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="ob-step">
      <div className="ob-step__icon">{icon}</div>
      <h2>{title}</h2>
      <p className="muted ob-step__sub">{subtitle}</p>
      {children}
    </div>
  )
}

function CodeInput({ value, onChange, length = 5, disabled }: { value: string; onChange: (v: string) => void; length?: number; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = value.padEnd(length, ' ').slice(0, length).split('')
  const set = (i: number, d: string): void => {
    const arr = digits.map((x) => (x === ' ' ? '' : x))
    arr[i] = d
    onChange(arr.join('').replace(/\s/g, ''))
  }
  return (
    <div className="code-input">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={d.trim()}
          inputMode="numeric"
          maxLength={1}
          disabled={disabled}
          autoFocus={i === 0}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '')
            if (!v) return set(i, '')
            if (v.length > 1) {
              onChange(v.slice(0, length))
              refs.current[Math.min(length - 1, v.length)]?.focus()
              return
            }
            set(i, v)
            refs.current[i + 1]?.focus()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d.trim() && i > 0) refs.current[i - 1]?.focus()
          }}
          onPaste={(e) => {
            const v = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
            if (v) {
              e.preventDefault()
              onChange(v)
              refs.current[Math.min(length - 1, v.length)]?.focus()
            }
          }}
        />
      ))}
    </div>
  )
}

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const telegram = useApp((s) => s.telegram)
  const setTelegram = useApp((s) => s.setTelegram)
  const loadChats = useChats((s) => s.load)
  const [step, setStep] = useState<Step>(telegram?.configured ? 'phone' : 'welcome')
  const [dir, setDir] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [apiId, setApiId] = useState('')
  const [apiHash, setApiHash] = useState('')
  const [phone, setPhone] = useState('+55 ')
  const [code, setCode] = useState('')
  const [codeType, setCodeType] = useState('')
  const [password, setPassword] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [userName, setUserName] = useState('')

  const goto = (s: Step): void => {
    setDir(ORDER.indexOf(s) >= ORDER.indexOf(step) ? 1 : -1)
    setError(null)
    setStep(s)
  }

  const run = async (fn: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const finishLogin = async (name: string): Promise<void> => {
    setUserName(name)
    goto('done')
    void loadChats(true).catch(() => undefined)
  }

  const submitApi = (e: FormEvent): void => {
    e.preventDefault()
    void run(async () => {
      const id = Number(apiId.trim())
      if (!Number.isInteger(id) || id <= 0) throw new Error('API ID deve ser um número.')
      if (!/^[0-9a-fA-F]{32}$/.test(apiHash.trim())) throw new Error('API Hash deve ter 32 caracteres (0-9, a-f).')
      setTelegram(await rpc('auth.setCredentials', { apiId: id, apiHash: apiHash.trim() }))
      setApiHash('')
      goto('phone')
    })
  }

  const submitPhone = (e: FormEvent): void => {
    e.preventDefault()
    void run(async () => {
      const res = await rpc('auth.sendCode', { phone })
      setCodeType(res.codeType)
      setCode('')
      goto('code')
    })
  }

  const submitCode = (c = code): void => {
    void run(async () => {
      const res = await rpc('auth.signIn', { code: c })
      if (res.status === 'password') {
        setHint(res.hint)
        goto('password')
      } else {
        await finishLogin(res.user.firstName)
      }
    })
  }

  useEffect(() => {
    if (step === 'code' && code.length === 5 && !busy) submitCode(code)
  }, [code])

  const submitPassword = (e: FormEvent): void => {
    e.preventDefault()
    void run(async () => {
      const res = await rpc('auth.checkPassword', { password })
      setPassword('')
      await finishLogin(res.user.firstName)
    })
  }

  const enterApp = async (): Promise<void> => {
    try {
      setTelegram(await rpc('auth.status'))
      onFinish()
    } catch (err) {
      toast.error('Falha', errorMessage(err))
    }
  }

  const resetCredentials = (): void => {
    void run(async () => {
      setTelegram(await rpc('auth.resetCredentials'))
      goto('api')
    })
  }

  const progress = Math.max(0, ORDER.indexOf(step) - 1) / (ORDER.length - 2)

  return (
    <div className="onboarding">
      <div className="onboarding__bg">
        <span className="orb orb--1" />
        <span className="orb orb--2" />
        <span className="orb orb--3" />
        <div className="onboarding__grid" />
      </div>
      <div className="onboarding__drag drag" />

      <motion.div className="ob-card" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
        {step !== 'welcome' && step !== 'done' && (
          <div className="ob-progress">
            <motion.span animate={{ scaleX: progress }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} />
          </div>
        )}

        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {step === 'welcome' && (
              <div className="ob-welcome">
                <motion.div className="ob-welcome__logo" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}>
                  <LogoMark size={76} />
                </motion.div>
                <h1>
                  Bem-vindo ao <span className="gradient-text">CalendarPosTG</span>
                </h1>
                <p className="muted">Agende publicações nos seus canais e grupos do Telegram usando sua própria conta.</p>
                <div className="ob-features">
                  {[
                    { icon: <CalendarClock size={18} />, t: 'Agende por data e hora', d: 'Calendário, fila e contagem regressiva' },
                    { icon: <Timer size={18} />, t: 'Apague automaticamente', d: 'Posts temporários com hora para sumir' },
                    { icon: <Sparkles size={18} />, t: 'Formatação completa', d: 'Negrito, spoiler, links, imagens e prévia' },
                    { icon: <ShieldCheck size={18} />, t: 'Privado e local', d: 'Seus dados ficam criptografados no seu PC' }
                  ].map((f, i) => (
                    <motion.div key={f.t} className="ob-feature" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.07 }}>
                      <span className="ob-feature__icon">{f.icon}</span>
                      <div>
                        <b>{f.t}</b>
                        <span className="subtle">{f.d}</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <Button variant="primary" size="lg" block iconRight={<ArrowRight size={17} />} onClick={() => goto('api')}>
                  Começar
                </Button>
              </div>
            )}

            {step === 'api' && (
              <StepShell
                icon={<KeyRound size={24} />}
                title="Credenciais da API"
                subtitle={
                  <>
                    Crie um aplicativo em{' '}
                    <button className="link-btn" onClick={() => void window.calendarpos.app.openExternal('https://my.telegram.org/apps')}>
                      my.telegram.org/apps <ExternalLink size={12} />
                    </button>{' '}
                    e cole aqui o <b>App api_id</b> e o <b>App api_hash</b>. Eles ficam criptografados neste computador.
                  </>
                }
              >
                <form className="col ob-form" onSubmit={submitApi}>
                  <Field label="API ID" inputSize="lg" value={apiId} onChange={(e) => setApiId(e.target.value.replace(/\D/g, ''))} placeholder="1234567" autoFocus />
                  <Field label="API Hash" inputSize="lg" type="password" value={apiHash} onChange={(e) => setApiHash(e.target.value.trim())} placeholder="32 caracteres hexadecimais" maxLength={32} />
                  {error && <p className="ob-error">{error}</p>}
                  <div className="ob-actions">
                    <Button type="button" variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => goto('welcome')}>
                      Voltar
                    </Button>
                    <Button type="submit" variant="primary" loading={busy} disabled={!apiId || apiHash.length !== 32} iconRight={<ArrowRight size={16} />}>
                      Continuar
                    </Button>
                  </div>
                </form>
                <div className="ob-note">
                  <Lock size={14} /> Nunca compartilhe seu api_hash. O CalendarPosTG não envia nada para servidores de terceiros — só para o Telegram.
                </div>
              </StepShell>
            )}

            {step === 'phone' && (
              <StepShell icon={<Phone size={24} />} title="Seu número do Telegram" subtitle="Enviaremos um código de login pelo próprio Telegram.">
                <form className="col ob-form" onSubmit={submitPhone}>
                  <Field label="Telefone (com código do país)" inputSize="lg" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+55 11 91234-5678" autoFocus />
                  {error && <p className="ob-error">{error}</p>}
                  <div className="ob-actions">
                    <Button type="button" variant="ghost" onClick={resetCredentials} disabled={busy}>
                      Trocar API
                    </Button>
                    <Button type="submit" variant="primary" loading={busy} disabled={phone.replace(/\D/g, '').length < 8} iconRight={<ArrowRight size={16} />}>
                      Enviar código
                    </Button>
                  </div>
                </form>
              </StepShell>
            )}

            {step === 'code' && (
              <StepShell
                icon={<MessageSquareCode size={24} />}
                title="Digite o código"
                subtitle={codeType === 'app' ? 'Enviamos o código para o seu app do Telegram (chat "Telegram").' : 'Enviamos o código por SMS/ligação.'}
              >
                <div className="col ob-form">
                  <CodeInput value={code} onChange={setCode} disabled={busy} />
                  {error && <p className="ob-error">{error}</p>}
                  <div className="ob-actions">
                    <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => goto('phone')}>
                      Alterar número
                    </Button>
                    <Button variant="primary" loading={busy} disabled={code.length < 5} onClick={() => submitCode()}>
                      Entrar
                    </Button>
                  </div>
                </div>
              </StepShell>
            )}

            {step === 'password' && (
              <StepShell icon={<Lock size={24} />} title="Verificação em duas etapas" subtitle="Sua conta tem senha adicional. Digite-a para concluir o login.">
                <form className="col ob-form" onSubmit={submitPassword}>
                  <Field label="Senha" type="password" inputSize="lg" value={password} onChange={(e) => setPassword(e.target.value)} hint={hint ? `Dica: ${hint}` : undefined} autoFocus />
                  {error && <p className="ob-error">{error}</p>}
                  <div className="ob-actions">
                    <div />
                    <Button type="submit" variant="primary" loading={busy} disabled={!password}>
                      Confirmar
                    </Button>
                  </div>
                </form>
              </StepShell>
            )}

            {step === 'done' && (
              <div className="ob-done">
                <motion.div className="ob-done__icon" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
                  <PartyPopper size={36} />
                </motion.div>
                <h2>Tudo pronto{userName ? `, ${userName}` : ''}!</h2>
                <p className="muted">Sua conta está conectada. Já estamos carregando seus canais e grupos.</p>
                <Button variant="primary" size="lg" block iconRight={<ArrowRight size={17} />} onClick={() => void enterApp()}>
                  Ir para o painel
                </Button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        {step !== 'done' && <OtherAccounts />}
      </motion.div>

      <p className="onboarding__foot subtle">
        Código aberto · Licença MIT · Seus dados nunca saem do seu computador, exceto para o Telegram.
        <br />
        <b>{CREDITS}</b>
      </p>
    </div>
  )
}

/** Com várias contas: voltar para outra conta ou desistir da conta nova */
function OtherAccounts() {
  const { list, load, switchTo, remove } = useAccounts()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void load().catch(() => undefined)
  }, [load])
  const current = list.find((a) => a.active)
  const other = list.find((a) => !a.active && a.user)
  if (!current || !other) return null
  const act = async (fn: () => Promise<void>): Promise<void> => {
    setBusy(true)
    try {
      await fn()
    } catch (err) {
      toast.error('Não foi possível trocar de conta', errorMessage(err))
      setBusy(false)
    }
  }
  return (
    <div className="ob-accounts">
      <button type="button" disabled={busy} onClick={() => void act(() => switchTo(other))}>
        Voltar para {accountName(other)}
      </button>
      {!current.primary && !current.user && (
        <button type="button" className="is-danger" disabled={busy} onClick={() => void act(() => remove(current.id))}>
          Cancelar esta conta nova
        </button>
      )}
    </div>
  )
}
