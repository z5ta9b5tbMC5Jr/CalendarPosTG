/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'
import type { AccountInfo } from '@shared/types'
import { rpc } from '@/lib/rpc'
import { t } from '@shared/i18n'

interface AccountsState {
  list: AccountInfo[]
  max: number
  /** Texto da tela de transição ("Trocando para Ana…") */
  switching: string | null
  load: () => Promise<void>
  switchTo: (account: AccountInfo) => Promise<void>
  add: () => Promise<void>
  remove: (id: number) => Promise<void>
}

export const accountName = (a: AccountInfo): string =>
  a.user ? `${a.user.firstName} ${a.user.lastName}`.trim() || t('Conta {id}', { id: a.id }) : t('Conta {id} (não conectada)', { id: a.id })

/** Recarrega a interface: cada conta tem os próprios posts, canais, pastas e modelos */
function reloadInto(label: string, set: (p: Partial<AccountsState>) => void): void {
  set({ switching: label })
  setTimeout(() => window.location.reload(), 380)
}

export const useAccounts = create<AccountsState>((set, get) => ({
  list: [],
  max: 3,
  switching: null,

  load: async () => {
    const res = await rpc('accounts.list')
    set({ list: res.accounts, max: res.max })
  },

  switchTo: async (account) => {
    if (account.active) return
    await rpc('accounts.switch', { id: account.id })
    reloadInto(t('Abrindo {name}…', { name: accountName(account) }), set)
  },

  add: async () => {
    await rpc('accounts.add')
    reloadInto(t('Preparando a nova conta…'), set)
  },

  remove: async (id) => {
    const wasActive = get().list.find((a) => a.id === id)?.active
    const res = await rpc('accounts.remove', { id })
    set({ list: res.accounts, max: res.max })
    if (wasActive) reloadInto(t('Voltando para a conta principal…'), set)
  }
}))
