/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import type { CalendarPosApi } from './index'

declare global {
  interface Window {
    calendarpos: CalendarPosApi
  }
}

export {}
