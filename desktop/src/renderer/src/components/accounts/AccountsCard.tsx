/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { motion } from 'motion/react'
import { ArrowRightLeft, LogOut, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { AccountInfo } from '@shared/types'
import { Button } from '@/components/ui/Button'
import { errorMessage } from '@/lib/rpc'
import { accountName, useAccounts } from '@/store/accounts'
import { confirm } from '@/store/confirm'
import { toast } from '@/store/toasts'
import { t, tn } from '@shared/i18n'
import { AccountAvatar } from './AccountSwitcher'

/** Configurações › Contas do Telegram: lista, troca, adicionar e remover */
export function AccountsCard({ onLogout }: { onLogout: () => void }) {
  const { list, max, load, switchTo, add, remove } = useAccounts()
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    void load().catch(() => undefined)
  }, [load])

  const run = async (key: string, fn: () => Promise<void>, fail: string): Promise<void> => {
    setBusy(key)
    try {
      await fn()
    } catch (err) {
      toast.error(fail, errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const askRemove = async (a: AccountInfo): Promise<void> => {
    const posts = tn(a.scheduled, '{n} post agendado', '{n} posts agendados')
    const ok = await confirm({
      title: t('Remover {name} do app?', { name: accountName(a) }),
      description: t('A sessão é encerrada e os dados desta conta no app são apagados: {posts}, rascunhos, modelos, pastas e imagens. Nada é apagado no Telegram.', { posts }),
      confirmLabel: t('Remover conta'),
      danger: true,
      level: 'single'
    })
    if (ok) await run(`rm${a.id}`, () => remove(a.id), t('Não foi possível remover a conta'))
  }

  return (
    <div className="accounts">
      {list.map((a) => {
        const u = a.user
        return (
          <motion.div layout key={a.id} className="account">
            <AccountAvatar account={a} size={48} />
            <div className="grow" style={{ minWidth: 0 }}>
              <b className="row" style={{ gap: 6 }}>
                <span className="truncate">{accountName(a)}</span>
                {u?.premium && <span className="badge badge--accent">Premium</span>}
                {a.active && <span className="badge badge--success">{t('Aberta')}</span>}
              </b>
              <div className="subtle truncate">
                {u ? [u.username && `@${u.username}`, u.phoneMasked].filter(Boolean).join(' · ') : t('Ainda não conectada')}
                {a.scheduled > 0 && ` · ${tn(a.scheduled, '{n} agendado', '{n} agendados')}`}
              </div>
            </div>
            {a.active ? (
              u && (
                <Button variant="danger" icon={<LogOut size={15} />} onClick={onLogout}>
                  {t('Desconectar')}
                </Button>
              )
            ) : (
              <Button
                variant="soft"
                icon={<ArrowRightLeft size={15} />}
                loading={busy === `sw${a.id}`}
                onClick={() => void run(`sw${a.id}`, () => switchTo(a), t('Não foi possível trocar de conta'))}
              >
                {t('Abrir')}
              </Button>
            )}
            {!a.primary && (
              <Button variant="ghost" icon={<Trash2 size={15} />} loading={busy === `rm${a.id}`} onClick={() => void askRemove(a)} title={t('Remover do app')}>
                {t('Remover')}
              </Button>
            )}
          </motion.div>
        )
      })}
      <div className="accounts__foot">
        <Button
          variant="soft"
          icon={<Plus size={15} />}
          disabled={list.length >= max}
          loading={busy === 'add'}
          onClick={() => void run('add', add, t('Não foi possível adicionar a conta'))}
        >
          {t('Adicionar conta')}
        </Button>
        <span className="subtle">
          <ShieldCheck size={13} />{' '}
          {t('{count}/{max} contas · por segurança, no máximo {max}. Cada conta tem seus próprios posts, canais, pastas e modelos, e todas continuam publicando no horário mesmo sem estar abertas.', { count: list.length, max })}
        </span>
      </div>
    </div>
  )
}
