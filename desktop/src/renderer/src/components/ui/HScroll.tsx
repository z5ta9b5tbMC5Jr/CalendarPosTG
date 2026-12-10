/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { t } from '@shared/i18n'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'

interface Metrics {
  /** Há conteúdo escondido? */
  overflow: boolean
  left: boolean
  right: boolean
  /** Largura e posição do indicador (0–1) */
  thumb: number
  pos: number
}

/**
 * Faixa com rolagem horizontal e barra própria: trilho fino que engrossa ao passar
 * o mouse, indicador arrastável, setas com esmaecimento nas pontas e roda do mouse
 * rolando na horizontal. `activeSelector` mantém o item ativo sempre visível.
 */
export function HScroll({ children, className, activeSelector = '.is-active' }: { children: ReactNode; className?: string; activeSelector?: string }) {
  const view = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; start: number } | null>(null)
  const lastActive = useRef<HTMLElement | null>(null)
  const [m, setM] = useState<Metrics>({ overflow: false, left: false, right: false, thumb: 1, pos: 0 })

  const measure = useCallback((): void => {
    const el = view.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    const next: Metrics = {
      overflow: max > 1,
      left: el.scrollLeft > 1,
      right: el.scrollLeft < max - 1,
      thumb: el.scrollWidth ? Math.max(0.12, el.clientWidth / el.scrollWidth) : 1,
      pos: max > 0 ? el.scrollLeft / max : 0
    }
    setM((prev) => (Object.keys(next) as (keyof Metrics)[]).every((k) => Math.abs(Number(prev[k]) - Number(next[k])) < 0.001) ? prev : next)
  }, [])

  useLayoutEffect(() => {
    const el = view.current
    if (!el) return
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    const mo = new MutationObserver(measure)
    mo.observe(el, { childList: true, subtree: true })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [measure])

  // Mantém o item ativo à vista
  useEffect(() => {
    const el = view.current
    const active = el?.querySelector<HTMLElement>(activeSelector)
    if (!el || !active || active === lastActive.current) return
    lastActive.current = active
    const a = active.offsetLeft
    const b = a + active.offsetWidth
    if (a < el.scrollLeft + 24) el.scrollTo({ left: a - 24, behavior: 'smooth' })
    else if (b > el.scrollLeft + el.clientWidth - 24) el.scrollTo({ left: b - el.clientWidth + 24, behavior: 'smooth' })
  })

  // Roda do mouse anda na horizontal (listener nativo para poder impedir a rolagem da página)
  useEffect(() => {
    const el = view.current
    if (!el) return
    const onWheel = (e: WheelEvent): void => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const page = (dir: -1 | 1): void => {
    const el = view.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' })
  }

  const onThumbDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, start: view.current?.scrollLeft ?? 0 }
  }
  const onThumbMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const el = view.current
    const t = track.current
    if (!drag.current || !el || !t) return
    const free = t.clientWidth * (1 - m.thumb)
    const max = el.scrollWidth - el.clientWidth
    el.scrollLeft = drag.current.start + ((e.clientX - drag.current.x) / Math.max(1, free)) * max
  }
  const onThumbUp = (): void => {
    drag.current = null
  }
  const onTrackDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const el = view.current
    const t = track.current
    if (!el || !t) return
    const r = t.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - r.left - (r.width * m.thumb) / 2) / (r.width * (1 - m.thumb))))
    el.scrollTo({ left: ratio * (el.scrollWidth - el.clientWidth), behavior: 'smooth' })
  }

  return (
    <div className={clsx('hscroll', m.left && 'can-left', m.right && 'can-right', m.overflow && 'has-overflow', className)}>
      <div className="hscroll__body">
        <button type="button" className="hscroll__arrow hscroll__arrow--left" tabIndex={-1} aria-label={t('Voltar')} onClick={() => page(-1)}>
          <ChevronLeft size={15} />
        </button>
        <div ref={view} className="hscroll__view" onScroll={measure}>
          <div className="hscroll__content">{children}</div>
        </div>
        <button type="button" className="hscroll__arrow hscroll__arrow--right" tabIndex={-1} aria-label={t('Avançar')} onClick={() => page(1)}>
          <ChevronRight size={15} />
        </button>
      </div>
      {m.overflow && (
        <div ref={track} className="hscroll__track" onPointerDown={onTrackDown}>
          <div
            className="hscroll__thumb"
            style={{ width: `${m.thumb * 100}%`, left: `${m.pos * (1 - m.thumb) * 100}%` }}
            onPointerDown={onThumbDown}
            onPointerMove={onThumbMove}
            onPointerUp={onThumbUp}
            onPointerCancel={onThumbUp}
          />
        </div>
      )}
    </div>
  )
}
