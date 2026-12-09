/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#lg-a)" />
      <path d="M13 31 50 17 27 36.5Z" fill="#fff" />
      <path d="M27 36.5 50 17 42 47 30.5 39.5Z" fill="#ece8ff" />
      <path d="M27 36.5 30.5 39.5 27 45Z" fill="#c4bcff" />
    </svg>
  )
}

export function Logo() {
  return (
    <div className="logo">
      <LogoMark />
      <span className="logo__text">
        CalendarPos<b>TG</b>
      </span>
    </div>
  )
}
