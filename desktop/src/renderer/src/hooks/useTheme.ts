/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { useEffect } from 'react'
import { useApp } from '@/store/app'

/** Aplica tema, cor de destaque e preferência de movimento no <html>. */
export function useTheme(): void {
  const settings = useApp((s) => s.settings)

  useEffect(() => {
    if (!settings) return
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (): void => {
      const mode = settings.theme === 'system' ? (mq.matches ? 'dark' : 'light') : settings.theme
      root.dataset.theme = mode
      void window.calendarpos.app.setTheme(mode)
    }
    apply()
    root.dataset.accent = settings.accent
    root.dataset.reduceMotion = String(settings.reduceMotion)
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings])
}
