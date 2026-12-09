/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import {
  differenceInSeconds,
  format,
  formatDistanceToNowStrict,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO
} from 'date-fns'
import { ptBR } from 'date-fns/locale'

export const locale = ptBR

export function toDate(iso: string | Date): Date {
  return typeof iso === 'string' ? parseISO(iso) : iso
}

export function fmt(iso: string | Date, pattern: string): string {
  return format(toDate(iso), pattern, { locale: ptBR })
}

/** "Hoje, 14:30" · "Amanhã, 09:00" · "12 dez, 18:00" */
export function friendlyDateTime(iso: string | Date): string {
  const d = toDate(iso)
  const time = format(d, 'HH:mm')
  if (isToday(d)) return `Hoje, ${time}`
  if (isTomorrow(d)) return `Amanhã, ${time}`
  if (isYesterday(d)) return `Ontem, ${time}`
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return format(d, sameYear ? "d 'de' MMM, HH:mm" : "d 'de' MMM yyyy, HH:mm", { locale: ptBR })
}

export function relative(iso: string | Date): string {
  return formatDistanceToNowStrict(toDate(iso), { locale: ptBR, addSuffix: true })
}

/** Contagem regressiva compacta: "2d 4h", "3h 12m", "45s". */
export function countdown(iso: string | Date, now = new Date()): string {
  let s = differenceInSeconds(toDate(iso), now)
  if (s <= 0) return 'agora'
  const d = Math.floor(s / 86400)
  s -= d * 86400
  const h = Math.floor(s / 3600)
  s -= h * 3600
  const m = Math.floor(s / 60)
  s -= m * 60
  if (d) return `${d}d ${h}h`
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m ${s}s`
  return `${s}s`
}

export function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Boa madrugada'
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function compactNumber(n: number | null | undefined): string {
  if (n == null) return ''
  return new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}
