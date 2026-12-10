/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Clock, Crown, Smile } from 'lucide-react'
import { PremiumEmojiPanel } from '@/components/emoji/PremiumEmojiPanel'
import { EMOJI_CATEGORIES, getRecentEmojis, pushRecentEmoji } from '@/lib/emoji'
import { customEmojiMarkup } from '@/lib/markup'
import { t } from '@shared/i18n'

const MODE_KEY = 'calendarpos.emojiMode'

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const recent = useMemo(() => getRecentEmojis(), [])
  const [tab, setTab] = useState<string>(recent.length ? 'recent' : EMOJI_CATEGORIES[0].id)
  const list = tab === 'recent' ? recent : (EMOJI_CATEGORIES.find((c) => c.id === tab)?.emojis ?? [])
  const catLabel = EMOJI_CATEGORIES.find((c) => c.id === tab)?.label
  const label = tab === 'recent' ? t('Recentes') : catLabel ? t(catLabel) : undefined
  const [mode, setModeState] = useState<'std' | 'premium'>(() => (localStorage.getItem(MODE_KEY) === 'premium' ? 'premium' : 'std'))
  const setMode = (m: 'std' | 'premium'): void => {
    localStorage.setItem(MODE_KEY, m)
    setModeState(m)
  }

  return (
    <div className="emoji-picker">
      <div className="emoji-picker__mode">
        <button className={clsx(mode === 'std' && 'is-active')} onClick={() => setMode('std')}>
          <Smile size={14} /> {t('Emojis')}
        </button>
        <button className={clsx('is-premium', mode === 'premium' && 'is-active')} onClick={() => setMode('premium')}>
          <Crown size={14} /> {t('Premium')}
        </button>
      </div>
      {mode === 'premium' ? (
        <PremiumEmojiPanel onPick={(e) => onPick(customEmojiMarkup(e.id, e.alt))} />
      ) : (
        <>
          <div className="emoji-picker__tabs">
            {recent.length > 0 && (
              <button className={clsx('emoji-picker__tab', tab === 'recent' && 'is-active')} onClick={() => setTab('recent')} title={t('Recentes')}>
                <Clock size={16} />
              </button>
            )}
            {EMOJI_CATEGORIES.map((c) => (
              <button key={c.id} className={clsx('emoji-picker__tab', tab === c.id && 'is-active')} onClick={() => setTab(c.id)} title={t(c.label)}>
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
        </>
      )}
    </div>
  )
}
