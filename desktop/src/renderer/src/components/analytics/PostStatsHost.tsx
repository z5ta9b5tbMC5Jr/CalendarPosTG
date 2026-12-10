/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * "Estatísticas" de um post publicado: visão geral somando os destinos, reações,
 * tabela por destino e, nos canais com estatísticas liberadas, compartilhamentos
 * públicos x privados e o gráfico de visualizações.
 *
 * Desenvolvido por: Bypass-dev
 */
import clsx from 'clsx'
import { motion } from 'motion/react'
import { BarChart3, ChevronRight, Eye, Forward, Info, MessageCircle, RefreshCw, SmilePlus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import type { AnalyticsTarget, Post, PostAnalytics, PostAnalyticsDetail } from '@shared/types'
import { CustomEmoji } from '@/components/emoji/CustomEmoji'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { compactNumber, friendlyDateTime, relative } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { errorMessage, rpc } from '@/lib/rpc'
import { ViewsChart } from './ViewsChart'

interface StatsStore {
  post: Post | null
  open: (post: Post) => void
  close: () => void
}

export const usePostStats = create<StatsStore>((set) => ({
  post: null,
  open: (post) => set({ post }),
  close: () => set({ post: null })
}))

/** O post já saiu em algum destino (tem o que medir) */
export function hasStats(post: Post): boolean {
  return post.targets.some((t) => t.messageIds.length > 0 && (t.status === 'sent' || t.status === 'delete_failed' || t.status === 'deleted'))
}

const num = (n: number | null | undefined): string => (n == null ? '—' : n.toLocaleString('pt-BR'))

function Tile({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="stats-tile" title={hint}>
      <span className="stats-tile__icon">{icon}</span>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  )
}

export function PostStatsHost() {
  const post = usePostStats((s) => s.post)
  const close = usePostStats((s) => s.close)
  const [data, setData] = useState<PostAnalytics | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)

  const load = async (refresh = false): Promise<void> => {
    if (!post) return
    setLoading(true)
    setError(null)
    try {
      const d = await rpc('posts.analytics', { id: post.id, refresh })
      setData(d)
      // Abre o detalhe do primeiro canal publicado (é onde há gráfico)
      setSelected((cur) => cur ?? d.targets.find((t) => t.available && t.kind === 'channel')?.chatId ?? null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setData(null)
    setSelected(null)
    if (post) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post?.id])

  const totals = data?.totals
  const many = (data?.targets.length ?? 0) > 1

  return (
    <Modal open={!!post} onClose={close} width={720} className="confirm post-stats">
      {post && (
        <>
          <div className="confirm__head">
            <div className="confirm__icon">
              <BarChart3 size={22} />
            </div>
            <div className="grow" style={{ minWidth: 0 }}>
              <h2>Estatísticas do post #{post.id}</h2>
              <p className="muted truncate">{snippet(post.source, 110) || 'Post só com imagem'}</p>
            </div>
          </div>

          <div className="confirm__body post-stats__body">
            {error ? (
              <div className="post-stats__error">
                <Info size={18} /> {error}
              </div>
            ) : !data ? (
              <div className="post-stats__loading">
                <Spinner size={20} /> Buscando os números no Telegram…
              </div>
            ) : (
              <>
                <div className="post-stats__section-head">
                  <h3>Visão geral{many && <span className="muted"> · somando {data.targets.length} destinos</span>}</h3>
                  <span className="post-stats__fetched">
                    atualizado {relative(new Date(data.fetchedAt * 1000))}
                    <button type="button" className="icon-link" onClick={() => void load(true)} disabled={loading} aria-label="Atualizar">
                      <RefreshCw size={13} className={loading ? 'spin' : undefined} />
                    </button>
                  </span>
                </div>
                <div className="stats-tiles">
                  <Tile icon={<Eye size={15} />} label="Visualizações" value={num(totals?.views)} hint="Grupos não contam visualizações" />
                  <Tile icon={<Forward size={15} />} label="Compartilhamentos" value={num(totals?.forwards)} />
                  <Tile icon={<SmilePlus size={15} />} label="Reações" value={num(totals?.reactions)} />
                  <Tile icon={<MessageCircle size={15} />} label="Comentários" value={num(totals?.replies)} />
                </div>

                {data.reactions.length > 0 && (
                  <div className="post-stats__reactions">
                    {data.reactions.slice(0, 14).map((r) => (
                      <span key={r.customEmojiId ?? r.emoji} className="reaction-pill">
                        {r.customEmojiId ? <CustomEmoji id={r.customEmojiId} alt={r.emoji ?? '⭐'} size={18} /> : <span>{r.emoji}</span>}
                        <b>{compactNumber(r.count)}</b>
                      </span>
                    ))}
                  </div>
                )}

                <h3 className="post-stats__h">Por destino</h3>
                <div className="post-stats__table" role="table">
                  <div className="post-stats__row is-head" role="row">
                    <span className="grow">Destino</span>
                    <span>
                      <Eye size={13} />
                    </span>
                    <span>
                      <Forward size={13} />
                    </span>
                    <span>
                      <SmilePlus size={13} />
                    </span>
                    <span>
                      <MessageCircle size={13} />
                    </span>
                    <span className="post-stats__chev" />
                  </div>
                  {data.targets.map((t) => (
                    <TargetRow key={t.chatId} t={t} active={selected === t.chatId} onClick={() => setSelected(selected === t.chatId ? null : t.chatId)}>
                      {selected === t.chatId && <Detail postId={post.id} target={t} />}
                    </TargetRow>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="confirm__foot">
            <span className="muted post-stats__note">Números lidos direto do Telegram. Nada é enviado a terceiros.</span>
            <span className="grow" />
            <Button variant="ghost" onClick={close}>
              Fechar
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}

function TargetRow({ t, active, onClick, children }: { t: AnalyticsTarget; active: boolean; onClick: () => void; children?: React.ReactNode }) {
  return (
    <div className={clsx('post-stats__target', active && 'is-open', !t.available && 'is-off')}>
      <button type="button" className="post-stats__row" role="row" onClick={onClick} disabled={!t.available}>
        <span className="grow post-stats__chat">
          <ChatAvatar id={t.chatId} title={t.chatTitle} kind={t.kind ?? 'channel'} size={26} />
          <span className="truncate">
            {t.chatTitle}
            <small>{t.available ? (t.sentAt ? friendlyDateTime(t.sentAt) : '') : t.error}</small>
          </span>
        </span>
        <span>{num(t.views)}</span>
        <span>{num(t.forwards)}</span>
        <span>{t.available ? num(t.reactions) : '—'}</span>
        <span>{num(t.replies)}</span>
        <span className="post-stats__chev">{t.available && <ChevronRight size={15} />}</span>
      </button>
      {children}
    </div>
  )
}

function Detail({ postId, target }: { postId: number; target: AnalyticsTarget }) {
  const [d, setD] = useState<PostAnalyticsDetail | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setD(null)
    setErr(null)
    rpc('posts.analyticsDetail', { id: postId, chatId: target.chatId })
      .then((r) => alive && setD(r))
      .catch((e) => alive && setErr(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [postId, target.chatId])

  const privateFwd = useMemo(() => (d?.publicForwards != null && target.forwards != null ? Math.max(target.forwards - d.publicForwards, 0) : null), [d, target.forwards])

  return (
    <motion.div className="post-stats__detail" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
      {err ? (
        <p className="muted">{err}</p>
      ) : !d ? (
        <p className="muted post-stats__loading">
          <Spinner size={14} /> Carregando detalhes…
        </p>
      ) : (
        <>
          {d.publicForwards != null && (
            <div className="stats-tiles stats-tiles--sm">
              <Tile icon={<Forward size={14} />} label="Compartilhamentos públicos" value={num(d.publicForwards)} hint="Em canais e grupos públicos" />
              <Tile icon={<Forward size={14} />} label="Compartilhamentos privados" value={num(privateFwd)} hint="Em conversas privadas e grupos fechados" />
            </div>
          )}
          {d.graph.length > 1 ? (
            <ViewsChart points={d.graph} />
          ) : (
            d.reason && (
              <p className="post-stats__reason">
                <Info size={14} /> {d.reason}
              </p>
            )
          )}
        </>
      )}
    </motion.div>
  )
}
