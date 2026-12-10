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
import { enUS, ptBR } from 'date-fns/locale'
import { getLang, intlLocale, t } from '@shared/i18n'

/** Locale do date-fns no idioma atual */
export function dateLocale(): typeof ptBR {
  return getLang() === 'en' ? enUS : ptBR
}

export function toDate(iso: string | Date): Date {
  return typeof iso === 'string' ? parseISO(iso) : iso
}

export function fmt(iso: string | Date, pattern: string): string {
  return format(toDate(iso), pattern, { locale: dateLocale() })
}

/** "Hoje, 14:30" · "Amanhã, 09:00" · "12 dez, 18:00" (em inglês: "Today, 2:30 PM", "Dec 12, 6:00 PM") */
export function friendlyDateTime(iso: string | Date): string {
  const d = toDate(iso)
  const time = format(d, getLang() === 'en' ? 'h:mm a' : 'HH:mm')
  if (isToday(d)) return t('Hoje, {time}', { time })
  if (isTomorrow(d)) return t('Amanhã, {time}', { time })
  if (isYesterday(d)) return t('Ontem, {time}', { time })
  const sameYear = d.getFullYear() === new Date().getFullYear()
  const pattern =
    getLang() === 'en' ? (sameYear ? 'MMM d, h:mm a' : 'MMM d yyyy, h:mm a') : sameYear ? "d 'de' MMM, HH:mm" : "d 'de' MMM yyyy, HH:mm"
  return format(d, pattern, { locale: dateLocale() })
}

export function relative(iso: string | Date): string {
  return formatDistanceToNowStrict(toDate(iso), { locale: dateLocale(), addSuffix: true })
}

/** Contagem regressiva compacta: "2d 4h", "3h 12m", "45s". */
export function countdown(iso: string | Date, now = new Date()): string {
  let s = differenceInSeconds(toDate(iso), now)
  if (s <= 0) return t('agora')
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
  if (h < 5) return t('Boa madrugada')
  if (h < 12) return t('Bom dia')
  if (h < 18) return t('Boa tarde')
  return t('Boa noite')
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function compactNumber(n: number | null | undefined): string {
  if (n == null) return ''
  return new Intl.NumberFormat(intlLocale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}
