/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Crown, FolderPen, FolderPlus, Folders, Megaphone, PenSquare, Radio, RefreshCw, Search, Send, Star, Users } from 'lucide-react'
import { type CSSProperties, useMemo, useState } from 'react'
import type { Folder } from '@shared/types'
import { TopicSelect } from '@/components/composer/TopicSelect'
import { FolderEditor } from '@/components/folders/FolderEditor'
import { FolderMenu } from '@/components/folders/FolderMenu'
import { KIND_LABEL } from '@/components/composer/TargetPicker'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { EmptyState, PageHeader } from '@/components/ui/Misc'
import { compactNumber } from '@/lib/format'
import { errorMessage } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { FOLDER_COLORS, useFolders } from '@/store/folders'
import { usePosts } from '@/store/posts'
import { toast } from '@/store/toasts'

type Filter = 'all' | 'mine' | 'channel' | 'group' | 'fav'

export function ChannelsPage() {
  const chats = useChats((s) => s.list)
  const refreshing = useChats((s) => s.refreshing)
  const load = useChats((s) => s.load)
  const setFavorite = useChats((s) => s.setFavorite)
  const setDefaultTopic = useChats((s) => s.setDefaultTopic)
  const byId = usePosts((s) => s.byId)
  const navigate = useApp((s) => s.navigate)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const folders = useFolders((s) => s.list)
  const [folderId, setFolderId] = useState<number | null>(null)
  const [editor, setEditor] = useState<{ folder: Folder | null; chats: number[] } | null>(null)
  const activeFolder = folders.find((f) => f.id === folderId) ?? null
  const known = useMemo(() => new Set(chats.map((c) => c.id)), [chats])
  /** Só os chats da pasta que ainda existem na conta */
  const liveIds = (f: Folder): number[] => f.chatIds.filter((id) => known.has(id))

  const scheduledByChat = useMemo(() => {
    const m = new Map<number, number>()
    for (const p of Object.values(byId)) {
      if (p.status !== 'scheduled') continue
      for (const t of p.targets) m.set(t.chatId, (m.get(t.chatId) ?? 0) + 1)
    }
    return m
  }, [byId])

  const list = chats.filter((c) => {
    if (activeFolder && !activeFolder.chatIds.includes(c.id)) return false
    if (filter === 'channel' && c.kind !== 'channel') return false
    if (filter === 'group' && !(c.kind === 'group' || c.kind === 'megagroup')) return false
    if (filter === 'fav' && !c.favorite) return false
    if (filter === 'mine' && !c.owner) return false
    const term = q.trim().toLowerCase()
    return !term || c.title.toLowerCase().includes(term) || (c.username ?? '').toLowerCase().includes(term)
  })

  const refresh = async (): Promise<void> => {
    try {
      await load(true)
      toast.success('Lista atualizada', 'Canais e grupos sincronizados com o Telegram.')
    } catch (err) {
      toast.error('Falha ao atualizar', errorMessage(err))
    }
  }

  return (
    <div className="page">
      <PageHeader
        icon={<Radio size={22} />}
        title="Canais e grupos"
        subtitle="Somente chats onde sua conta pode publicar aparecem aqui."
        actions={
          <Button icon={<RefreshCw size={15} className={refreshing ? 'spin' : undefined} />} onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? 'Sincronizando…' : 'Sincronizar'}
          </Button>
        }
      />
      <div className="folder-bar">
        <button type="button" className={clsx('folder-tab', folderId === null && 'is-active')} onClick={() => setFolderId(null)}>
          <Folders size={14} /> Todas as conversas
        </button>
        {folders.map((f) => (
          <button
            key={f.id}
            type="button"
            className={clsx('folder-tab', folderId === f.id && 'is-active')}
            style={{ '--folder': FOLDER_COLORS[f.color] } as CSSProperties}
            onClick={() => setFolderId(folderId === f.id ? null : f.id)}
            onDoubleClick={() => setEditor({ folder: f, chats: [] })}
            title="Clique para filtrar · duplo clique para editar"
          >
            <span className="folder-dot" />
            {f.emoji && <span>{f.emoji}</span>}
            <span className="truncate">{f.name}</span>
            <span className="folder-tab__count">{liveIds(f).length}</span>
          </button>
        ))}
        <button type="button" className="folder-tab folder-tab--new" onClick={() => setEditor({ folder: null, chats: [] })}>
          <FolderPlus size={14} /> Nova pasta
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
                  {liveIds(activeFolder).length} canal(is)/grupo(s) · publique em todos de uma vez
                </p>
              </div>
              <Button variant="ghost" size="sm" icon={<FolderPen size={14} />} onClick={() => setEditor({ folder: activeFolder, chats: [] })}>
                Editar
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Send size={14} />}
                disabled={!liveIds(activeFolder).length}
                onClick={() => navigate('composer', { composer: { targets: liveIds(activeFolder) } })}
              >
                Postar na pasta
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
            { value: 'all', label: 'Todos', count: chats.length },
            { value: 'mine', label: 'Meus', icon: <Crown size={14} />, count: chats.filter((c) => c.owner).length || undefined },
            { value: 'channel', label: 'Canais', icon: <Megaphone size={14} /> },
            { value: 'group', label: 'Grupos', icon: <Users size={14} /> },
            { value: 'fav', label: 'Favoritos', icon: <Star size={14} /> }
          ]}
        />
        <div className="grow" />
        <div className="search">
          <Search size={15} />
          <input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Radio size={26} />}
          title={activeFolder && !liveIds(activeFolder).length ? 'Pasta vazia' : chats.length ? 'Nenhum resultado' : 'Nenhum canal encontrado'}
          description={
            activeFolder && !liveIds(activeFolder).length
              ? 'Adicione canais e grupos a esta pasta para publicar em todos de uma vez.'
              : chats.length
                ? filter === 'mine'
                  ? 'Nenhum canal ou grupo criado por esta conta. Se você criou algum agora, sincronize a lista.'
                  : 'Ajuste o filtro ou a busca.'
                : 'Você precisa ser admin com permissão de postar em canais, ou membro de grupos.'
          }
          action={
            activeFolder && !liveIds(activeFolder).length ? (
              <Button onClick={() => setEditor({ folder: activeFolder, chats: [] })}>Escolher chats</Button>
            ) : !chats.length ? (
              <Button onClick={() => void refresh()}>Sincronizar agora</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="chat-grid">
          {list.map((c, i) => {
            const pending = scheduledByChat.get(c.id) ?? 0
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
                  label={c.favorite ? 'Remover dos favoritos' : 'Favoritar'}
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
                  {KIND_LABEL[c.kind]}
                  {c.owner && (
                    <span className="chat-card__owner" title="Sua conta é dona deste chat">
                      <Crown size={11} /> dono
                    </span>
                  )}
                  {c.forum && <span className="chat-card__forum">tópicos</span>}
                  {c.username && <> · @{c.username}</>}
                </div>
                <div className="chat-card__stats">
                  {c.members != null && (
                    <span>
                      <Users size={12} /> {compactNumber(c.members)}
                    </span>
                  )}
                  <span className={clsx(pending > 0 && 'is-accent')}>{pending} na fila</span>
                </div>
                {c.forum && (
                  <div className="chat-card__topic">
                    <span>Tópico padrão</span>
                    <TopicSelect
                      compact
                      chatId={c.id}
                      value={c.defaultTopicId && c.defaultTopicTitle ? { id: c.defaultTopicId, title: c.defaultTopicTitle } : null}
                      placeholder="Escolher no post"
                      clearLabel="Nenhum: escolher a cada post"
                      onChange={(t) =>
                        void setDefaultTopic(c.id, t)
                          .then(() => toast.success(t ? 'Tópico padrão salvo' : 'Tópico padrão removido', t ? `${c.title} › ${t.title}` : c.title))
                          .catch((err) => toast.error('Não foi possível salvar', errorMessage(err)))
                      }
                    />
                  </div>
                )}
                <Button
                  size="sm"
                  variant="soft"
                  block
                  icon={<PenSquare size={14} />}
                  onClick={() =>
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
                  }
                >
                  Postar aqui
                </Button>
              </motion.div>
            )
          })}
        </div>
      )}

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
