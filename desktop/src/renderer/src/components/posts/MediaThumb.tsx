/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { useEffect, useState } from 'react'
import { rpc } from '@/lib/rpc'

/** Cache simples em memória das miniaturas (data URLs vindas do backend). */
const cache = new Map<string, string | null>()
const pending = new Map<string, Promise<string | null>>()

export function loadThumb(id: string): Promise<string | null> {
  if (cache.has(id)) return Promise.resolve(cache.get(id) ?? null)
  let p = pending.get(id)
  if (!p) {
    p = rpc('media.thumb', { id })
      .catch(() => null)
      .then((url) => {
        cache.set(id, url)
        pending.delete(id)
        return url
      })
    pending.set(id, p)
  }
  return p
}

export function primeThumb(id: string, url: string | null | undefined): void {
  if (url) cache.set(id, url)
}

export function useThumb(id: string, initial?: string | null): string | null | undefined {
  const [url, setUrl] = useState<string | null | undefined>(initial ?? cache.get(id))
  useEffect(() => {
    if (initial) {
      primeThumb(id, initial)
      return
    }
    let alive = true
    void loadThumb(id).then((u) => alive && setUrl(u))
    return () => {
      alive = false
    }
  }, [id, initial])
  return url
}

export function MediaThumb({ id, initial, className }: { id: string; initial?: string | null; className?: string }) {
  const url = useThumb(id, initial)
  if (url === undefined) return <span className={`skeleton ${className ?? 'media-thumb'}`} />
  if (url === null) return <div className={className ?? 'media-thumb'} />
  return <img className={className ?? 'media-thumb'} src={url} alt="" draggable={false} />
}
