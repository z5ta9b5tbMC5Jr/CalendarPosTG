/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Clock } from 'lucide-react'
import { EMOJI_CATEGORIES, getRecentEmojis, pushRecentEmoji } from '@/lib/emoji'

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const recent = useMemo(() => getRecentEmojis(), [])
  const [tab, setTab] = useState<string>(recent.length ? 'recent' : EMOJI_CATEGORIES[0].id)
  const list = tab === 'recent' ? recent : (EMOJI_CATEGORIES.find((c) => c.id === tab)?.emojis ?? [])
  const label = tab === 'recent' ? 'Recentes' : EMOJI_CATEGORIES.find((c) => c.id === tab)?.label

  return (
    <div className="emoji-picker">
      <div className="emoji-picker__tabs">
        {recent.length > 0 && (
          <button className={clsx('emoji-picker__tab', tab === 'recent' && 'is-active')} onClick={() => setTab('recent')} title="Recentes">
            <Clock size={16} />
          </button>
        )}
        {EMOJI_CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={clsx('emoji-picker__tab', tab === c.id && 'is-active')}
            onClick={() => setTab(c.id)}
            title={c.label}
          >
            {c.icon}
          </button>
        ))}
      </div>
      <div className="emoji-picker__label">{label}</div>
      <div className="emoji-picker__grid">
        {list.map((e, i) => (
          <button
            key={`${e}-${i}`}
            className="emoji-picker__item"
            onClick={() => {
              pushRecentEmoji(e)
              onPick(e)
            }}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  )
}
