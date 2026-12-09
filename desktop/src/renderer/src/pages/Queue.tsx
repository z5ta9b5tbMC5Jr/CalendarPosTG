/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { isSameDay } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { FilePen, Inbox, ListChecks, PenSquare, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Post, PostStatus } from '@shared/types'
import { DraftCard } from '@/components/posts/DraftCard'
import { PostCard } from '@/components/posts/PostCard'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { EmptyState, PageHeader } from '@/components/ui/Misc'
import { fmt } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { useDrafts } from '@/store/drafts'
import { sortBySendAt, usePosts } from '@/store/posts'

type Tab = 'upcoming' | 'drafts' | 'published' | 'problems' | 'closed' | 'all'

const TAB_STATUSES: Record<Exclude<Tab, 'drafts'>, PostStatus[] | null> = {
  upcoming: ['scheduled', 'sending'],
  published: ['sent', 'partial'],
  problems: ['failed', 'partial', 'missed'],
  closed: ['deleted', 'cancelled'],
  all: null
}

function groupByDay(posts: Post[]): { day: Date; items: Post[] }[] {
  const groups: { day: Date; items: Post[] }[] = []
  for (const p of posts) {
    const d = new Date(p.sendAt)
    const last = groups.at(-1)
    if (last && isSameDay(last.day, d)) last.items.push(p)
    else groups.push({ day: d, items: [p] })
  }
  return groups
}

export function QueuePage() {
  const byId = usePosts((s) => s.byId)
  const navigate = useApp((s) => s.navigate)
  const focusId = useApp((s) => s.params.focusPostId)
  const initialTab = useApp((s) => s.params.queueTab)
  const drafts = useDrafts((s) => s.list)
  const loadDrafts = useDrafts((s) => s.load)
  const chats = useChats((s) => s.list)
  const [tab, setTab] = useState<Tab>(initialTab ?? 'upcoming')

  useEffect(() => {
    void loadDrafts().catch(() => undefined)
  }, [loadDrafts])
  const [q, setQ] = useState('')
  const [highlight, setHighlight] = useState<number | undefined>(focusId)

  useEffect(() => {
    if (!focusId) return
    const p = byId[focusId]
    if (p) {
      const t =
        (Object.keys(TAB_STATUSES) as (keyof typeof TAB_STATUSES)[]).find((k) => TAB_STATUSES[k]?.includes(p.status)) ?? 'all'
      setTab(t)
    }
    setHighlight(focusId)
    const timer = setTimeout(() => {
      document.getElementById(`post-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 250)
    const clear = setTimeout(() => setHighlight(undefined), 3500)
    return () => {
      clearTimeout(timer)
      clearTimeout(clear)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId])

  const all = useMemo(() => Object.values(byId), [byId])
  const counts = useMemo(() => {
    const c = { drafts: drafts.length } as Record<Tab, number>
    for (const t of Object.keys(TAB_STATUSES) as (keyof typeof TAB_STATUSES)[]) {
      const st = TAB_STATUSES[t]
      c[t] = st ? all.filter((p) => st.includes(p.status)).length : all.length
    }
    return c
  }, [all, drafts.length])

  const draftList = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return drafts
    return drafts.filter(
      (d) =>
        snippet(d.source, 100_000).toLowerCase().includes(term) ||
        (d.note ?? '').toLowerCase().includes(term) ||
        d.targets.some((id) => chats.find((c) => c.id === id)?.title.toLowerCase().includes(term))
    )
  }, [drafts, q, chats])

  const list = useMemo(() => {
    if (tab === 'drafts') return []
    const st = TAB_STATUSES[tab]
    const term = q.trim().toLowerCase()
    const filtered = all.filter(
      (p) =>
        (!st || st.includes(p.status)) &&
        (!term ||
          p.source.toLowerCase().includes(term) ||
          (p.note ?? '').toLowerCase().includes(term) ||
          p.targets.some((t) => t.chatTitle.toLowerCase().includes(term)) ||
          String(p.id) === term.replace('#', ''))
    )
    return sortBySendAt(filtered, tab === 'upcoming' ? 'asc' : 'desc')
  }, [all, tab, q])

  const groups = useMemo(() => groupByDay(list), [list])

  return (
    <div className="page">
      <PageHeader
        icon={<ListChecks size={22} />}
        title="Postagens"
        subtitle="Acompanhe, edite e gerencie tudo o que foi e será publicado."
        actions={
          <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
            Novo post
          </Button>
        }
      />

      <div className="toolbar">
        <Segmented
          layoutId="queue-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: 'Na fila', count: counts.upcoming },
            { value: 'drafts', label: 'Rascunhos', count: counts.drafts },
            { value: 'published', label: 'Publicados', count: counts.published },
            { value: 'problems', label: 'Atenção', count: counts.problems },
            { value: 'closed', label: 'Encerrados', count: counts.closed },
            { value: 'all', label: 'Todos' }
          ]}
        />
        <div className="grow" />
        <div className="search">
          <Search size={15} />
          <input placeholder={tab === 'drafts' ? 'Buscar nos rascunhos' : 'Buscar texto, canal ou #id'} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && (
            <button onClick={() => setQ('')} aria-label="Limpar busca">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {tab === 'drafts' ? (
        draftList.length === 0 ? (
          <EmptyState
            icon={<FilePen size={26} />}
            title={q ? 'Nenhum rascunho encontrado' : 'Nenhum rascunho'}
            description={
              q
                ? 'Tente outro termo de busca.'
                : 'Tudo o que você escreve no compositor é salvo aqui automaticamente, mesmo se o app fechar. Continue de onde parou quando quiser.'
            }
            action={
              !q ? (
                <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
                  Escrever um post
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="post-list draft-list">
            <p className="draft-list__hint">
              <FilePen size={14} /> Salvos automaticamente neste computador, do mais recente para o mais antigo. Clique em
              “Continuar” para retomar.
            </p>
            <AnimatePresence initial={false}>
              {draftList.map((d) => (
                <DraftCard key={d.id} draft={d} />
              ))}
            </AnimatePresence>
          </div>
        )
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Inbox size={26} />}
          title={q ? 'Nada encontrado' : 'Nada por aqui'}
          description={q ? 'Tente outro termo de busca.' : 'Quando houver posts nesta categoria, eles aparecem aqui.'}
          action={
            !q && tab === 'upcoming' ? (
              <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
                Agendar um post
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="day-groups">
          <AnimatePresence initial={false}>
            {groups.map((g) => (
              <motion.section key={g.day.toDateString()} layout className="day-group" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <h4 className="day-group__title">
                  <span>{fmt(g.day, "EEEE, d 'de' MMMM")}</span>
                  <span className="day-group__count">{g.items.length}</span>
                </h4>
                <div className="post-list">
                  <AnimatePresence initial={false}>
                    {g.items.map((p) => (
                      <div key={p.id} id={`post-${p.id}`}>
                        <PostCard post={p} highlight={highlight === p.id} />
                      </div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.section>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
