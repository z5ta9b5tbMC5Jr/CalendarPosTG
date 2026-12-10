/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Gráfico de visualizações ao longo do tempo (uma série, com mira e dica ao passar o mouse). */
import { useMemo, useRef, useState } from 'react'
import { getLang, intlLocale, t, tn } from '@shared/i18n'
import { fmt } from '@/lib/format'

const W = 640
const H = 180
const PAD = { top: 12, right: 12, bottom: 24, left: 44 }

function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

export function ViewsChart({ points }: { points: [number, number][] }) {
  const svg = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)

  const g = useMemo(() => {
    const xs = points.map((p) => p[0])
    const x0 = Math.min(...xs)
    const x1 = Math.max(...xs)
    const yMax = niceMax(Math.max(...points.map((p) => p[1])))
    const iw = W - PAD.left - PAD.right
    const ih = H - PAD.top - PAD.bottom
    const sx = (x: number): number => PAD.left + (x1 === x0 ? iw / 2 : ((x - x0) / (x1 - x0)) * iw)
    const sy = (y: number): number => PAD.top + ih - (y / yMax) * ih
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join('')
    const area = `${line}L${sx(x1).toFixed(1)},${sy(0)}L${sx(x0).toFixed(1)},${sy(0)}Z`
    const ticks = [0, yMax / 2, yMax]
    const span = x1 - x0
    const en = getLang() === 'en'
    const xPattern = span > 3 * 86400_000 ? (en ? 'MM/dd' : 'dd/MM') : span > 20 * 3600_000 ? (en ? 'MM/dd h:mm a' : 'dd/MM HH:mm') : en ? 'h:mm a' : 'HH:mm'
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => x0 + f * span)
    return { sx, sy, line, area, ticks, xTicks, xPattern, ih }
  }, [points])

  const onMove = (e: React.MouseEvent): void => {
    const r = svg.current?.getBoundingClientRect()
    if (!r) return
    const x = ((e.clientX - r.left) / r.width) * W
    let best = 0
    for (let i = 1; i < points.length; i++) if (Math.abs(g.sx(points[i][0]) - x) < Math.abs(g.sx(points[best][0]) - x)) best = i
    setHover(best)
  }

  const hp = hover != null ? points[hover] : null
  const total = points.reduce((s, p) => s + p[1], 0)

  return (
    <figure className="views-chart">
      <figcaption>
        <b>{t('Visualizações ao longo do tempo')}</b>
        <span className="muted">{t('{n} no período do gráfico', { n: total.toLocaleString(intlLocale()) })}</span>
      </figcaption>
      <div className="views-chart__wrap">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={t('Gráfico de visualizações por período')}>
          {g.ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={W - PAD.right} y1={g.sy(tick)} y2={g.sy(tick)} className="views-chart__grid" />
              <text x={PAD.left - 8} y={g.sy(tick) + 4} textAnchor="end" className="views-chart__axis">
                {tick >= 1000 ? t('{n} mil', { n: +(tick / 1000).toFixed(1) }) : Math.round(tick)}
              </text>
            </g>
          ))}
          {g.xTicks.map((tick, i) => (
            <text key={i} x={g.sx(tick)} y={H - 6} textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'} className="views-chart__axis">
              {fmt(new Date(tick), g.xPattern)}
            </text>
          ))}
          <path d={g.area} className="views-chart__area" />
          <path d={g.line} className="views-chart__line" />
          {hp && (
            <g>
              <line x1={g.sx(hp[0])} x2={g.sx(hp[0])} y1={PAD.top} y2={PAD.top + g.ih} className="views-chart__cross" />
              <circle cx={g.sx(hp[0])} cy={g.sy(hp[1])} r={5} className="views-chart__dot" />
            </g>
          )}
        </svg>
        {hp && (
          <div className="views-chart__tip" style={{ left: `${(g.sx(hp[0]) / W) * 100}%`, top: `${(g.sy(hp[1]) / H) * 100}%` }}>
            <b>{hp[1].toLocaleString(intlLocale())}</b> {tn(hp[1], 'visualização', 'visualizações')}
            <span>{fmt(new Date(hp[0]), getLang() === 'en' ? 'MMM d, h:mm a' : "d 'de' MMM, HH:mm")}</span>
          </div>
        )}
      </div>
    </figure>
  )
}
