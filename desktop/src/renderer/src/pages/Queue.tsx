/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { isSameDay } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { CheckSquare, FilePen, Inbox, ListChecks, PenSquare, Search, Star, X } from 'lucide-react'
import clsx from 'clsx'
import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Post, PostStatus } from '@shared/types'
import { BulkBar } from '@/components/posts/BulkBar'
import { DraftCard } from '@/components/posts/DraftCard'
import { SelectCheck } from '@/components/posts/SelectCheck'
import { TemplateCard } from '@/components/templates/TemplateCard'
import { PostCard } from '@/components/posts/PostCard'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { EmptyState, PageHeader } from '@/components/ui/Misc'
import { getLang, t } from '@shared/i18n'
import { fmt } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { useDrafts } from '@/store/drafts'
import { useTemplates } from '@/store/templates'
import { sortBySendAt, usePosts } from '@/store/posts'

type Tab = 'upcoming' | 'drafts' | 'templates' | 'published' | 'problems' | 'closed' | 'all'

const TAB_STATUSES: Record<Exclude<Tab, 'drafts' | 'templates'>, PostStatus[] | null> = {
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
  const templates = useTemplates((s) => s.list)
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
      const found =
        (Object.keys(TAB_STATUSES) as (keyof typeof TAB_STATUSES)[]).find((k) => TAB_STATUSES[k]?.includes(p.status)) ?? 'all'
      setTab(found)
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
    const c = { drafts: drafts.length, templates: templates.length } as Record<Tab, number>
    for (const k of Object.keys(TAB_STATUSES) as (keyof typeof TAB_STATUSES)[]) {
      const st = TAB_STATUSES[k]
      c[k] = st ? all.filter((p) => st.includes(p.status)).length : all.length
    }
    return c
  }, [all, drafts.length, templates.length])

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

  const templateList = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return templates
    return templates.filter((tpl) => tpl.name.toLowerCase().includes(term) || snippet(tpl.source, 100_000).toLowerCase().includes(term))
  }, [templates, q])

  const list = useMemo(() => {
    if (tab === 'drafts' || tab === 'templates') return []
    const st = TAB_STATUSES[tab]
    const term = q.trim().toLowerCase()
    const filtered = all.filter(
      (p) =>
        (!st || st.includes(p.status)) &&
        (!term ||
          p.source.toLowerCase().includes(term) ||
          (p.note ?? '').toLowerCase().includes(term) ||
          p.targets.some((x) => x.chatTitle.toLowerCase().includes(term)) ||
          String(p.id) === term.replace('#', ''))
    )
    return sortBySendAt(filtered, tab === 'upcoming' ? 'asc' : 'desc')
  }, [all, tab, q])

  const groups = useMemo(() => groupByDay(list), [list])

  // ------------------------------------------------------------ seleção em lote
  const [selecting, setSelecting] = useState(false)
  const [sel, setSel] = useState<Set<number>>(new Set())
  const anchor = useRef<number | null>(null)
  const visibleIds = useMemo(
    () => (tab === 'drafts' ? draftList.map((d) => d.id) : tab === 'templates' ? [] : list.map((p) => p.id)),
    [tab, draftList, list]
  )
  const selectedIds = visibleIds.filter((id) => sel.has(id))

  useEffect(() => {
    setSel(new Set())
    anchor.current = null
  }, [tab])

  const exitSelecting = useCallback(() => {
    setSelecting(false)
    setSel(new Set())
    anchor.current = null
  }, [])

  /** Clique marca/desmarca; Shift+clique marca o intervalo desde o último clicado */
  const toggle = (id: number, e?: MouseEvent): void => {
    const from = e?.shiftKey ? anchor.current : null // lido antes: o setState roda depois
    anchor.current = id
    setSel((prev) => {
      const next = new Set(prev)
      if (from !== null) {
        const a = visibleIds.indexOf(from)
        const b = visibleIds.indexOf(id)
        if (a >= 0 && b >= 0) {
          const on = !prev.has(id)
          for (const x of visibleIds.slice(Math.min(a, b), Math.max(a, b) + 1)) {
            if (on) next.add(x)
            else next.delete(x)
          }
          return next
        }
      }
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const toggleMany = (ids: number[]): void =>
    setSel((prev) => {
      const next = new Set(prev)
      const all = ids.every((x) => next.has(x))
      for (const x of ids) {
        if (all) next.delete(x)
        else next.add(x)
      }
      return next
    })

  useEffect(() => {
    if (!selecting) return
    const onKey = (e: KeyboardEvent): void => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
      if (e.key === 'Escape' && !document.querySelector('.modal-backdrop, .modal')) exitSelecting()
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !typing) {
        e.preventDefault()
        setSel(new Set(visibleIds))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selecting, visibleIds, exitSelecting])

  return (
    <div className={clsx('page', selectedIds.length > 0 && 'has-bulk')}>
      <PageHeader
        icon={<ListChecks size={22} />}
        title={t('Postagens')}
        subtitle={t('Acompanhe, edite e gerencie tudo o que foi e será publicado.')}
        actions={
          <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
            {t('Novo post')}
          </Button>
        }
      />

      <div className="toolbar">
        <Segmented
          layoutId="queue-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: t('Na fila'), count: counts.upcoming },
            { value: 'drafts', label: t('Rascunhos'), count: counts.drafts },
            { value: 'templates', label: t('Modelos'), icon: <Star size={13} />, count: counts.templates },
            { value: 'published', label: t('Publicados'), count: counts.published },
            { value: 'problems', label: t('Atenção'), count: counts.problems },
            { value: 'closed', label: t('Encerrados'), count: counts.closed },
            { value: 'all', label: t('Todos') }
          ]}
        />
        <div className="grow" />
        <Button
          variant={selecting ? 'soft' : 'ghost'}
          icon={<CheckSquare size={15} />}
          disabled={!selecting && visibleIds.length === 0}
          onClick={() => (selecting ? exitSelecting() : setSelecting(true))}
          title={t('Selecionar vários (Ctrl+A marca todos, Shift+clique marca um intervalo)')}
        >
          {selecting ? t('Concluir seleção') : t('Selecionar')}
        </Button>
        <div className="search">
          <Search size={15} />
          <input placeholder={tab === 'drafts' ? t('Buscar nos rascunhos') : tab === 'templates' ? t('Buscar nos modelos') : t('Buscar texto, canal ou #id')} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && (
            <button onClick={() => setQ('')} aria-label={t('Limpar busca')}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {tab === 'templates' ? (
        templateList.length === 0 ? (
          <EmptyState
            icon={<Star size={26} />}
            title={q ? t('Nenhum modelo encontrado') : t('Nenhum modelo ainda')}
            description={
              q
                ? t('Tente outro termo de busca.')
                : t('Salve anúncios e posts que você repete (texto + imagens) como modelo: no menu “⋯” de qualquer post ou rascunho, ou pelo botão “Salvar como modelo” no compositor.')
            }
          />
        ) : (
          <div className="post-list">
            <p className="draft-list__hint">
              <Star size={14} /> {t('Clique em “Usar modelo” para abrir um post novo já preenchido. O modelo nunca é alterado ao publicar.')}
            </p>
            <AnimatePresence initial={false}>
              {templateList.map((tpl) => (
                <TemplateCard key={tpl.id} template={tpl} />
              ))}
            </AnimatePresence>
          </div>
        )
      ) : tab === 'drafts' ? (
        draftList.length === 0 ? (
          <EmptyState
            icon={<FilePen size={26} />}
            title={q ? t('Nenhum rascunho encontrado') : t('Nenhum rascunho')}
            description={
              q
                ? t('Tente outro termo de busca.')
                : t('Tudo o que você escreve no compositor é salvo aqui automaticamente, mesmo se o app fechar. Continue de onde parou quando quiser.')
            }
            action={
              !q ? (
                <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
                  {t('Escrever um post')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="post-list draft-list">
            <p className="draft-list__hint">
              <FilePen size={14} />{' '}
              {t('Salvos automaticamente neste computador, do mais recente para o mais antigo. Clique em “Continuar” para retomar.')}
            </p>
            <AnimatePresence initial={false}>
              {draftList.map((d) => (
                <DraftCard key={d.id} draft={d} selecting={selecting} selected={sel.has(d.id)} onSelect={(e) => toggle(d.id, e)} />
              ))}
            </AnimatePresence>
          </div>
        )
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Inbox size={26} />}
          title={q ? t('Nada encontrado') : t('Nada por aqui')}
          description={q ? t('Tente outro termo de busca.') : t('Quando houver posts nesta categoria, eles aparecem aqui.')}
          action={
            !q && tab === 'upcoming' ? (
              <Button variant="primary" icon={<PenSquare size={15} />} onClick={() => navigate('composer')}>
                {t('Agendar um post')}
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
                  {selecting && (
                    <SelectCheck
                      label={t('Selecionar o dia')}
                      checked={g.items.every((p) => sel.has(p.id))}
                      partial={g.items.some((p) => sel.has(p.id)) && !g.items.every((p) => sel.has(p.id))}
                      onClick={() => toggleMany(g.items.map((p) => p.id))}
                    />
                  )}
                  <span>{fmt(g.day, getLang() === 'en' ? 'EEEE, MMMM d' : "EEEE, d 'de' MMMM")}</span>
                  <span className="day-group__count">{g.items.length}</span>
                </h4>
                <div className="post-list">
                  <AnimatePresence initial={false}>
                    {g.items.map((p) => (
                      <div key={p.id} id={`post-${p.id}`}>
                        <PostCard
                          post={p}
                          highlight={highlight === p.id}
                          selecting={selecting}
                          selected={sel.has(p.id)}
                          onSelect={(e) => toggle(p.id, e)}
                        />
                      </div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.section>
            ))}
          </AnimatePresence>
        </div>
      )}

      <BulkBar
        posts={tab === 'drafts' ? [] : list.filter((p) => sel.has(p.id))}
        drafts={tab === 'drafts' ? draftList.filter((d) => sel.has(d.id)) : []}
        total={visibleIds.length}
        onSelectAll={() => setSel(new Set(visibleIds))}
        onClear={() => setSel(new Set())}
        onDone={(ids) =>
          setSel((prev) => {
            const next = new Set(prev)
            for (const id of ids) next.delete(id)
            return next
          })
        }
      />
    </div>
  )
}
