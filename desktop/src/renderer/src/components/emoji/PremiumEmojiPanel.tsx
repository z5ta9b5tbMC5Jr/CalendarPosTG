/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { Clock, Crown, Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CustomEmoji as Item } from '@shared/types'
import { errorMessage } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useCustomEmoji } from '@/store/customEmoji'
import { HScroll } from '@/components/ui/HScroll'
import { t } from '@shared/i18n'
import { CustomEmoji } from './CustomEmoji'

/** Aba "Premium" do seletor: os pacotes de emojis adicionados à conta do Telegram */
export function PremiumEmojiPanel({ onPick }: { onPick: (e: Item) => void }) {
  const user = useApp((s) => s.telegram?.user ?? null)
  const authorized = useApp((s) => !!s.telegram?.authorized)
  const packs = useCustomEmoji((s) => s.packs)
  const packItems = useCustomEmoji((s) => s.packItems)
  const recent = useCustomEmoji((s) => s.recent)
  const loadPacks = useCustomEmoji((s) => s.loadPacks)
  const loadPack = useCustomEmoji((s) => s.loadPack)
  const pushRecent = useCustomEmoji((s) => s.pushRecent)
  const [tab, setTab] = useState<string>(recent.length ? 'recent' : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const premium = !!user?.premium

  const refresh = async (force: boolean): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const list = await loadPacks(force)
      setTab((cur) => ((cur === 'recent' && recent.length) || list.some((p) => p.id === cur) ? cur : (list[0]?.id ?? '')))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (premium && authorized && !packs) void refresh(false)
    else if (packs && !tab) setTab(packs[0]?.id ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premium, authorized])

  useEffect(() => {
    if (!tab || tab === 'recent' || packItems[tab]) return
    setError(null)
    loadPack(tab).catch((err) => setError(errorMessage(err)))
  }, [tab, packItems, loadPack])

  if (!authorized) return <Locked title={t('Conecte sua conta do Telegram')} text={t('Os emojis Premium vêm dos pacotes adicionados à sua conta.')} />
  if (!premium)
    return (
      <Locked
        title={t('Exclusivo do Telegram Premium')}
        text={t('Sua conta precisa ser Premium para usar emojis personalizados. Assine pelo app do Telegram e reconecte aqui.')}
      />
    )

  const items = tab === 'recent' ? recent : (packItems[tab] ?? null)
  const label = tab === 'recent' ? t('Usados recentemente') : (packs?.find((p) => p.id === tab)?.title ?? '')

  return (
    <div className="premium-emoji">
      <div className="premium-emoji__bar">
        <HScroll className="premium-emoji__packs">
        {recent.length > 0 && (
          <button className={clsx('premium-emoji__pack', tab === 'recent' && 'is-active')} onClick={() => setTab('recent')} title={t('Recentes')}>
            <Clock size={16} />
          </button>
        )}
        {packs?.map((p) => (
          <button key={p.id} className={clsx('premium-emoji__pack', tab === p.id && 'is-active')} onClick={() => setTab(p.id)} title={p.title}>
            {p.thumbId ? (
              <CustomEmoji id={p.thumbId} alt={p.title.slice(0, 1)} size={22} animate="hover" skeleton />
            ) : (
              <span className="premium-emoji__letter">{p.title.slice(0, 1)}</span>
            )}
          </button>
        ))}
        </HScroll>
        <button className="premium-emoji__pack premium-emoji__refresh" onClick={() => void refresh(true)} title={t('Atualizar pacotes')} disabled={busy}>
          <RefreshCw size={14} className={busy ? 'spin' : undefined} />
        </button>
      </div>
      {error ? (
        <div className="premium-emoji__empty">{error}</div>
      ) : packs && packs.length === 0 ? (
        <div className="premium-emoji__empty">
          {t('Nenhum pacote de emojis na sua conta. Adicione pelo Telegram (abra um emoji Premium e toque em “Adicionar”) e clique em')}{' '}
          <RefreshCw size={12} />.
        </div>
      ) : !items ? (
        <div className="premium-emoji__empty">
          <Loader2 size={18} className="spin" />
        </div>
      ) : (
        <>
          <div className="emoji-picker__label">{label}</div>
          <div className="emoji-picker__grid premium-emoji__grid">
            {items.map((e) => (
              <button
                key={e.id}
                className="emoji-picker__item premium-emoji__item"
                onClick={() => {
                  pushRecent(e)
                  onPick(e)
                }}
              >
                <CustomEmoji id={e.id} alt={e.alt} size={28} animate="hover" skeleton />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Locked({ title, text }: { title: string; text: string }) {
  return (
    <div className="premium-emoji__locked">
      <span className="premium-emoji__crown">
        <Crown size={22} />
      </span>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}
