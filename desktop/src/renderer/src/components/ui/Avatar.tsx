/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { Bookmark } from 'lucide-react'
import { useEffect } from 'react'
import type { ChatKind } from '@shared/types'
import { useChats } from '@/store/chats'

const GRADIENTS = [
  ['#ff885e', '#ff516a'],
  ['#ffcd6a', '#ffa85c'],
  ['#82b1ff', '#665fff'],
  ['#a0de7e', '#54cb68'],
  ['#53edd6', '#28c9b7'],
  ['#72d5fd', '#2a9ef1'],
  ['#e0a2f3', '#d669ed']
]

export function initials(title: string): string {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '#'
  return (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase()
}

export function Avatar({
  src,
  title,
  seed,
  size = 36,
  kind,
  className,
  ring
}: {
  src?: string | null
  title: string
  seed: number
  size?: number
  kind?: ChatKind
  className?: string
  ring?: boolean
}) {
  const [a, b] = GRADIENTS[Math.abs(seed) % GRADIENTS.length]
  return (
    <span
      className={clsx('avatar', ring && 'avatar--ring', className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {kind === 'self' ? (
        <Bookmark size={size * 0.46} fill="currentColor" />
      ) : src ? (
        <img src={src} alt="" draggable={false} />
      ) : (
        initials(title)
      )}
    </span>
  )
}

/** Avatar de um chat, carregado sob demanda e cacheado no store. */
export function ChatAvatar({ id, title, kind, size = 36, ring }: { id: number; title: string; kind?: ChatKind; size?: number; ring?: boolean }) {
  const src = useChats((s) => s.avatars[id])
  const loadAvatar = useChats((s) => s.loadAvatar)
  useEffect(() => {
    if (kind !== 'self') loadAvatar(id)
  }, [id, kind, loadAvatar])
  return <Avatar src={src} title={title} seed={id} size={size} kind={kind} ring={ring} />
}

export function AvatarStack({ items, max = 4, size = 26 }: { items: { id: number; title: string; kind?: ChatKind }[]; max?: number; size?: number }) {
  const shown = items.slice(0, max)
  const rest = items.length - shown.length
  return (
    <span className="avatar-stack">
      {shown.map((c) => (
        <ChatAvatar key={c.id} id={c.id} title={c.title} kind={c.kind} size={size} ring />
      ))}
      {rest > 0 && (
        <span className="avatar avatar--ring avatar--more" style={{ width: size, height: size, fontSize: size * 0.36 }}>
          +{rest}
        </span>
      )}
    </span>
  )
}
