/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Estado das atualizações automáticas (vem do processo main). Desenvolvido por: Bypass-dev */
import { create } from 'zustand'
import type { UpdateStatus } from '@shared/types'

interface UpdateStore {
  status: UpdateStatus | null
  init: () => () => void
  check: () => Promise<void>
  download: () => Promise<void>
  install: () => Promise<void>
}

export const useUpdate = create<UpdateStore>((set) => ({
  status: null,

  init: () => {
    const api = window.calendarpos.update
    void api.status().then((status) => status && set({ status }))
    return api.onStatus((status) => set({ status }))
  },

  check: async () => {
    const status = await window.calendarpos.update.check()
    if (status) set({ status })
  },

  download: async () => {
    const status = await window.calendarpos.update.download()
    if (status) set({ status })
  },

  install: async () => {
    const status = await window.calendarpos.update.install()
    if (status) set({ status })
  }
}))
