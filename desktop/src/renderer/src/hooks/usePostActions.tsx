/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { Ban, Copy, Pencil, RotateCcw, Send, Star, Trash2, TimerOff, Eraser } from 'lucide-react'
import { BarChart3 } from 'lucide-react'
import { hasStats, usePostStats } from '@/components/analytics/PostStatsHost'
import type { Post } from '@shared/types'
import type { MenuItem } from '@/components/ui/Popover'
import { friendlyDateTime } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { errorMessage, rpc } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { confirm } from '@/store/confirm'
import { usePosts } from '@/store/posts'
import { suggestName, useTemplates } from '@/store/templates'
import { toast } from '@/store/toasts'

function PostSummary({ post, extra }: { post: Post; extra?: string }) {
  return (
    <div className="summary">
      <div className="summary__quote">{snippet(post.source, 220) || (post.media.length ? `🖼️ ${post.media.length} imagem(ns)` : '—')}</div>
      <dl className="summary__grid">
        <dt>Destinos</dt>
        <dd>{post.targets.map((t) => t.chatTitle).join(', ')}</dd>
        <dt>Publicação</dt>
        <dd>{friendlyDateTime(post.sendAt)}</dd>
        {post.deleteAt && (
          <>
            <dt>Exclusão</dt>
            <dd>{friendlyDateTime(post.deleteAt)}</dd>
          </>
        )}
      </dl>
      {extra && <p className="summary__note">{extra}</p>}
    </div>
  )
}

async function run(action: () => Promise<Post | { id: number }>, success: string): Promise<void> {
  try {
    const res = await action()
    if ('status' in res) usePosts.getState().upsert(res as Post)
    else usePosts.getState().remove(res.id)
    toast.success(success)
  } catch (err) {
    toast.error('Não foi possível concluir', errorMessage(err))
  }
}

export function usePostActions() {
  const navigate = useApp((s) => s.navigate)

  const edit = (post: Post): void => navigate('composer', { composer: { editId: post.id } })

  const duplicate = async (post: Post): Promise<void> => {
    try {
      const media = post.media.length ? await rpc('media.clone', { ids: post.media.map((m) => m.id) }) : []
      navigate('composer', { composer: { template: { ...post, media } } })
    } catch (err) {
      toast.error('Não foi possível duplicar', errorMessage(err))
    }
  }

  const sendNow = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: 'Publicar agora?',
      description: 'O post será enviado imediatamente para todos os destinos.',
      summary: <PostSummary post={post} />,
      checks: ['Revisei o conteúdo do post', 'Os destinos estão corretos'],
      confirmLabel: 'Publicar agora',
      icon: <Send size={22} />
    })
    if (ok) await run(() => rpc('posts.sendNow', { id: post.id }), 'Envio iniciado')
  }

  const retry = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: 'Tentar novamente?',
      description: 'Somente os destinos que falharam serão reenviados.',
      summary: <PostSummary post={post} />,
      confirmLabel: 'Reenviar',
      level: 'single'
    })
    if (ok) await run(() => rpc('posts.retry', { id: post.id }), 'Nova tentativa agendada')
  }

  const cancel = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: 'Cancelar agendamento?',
      description: 'O post não será publicado. Você poderá reagendá-lo depois editando.',
      summary: <PostSummary post={post} />,
      checks: ['Entendo que este post não será publicado'],
      confirmLabel: 'Cancelar post',
      danger: true
    })
    if (ok) await run(() => rpc('posts.cancel', { id: post.id }), 'Agendamento cancelado')
  }

  const deleteNow = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: 'Apagar do Telegram agora?',
      description: 'As mensagens serão removidas dos canais/grupos. Esta ação não pode ser desfeita.',
      summary: <PostSummary post={post} extra="As mensagens serão apagadas para todos os membros." />,
      checks: ['Entendo que a exclusão é permanente', 'Confirmo os chats de onde a mensagem será apagada'],
      confirmLabel: 'Apagar mensagens',
      danger: true,
      level: 'triple'
    })
    if (ok) await run(() => rpc('posts.deleteNow', { id: post.id }), 'Mensagens apagadas do Telegram')
  }

  const cancelDeletion = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: 'Remover exclusão automática?',
      description: 'O post permanecerá publicado indefinidamente.',
      confirmLabel: 'Manter publicado',
      level: 'single'
    })
    if (ok) await run(() => rpc('posts.cancelDeletion', { id: post.id }), 'Exclusão automática removida')
  }

  const remove = async (post: Post): Promise<void> => {
    const live = (post.status === 'sent' || post.status === 'partial') && post.deleteAt
    const ok = await confirm({
      title: 'Excluir registro do app?',
      description: live
        ? 'Atenção: a exclusão automática agendada deixará de acontecer. As mensagens já publicadas NÃO serão apagadas do Telegram.'
        : 'O registro e as imagens anexadas serão removidos deste computador. Mensagens já publicadas permanecem no Telegram.',
      summary: <PostSummary post={post} />,
      checks: ['Entendo que o registro será removido permanentemente'],
      confirmLabel: 'Excluir registro',
      danger: true
    })
    if (ok) await run(() => rpc('posts.remove', { id: post.id }), 'Registro excluído')
  }

  const saveAsTemplate = (post: Post): void =>
    useTemplates.getState().ask({
      suggestedName: suggestName(post.source),
      source: post.source,
      options: post.options,
      note: post.note,
      targets: post.targets.map((t) => t.chatId),
      topics: post.targets
        .filter((t) => t.topicId && t.topicTitle)
        .map((t) => ({ chatId: t.chatId, topicId: t.topicId as number, topicTitle: t.topicTitle as string })),
      mediaIds: post.media.map((m) => m.id)
    })

  const menuFor = (post: Post): (MenuItem | 'separator')[] => {
    const s = post.status
    const items: (MenuItem | 'separator')[] = []
    if (['scheduled', 'failed', 'cancelled', 'missed'].includes(s))
      items.push({ label: 'Editar', icon: <Pencil size={15} />, onSelect: () => edit(post) })
    items.push({ label: 'Duplicar', icon: <Copy size={15} />, onSelect: () => void duplicate(post) })
    items.push({ label: 'Salvar como modelo', icon: <Star size={15} />, onSelect: () => saveAsTemplate(post) })
    if (hasStats(post)) items.push({ label: 'Estatísticas', icon: <BarChart3 size={15} />, onSelect: () => usePostStats.getState().open(post) })
    if (['scheduled', 'missed', 'cancelled'].includes(s))
      items.push({ label: 'Publicar agora', icon: <Send size={15} />, onSelect: () => void sendNow(post) })
    if (['failed', 'partial'].includes(s))
      items.push({ label: 'Tentar novamente', icon: <RotateCcw size={15} />, onSelect: () => void retry(post) })
    items.push('separator')
    if (post.deleteAt && ['scheduled', 'sent', 'partial'].includes(s))
      items.push({ label: 'Remover exclusão automática', icon: <TimerOff size={15} />, onSelect: () => void cancelDeletion(post) })
    if (['sent', 'partial'].includes(s))
      items.push({ label: 'Apagar do Telegram agora', icon: <Eraser size={15} />, danger: true, onSelect: () => void deleteNow(post) })
    if (s === 'scheduled')
      items.push({ label: 'Cancelar agendamento', icon: <Ban size={15} />, danger: true, onSelect: () => void cancel(post) })
    if (s !== 'sending')
      items.push({ label: 'Excluir registro', icon: <Trash2 size={15} />, danger: true, onSelect: () => void remove(post) })
    return items
  }

  return { edit, duplicate, saveAsTemplate, sendNow, retry, cancel, deleteNow, cancelDeletion, remove, menuFor }
}
