/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg className={['spinner', className].filter(Boolean).join(' ')} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Skeleton({ w, h = 14, r = 6, className }: { w?: number | string; h?: number; r?: number; className?: string }) {
  return <span className={['skeleton', className].filter(Boolean).join(' ')} style={{ width: w ?? '100%', height: h, borderRadius: r }} />
}
