/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { create } from 'zustand'

export type ToastLevel = 'info' | 'success' | 'warning' | 'error'

export interface Toast {
  id: number
  level: ToastLevel
  title: string
  description?: string
  duration: number
}

interface ToastState {
  toasts: Toast[]
  push: (t: Omit<Toast, 'id' | 'duration'> & { duration?: number }) => void
  dismiss: (id: number) => void
}

let seq = 1

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = seq++
    const toast: Toast = { duration: t.level === 'error' ? 6000 : 4000, ...t, id }
    set((s) => ({ toasts: [...s.toasts.slice(-4), toast] }))
    setTimeout(() => get().dismiss(id), toast.duration)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
}))

export const toast = {
  success: (title: string, description?: string) => useToasts.getState().push({ level: 'success', title, description }),
  error: (title: string, description?: string) => useToasts.getState().push({ level: 'error', title, description }),
  info: (title: string, description?: string) => useToasts.getState().push({ level: 'info', title, description }),
  warning: (title: string, description?: string) => useToasts.getState().push({ level: 'warning', title, description })
}
