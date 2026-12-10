/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronsUpDown, Loader2, Plus, Settings2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { AccountInfo } from '@shared/types'
import { Avatar } from '@/components/ui/Avatar'
import { Popover } from '@/components/ui/Popover'
import { errorMessage } from '@/lib/rpc'
import { useAccounts, accountName } from '@/store/accounts'
import { useApp } from '@/store/app'
import { toast } from '@/store/toasts'
import { t, tn } from '@shared/i18n'

export function AccountAvatar({ account, size = 34 }: { account: AccountInfo; size?: number }) {
  const u = account.user
  return <Avatar src={u?.avatar ?? null} title={u ? `${u.firstName} ${u.lastName}` : t('Conta {id}', { id: account.id })} seed={u?.id ?? account.id} size={size} />
}

const stateLabel = (a: AccountInfo): string =>
  a.state === 'ready'
    ? a.user?.username
      ? `@${a.user.username}`
      : t('Conectada')
    : a.state === 'connecting'
      ? t('Conectando…')
      : a.state === 'offline'
        ? t('Offline')
        : t('Não conectada')

/** Cartão do usuário na barra lateral: troca rápida entre as contas */
export function AccountSwitcher({ online, sub }: { online: boolean; sub: string }) {
  const user = useApp((s) => s.telegram?.user)
  const navigate = useApp((s) => s.navigate)
  const { list, max, load, switchTo, add } = useAccounts()
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<number | 'add' | null>(null)

  if (!user) return null

  const toggle = (): void => {
    if (!open) void load().catch(() => undefined)
    setOpen((o) => !o)
  }

  const run = async (key: number | 'add', fn: () => Promise<void>): Promise<void> => {
    setBusy(key)
    try {
      await fn()
    } catch (err) {
      toast.error(t('Não foi possível trocar de conta'), errorMessage(err))
      setBusy(null)
    }
  }

  return (
    <>
      <button ref={anchor} type="button" className={clsx('sidebar__user', 'sidebar__user--btn', open && 'is-open')} onClick={toggle} title={t('Trocar de conta')}>
        <span className="sidebar__avatar">
          <Avatar src={user.avatar} title={`${user.firstName} ${user.lastName}`} seed={user.id} size={34} />
          <span className={clsx('status-dot', online ? 'is-online' : 'is-offline')} />
        </span>
        <div className="grow" style={{ minWidth: 0, textAlign: 'left' }}>
          <div className="sidebar__user-name truncate">
            {user.firstName} {user.lastName}
          </div>
          <div className="sidebar__user-sub truncate">{sub}</div>
        </div>
        <ChevronsUpDown size={15} className="sidebar__user-chevron" />
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} placement="top-start" className="account-popover">
        <div className="account-popover__head">
          {t('Contas')}{' '}
          <span>
            {list.length || 1}/{max}
          </span>
        </div>
        <div className="account-popover__list">
          <AnimatePresence initial={false}>
            {list.map((a) => (
              <motion.button
                layout
                key={a.id}
                type="button"
                className={clsx('account-option', a.active && 'is-active')}
                onClick={() => void run(a.id, () => switchTo(a))}
                disabled={busy !== null}
              >
                <span className="sidebar__avatar">
                  <AccountAvatar account={a} size={32} />
                  <span className={clsx('status-dot', a.state === 'ready' ? 'is-online' : 'is-offline')} />
                </span>
                <span className="grow account-option__text">
                  <b className="truncate">{accountName(a)}</b>
                  <span className="truncate">
                    {stateLabel(a)}
                    {a.scheduled > 0 && ` · ${tn(a.scheduled, '{n} agendado', '{n} agendados')}`}
                  </span>
                </span>
                {busy === a.id ? <Loader2 size={15} className="spin" /> : a.active && <Check size={16} className="account-option__check" />}
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
        <div className="account-popover__foot">
          <button
            type="button"
            className="account-popover__action"
            disabled={busy !== null || list.length >= max}
            title={list.length >= max ? t('Limite de {max} contas por segurança', { max }) : undefined}
            onClick={() => void run('add', add)}
          >
            {busy === 'add' ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
            {list.length >= max ? t('Limite de {max} contas atingido', { max }) : t('Adicionar conta')}
          </button>
          <button
            type="button"
            className="account-popover__action"
            onClick={() => {
              setOpen(false)
              navigate('settings')
            }}
          >
            <Settings2 size={15} /> {t('Gerenciar contas')}
          </button>
        </div>
      </Popover>
    </>
  )
}

/** Tela de transição enquanto a interface recarrega na outra conta */
export function AccountSwitchOverlay() {
  const label = useAccounts((s) => s.switching)
  return (
    <AnimatePresence>
      {label && (
        <motion.div className="account-switching" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ scale: 0.94, y: 8 }} animate={{ scale: 1, y: 0 }} className="account-switching__box">
            <Loader2 size={26} className="spin" />
            <span>{label}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
