/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarClock, Crown, FolderPen, FolderPlus, Folders, Link2, Megaphone, PenSquare, Radio, RefreshCw, Search, Send, Star, Users } from 'lucide-react'
import { type CSSProperties, useEffect, useMemo, useState } from 'react'
import type { Chat, Folder } from '@shared/types'
import { ChatScheduleModal } from '@/components/chats/ChatScheduleModal'
import { ChatSortMenu, loadSort, sortChats, type ChatSortKey } from '@/components/chats/ChatSort'
import { TopicSelect } from '@/components/composer/TopicSelect'
import { FolderEditor } from '@/components/folders/FolderEditor'
import { FolderMenu } from '@/components/folders/FolderMenu'
import { KIND_LABEL } from '@/components/composer/TargetPicker'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { EmptyState, PageHeader } from '@/components/ui/Misc'
import { compactNumber, friendlyDateTime } from '@/lib/format'
import { errorMessage } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { FOLDER_COLORS, useFolders } from '@/store/folders'
import { usePosts } from '@/store/posts'
import { toast } from '@/store/toasts'
import { t, tn } from '@shared/i18n'

type Filter = 'all' | 'mine' | 'channel' | 'group' | 'fav'

export function ChannelsPage() {
  const chats = useChats((s) => s.list)
  const refreshing = useChats((s) => s.refreshing)
  const load = useChats((s) => s.load)
  const setFavorite = useChats((s) => s.setFavorite)
  const setDefaultTopic = useChats((s) => s.setDefaultTopic)
  const byId = usePosts((s) => s.byId)
  const stats = useChats((s) => s.stats)
  const loadStats = useChats((s) => s.loadStats)
  const navigate = useApp((s) => s.navigate)
  const [sort, setSort] = useState<ChatSortKey>(loadSort)
  const [onlyQueued, setOnlyQueued] = useState(false)
  const [scheduleOf, setScheduleOf] = useState<Chat | null>(null)

  // Números por destino: recarrega quando as postagens mudam (agendou, enviou, cancelou…)
  useEffect(() => {
    const id = setTimeout(() => void loadStats().catch(() => undefined), 250)
    return () => clearTimeout(id)
  }, [byId, loadStats])
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const folders = useFolders((s) => s.list)
  const [folderId, setFolderId] = useState<number | null>(null)
  const [editor, setEditor] = useState<{ folder: Folder | null; chats: number[] } | null>(null)
  const activeFolder = folders.find((f) => f.id === folderId) ?? null
  const known = useMemo(() => new Set(chats.map((c) => c.id)), [chats])
  /** Só os chats da pasta que ainda existem na conta */
  const liveIds = (f: Folder): number[] => f.chatIds.filter((id) => known.has(id))

  /** Na fila de cada destino (só destinos ainda pendentes) */
  const queued = (id: number): number => stats[id]?.scheduled ?? 0

  // Escopo: a pasta aberta ou todas as conversas. Os contadores das abas contam só esse escopo.
  const scope = useMemo(() => {
    if (!activeFolder) return chats
    const ids = new Set(activeFolder.chatIds)
    return chats.filter((c) => ids.has(c.id))
  }, [chats, activeFolder])
  const matches = (c: Chat, f: Filter): boolean =>
    f === 'all' ||
    (f === 'channel' && c.kind === 'channel') ||
    (f === 'group' && (c.kind === 'group' || c.kind === 'megagroup')) ||
    (f === 'fav' && c.favorite) ||
    (f === 'mine' && c.owner)
  const counts = useMemo(() => {
    const n: Record<Filter, number> = { all: scope.length, mine: 0, channel: 0, group: 0, fav: 0 }
    for (const c of scope) for (const f of ['mine', 'channel', 'group', 'fav'] as const) if (matches(c, f)) n[f]++
    return n
  }, [scope])

  const queuedInScope = scope.filter((c) => queued(c.id) > 0).length
  const term = q.trim().toLowerCase()
  const list = sortChats(
    scope.filter((c) => {
      if (!matches(c, filter)) return false
      if (onlyQueued && queued(c.id) === 0) return false
      return !term || c.title.toLowerCase().includes(term) || (c.username ?? '').toLowerCase().includes(term)
    }),
    sort,
    stats
  )

  const postHere = (c: Chat): void =>
    navigate('composer', {
      composer: {
        template: {
          id: 0,
          source: '',
          html: '',
          options: { silent: false, disablePreview: false, pin: false },
          note: null,
          sendAt: new Date().toISOString(),
          deleteAt: null,
          status: 'scheduled',
          createdAt: '',
          updatedAt: '',
          media: [],
          targets: [{ id: 0, chatId: c.id, chatTitle: c.title, status: 'pending', messageIds: [], error: null, sentAt: null, deletedAt: null, sendAt: null, deleteAt: null, topicId: c.defaultTopicId, topicTitle: c.defaultTopicTitle }]
        }
      }
    })

  const refresh = async (): Promise<void> => {
    try {
      await load(true)
      toast.success(t('Lista atualizada'), t('Canais e grupos sincronizados com o Telegram.'))
    } catch (err) {
      toast.error(t('Falha ao atualizar'), errorMessage(err))
    }
  }

  return (
    <div className="page">
      <PageHeader
        icon={<Radio size={22} />}
        title={t('Canais e grupos')}
        subtitle={t('Somente chats onde sua conta pode publicar aparecem aqui.')}
        actions={
          <Button icon={<RefreshCw size={15} className={refreshing ? 'spin' : undefined} />} onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? t('Sincronizando…') : t('Sincronizar')}
          </Button>
        }
      />
      <div className="folder-bar">
        <button type="button" className={clsx('folder-tab', folderId === null && 'is-active')} onClick={() => setFolderId(null)}>
          <Folders size={14} /> {t('Todas as conversas')}
        </button>
        {folders.map((f) => (
          <button
            key={f.id}
            type="button"
            className={clsx('folder-tab', folderId === f.id && 'is-active')}
            style={{ '--folder': FOLDER_COLORS[f.color] } as CSSProperties}
            onClick={() => setFolderId(folderId === f.id ? null : f.id)}
            onDoubleClick={() => setEditor({ folder: f, chats: [] })}
            title={t('Clique para filtrar · duplo clique para editar')}
          >
            <span className="folder-dot" />
            {f.emoji && <span>{f.emoji}</span>}
            <span className="truncate">{f.name}</span>
            {f.shareKey && <Link2 size={12} className="folder-tab__shared" aria-label={t('Compartilhada com outras contas')} />}
            <span className="folder-tab__count">{liveIds(f).length}</span>
          </button>
        ))}
        <button type="button" className="folder-tab folder-tab--new" onClick={() => setEditor({ folder: null, chats: [] })}>
          <FolderPlus size={14} /> {t('Nova pasta')}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {activeFolder && (
          <motion.div
            key={activeFolder.id}
            className="folder-banner"
            style={{ '--folder': FOLDER_COLORS[activeFolder.color] } as CSSProperties}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="folder-banner__inner">
              <span className="folder-banner__icon">{activeFolder.emoji ?? <Folders size={18} />}</span>
              <div className="grow">
                <b>{activeFolder.name}</b>
                <p className="muted">
                  {tn(liveIds(activeFolder).length, '{n} canal/grupo · publique em todos de uma vez', '{n} canais/grupos · publique em todos de uma vez')}
                </p>
              </div>
              <Button variant="ghost" size="sm" icon={<FolderPen size={14} />} onClick={() => setEditor({ folder: activeFolder, chats: [] })}>
                {t('Editar')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Send size={14} />}
                disabled={!liveIds(activeFolder).length}
                onClick={() => navigate('composer', { composer: { targets: liveIds(activeFolder) } })}
              >
                {t('Postar na pasta')}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="toolbar">
        <Segmented
          layoutId="chat-filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('Todos'), count: counts.all },
            { value: 'mine', label: t('Meus'), icon: <Crown size={14} />, count: counts.mine || undefined },
            { value: 'channel', label: t('Canais'), icon: <Megaphone size={14} />, count: counts.channel || undefined },
            { value: 'group', label: t('Grupos'), icon: <Users size={14} />, count: counts.group || undefined },
            { value: 'fav', label: t('Favoritos'), icon: <Star size={14} />, count: counts.fav || undefined }
          ]}
        />
        <div className="grow" />
        <div className="search">
          <Search size={15} />
          <input placeholder={t('Buscar…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="toolbar chat-subbar">
        <button
          type="button"
          className={clsx('chip chat-queued-toggle', onlyQueued && 'is-active')}
          aria-pressed={onlyQueued}
          onClick={() => setOnlyQueued((v) => !v)}
          title={t('Mostrar só os destinos com postagem agendada')}
        >
          <CalendarClock size={13} /> {t('Com agendamento')}
          {queuedInScope > 0 && <span className="chip__count">{queuedInScope}</span>}
        </button>
        <ChatSortMenu value={sort} onChange={setSort} />
        <div className="grow" />
        <span className="chat-subbar__count">
          {tn(list.length, '{n} destino', '{n} destinos')}
        </span>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Radio size={26} />}
          title={activeFolder && !liveIds(activeFolder).length ? t('Pasta vazia') : chats.length ? t('Nenhum resultado') : t('Nenhum canal encontrado')}
          description={
            activeFolder && !liveIds(activeFolder).length
              ? t('Adicione canais e grupos a esta pasta para publicar em todos de uma vez.')
              : chats.length
                ? onlyQueued
                  ? t('Nenhum destino deste filtro tem postagem agendada.')
                  : filter === 'mine'
                  ? activeFolder
                    ? t('Nenhum canal ou grupo desta pasta foi criado por esta conta.')
                    : t('Nenhum canal ou grupo criado por esta conta. Se você criou algum agora, sincronize a lista.')
                  : t('Ajuste o filtro ou a busca.')
                : t('Você precisa ser admin com permissão de postar em canais, ou membro de grupos.')
          }
          action={
            activeFolder && !liveIds(activeFolder).length ? (
              <Button onClick={() => setEditor({ folder: activeFolder, chats: [] })}>{t('Escolher chats')}</Button>
            ) : !chats.length ? (
              <Button onClick={() => void refresh()}>{t('Sincronizar agora')}</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="chat-grid">
          {list.map((c, i) => {
            const pending = queued(c.id)
            const st = stats[c.id]
            return (
              <motion.div
                key={c.id}
                className="chat-card"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.02, 0.3) }}
              >
                <FolderMenu chat={c} onCreate={(id) => setEditor({ folder: null, chats: [id] })} />
                <IconButton
                  label={c.favorite ? t('Remover dos favoritos') : t('Favoritar')}
                  size="sm"
                  className={clsx('chat-card__fav', c.favorite && 'is-fav')}
                  onClick={() => void setFavorite(c.id, !c.favorite)}
                >
                  <Star size={15} fill={c.favorite ? 'currentColor' : 'none'} />
                </IconButton>
                <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={56} />
                <div className="chat-card__title truncate" title={c.title}>
                  {c.title}
                </div>
                <div className="chat-card__sub">
                  {t(KIND_LABEL[c.kind])}
                  {c.owner && (
                    <span className="chat-card__owner" title={t('Sua conta é dona deste chat')}>
                      <Crown size={11} /> {t('dono')}
                    </span>
                  )}
                  {c.forum && <span className="chat-card__forum">{t('tópicos')}</span>}
                  {c.username && <> · @{c.username}</>}
                </div>
                <div className="chat-card__stats">
                  {c.members != null && (
                    <span>
                      <Users size={12} /> {compactNumber(c.members)}
                    </span>
                  )}
                  {pending > 0 ? (
                    <button type="button" className="chat-card__queue is-accent" onClick={() => setScheduleOf(c)} title={t('Ver as postagens agendadas para este destino')}>
                      <CalendarClock size={12} /> {t('{n} na fila', { n: pending })}
                    </button>
                  ) : (
                    <span>{t('{n} na fila', { n: 0 })}</span>
                  )}
                  {(st?.published ?? 0) > 0 && (
                    <span title={st?.lastSentAt ? t('Última publicação: {date}', { date: friendlyDateTime(st.lastSentAt) }) : undefined}>
                      <Send size={12} /> {tn(st!.published, '{count} publicada', '{count} publicadas', { count: compactNumber(st!.published) })}
                    </span>
                  )}
                </div>
                {st?.nextSendAt && pending > 0 && (
                  <button type="button" className="chat-card__next" onClick={() => setScheduleOf(c)}>
                    {t('Próximo: {date}', { date: friendlyDateTime(st.nextSendAt) })}
                  </button>
                )}
                {c.forum && (
                  <div className="chat-card__topic">
                    <span>{t('Tópico padrão')}</span>
                    <TopicSelect
                      compact
                      chatId={c.id}
                      value={c.defaultTopicId && c.defaultTopicTitle ? { id: c.defaultTopicId, title: c.defaultTopicTitle } : null}
                      placeholder={t('Escolher no post')}
                      clearLabel={t('Nenhum: escolher a cada post')}
                      onChange={(topic) =>
                        void setDefaultTopic(c.id, topic)
                          .then(() => toast.success(topic ? t('Tópico padrão salvo') : t('Tópico padrão removido'), topic ? `${c.title} › ${topic.title}` : c.title))
                          .catch((err) => toast.error(t('Não foi possível salvar'), errorMessage(err)))
                      }
                    />
                  </div>
                )}
                <Button
                  size="sm"
                  variant="soft"
                  block
                  icon={<PenSquare size={14} />}
                  onClick={() => postHere(c)}
                >
                  {t('Postar aqui')}
                </Button>
              </motion.div>
            )
          })}
        </div>
      )}

      <ChatScheduleModal chat={scheduleOf} onClose={() => setScheduleOf(null)} onPostHere={(c) => postHere(c)} />

      <FolderEditor
        open={!!editor}
        folder={editor?.folder}
        initialChats={editor?.chats}
        onClose={() => setEditor(null)}
        onSaved={(f) => {
          if (!editor?.folder) setFolderId(f.id)
        }}
      />
    </div>
  )
}
