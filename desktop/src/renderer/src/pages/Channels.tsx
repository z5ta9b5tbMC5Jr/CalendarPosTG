/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { motion } from 'motion/react'
import { Megaphone, PenSquare, Radio, RefreshCw, Search, Star, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { KIND_LABEL } from '@/components/composer/TargetPicker'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { EmptyState, PageHeader } from '@/components/ui/Misc'
import { compactNumber } from '@/lib/format'
import { errorMessage } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { usePosts } from '@/store/posts'
import { toast } from '@/store/toasts'

type Filter = 'all' | 'channel' | 'group' | 'fav'

export function ChannelsPage() {
  const chats = useChats((s) => s.list)
  const refreshing = useChats((s) => s.refreshing)
  const load = useChats((s) => s.load)
  const setFavorite = useChats((s) => s.setFavorite)
  const byId = usePosts((s) => s.byId)
  const navigate = useApp((s) => s.navigate)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')

  const scheduledByChat = useMemo(() => {
    const m = new Map<number, number>()
    for (const p of Object.values(byId)) {
      if (p.status !== 'scheduled') continue
      for (const t of p.targets) m.set(t.chatId, (m.get(t.chatId) ?? 0) + 1)
    }
    return m
  }, [byId])

  const list = chats.filter((c) => {
    if (filter === 'channel' && c.kind !== 'channel') return false
    if (filter === 'group' && !(c.kind === 'group' || c.kind === 'megagroup')) return false
    if (filter === 'fav' && !c.favorite) return false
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
      <div className="toolbar">
        <Segmented
          layoutId="chat-filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Todos', count: chats.length },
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
          title={chats.length ? 'Nenhum resultado' : 'Nenhum canal encontrado'}
          description={chats.length ? 'Ajuste o filtro ou a busca.' : 'Você precisa ser admin com permissão de postar em canais, ou membro de grupos.'}
          action={!chats.length ? <Button onClick={() => void refresh()}>Sincronizar agora</Button> : undefined}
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
                          targets: [{ id: 0, chatId: c.id, chatTitle: c.title, status: 'pending', messageIds: [], error: null, sentAt: null, deletedAt: null }]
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
    </div>
  )
}
