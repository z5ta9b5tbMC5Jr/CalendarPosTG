/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { Ban, Copy, Pencil, RotateCcw, Send, Star, Trash2, TimerOff, Eraser } from 'lucide-react'
import { BarChart3 } from 'lucide-react'
import { hasStats, usePostStats } from '@/components/analytics/PostStatsHost'
import type { Post } from '@shared/types'
import { t, tn } from '@shared/i18n'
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
      <div className="summary__quote">{snippet(post.source, 220) || (post.media.length ? `🖼️ ${tn(post.media.length, '{n} imagem', '{n} imagens')}` : '—')}</div>
      <dl className="summary__grid">
        <dt>{t('Destinos')}</dt>
        <dd>{post.targets.map((x) => x.chatTitle).join(', ')}</dd>
        <dt>{t('Publicação')}</dt>
        <dd>{friendlyDateTime(post.sendAt)}</dd>
        {post.deleteAt && (
          <>
            <dt>{t('Exclusão')}</dt>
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
    toast.error(t('Não foi possível concluir'), errorMessage(err))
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
      toast.error(t('Não foi possível duplicar'), errorMessage(err))
    }
  }

  const sendNow = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: t('Publicar agora?'),
      description: t('O post será enviado imediatamente para todos os destinos.'),
      summary: <PostSummary post={post} />,
      checks: [t('Revisei o conteúdo do post'), t('Os destinos estão corretos')],
      confirmLabel: t('Publicar agora'),
      icon: <Send size={22} />
    })
    if (ok) await run(() => rpc('posts.sendNow', { id: post.id }), t('Envio iniciado'))
  }

  const retry = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: t('Tentar novamente?'),
      description: t('Somente os destinos que falharam serão reenviados.'),
      summary: <PostSummary post={post} />,
      confirmLabel: t('Reenviar'),
      level: 'single'
    })
    if (ok) await run(() => rpc('posts.retry', { id: post.id }), t('Nova tentativa agendada'))
  }

  const cancel = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: t('Cancelar agendamento?'),
      description: t('O post não será publicado. Você poderá reagendá-lo depois editando.'),
      summary: <PostSummary post={post} />,
      checks: [t('Entendo que este post não será publicado')],
      confirmLabel: t('Cancelar post'),
      danger: true
    })
    if (ok) await run(() => rpc('posts.cancel', { id: post.id }), t('Agendamento cancelado'))
  }

  const deleteNow = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: t('Apagar do Telegram agora?'),
      description: t('As mensagens serão removidas dos canais/grupos. Esta ação não pode ser desfeita.'),
      summary: <PostSummary post={post} extra={t('As mensagens serão apagadas para todos os membros.')} />,
      checks: [t('Entendo que a exclusão é permanente'), t('Confirmo os chats de onde a mensagem será apagada')],
      confirmLabel: t('Apagar mensagens'),
      danger: true,
      level: 'triple'
    })
    if (ok) await run(() => rpc('posts.deleteNow', { id: post.id }), t('Mensagens apagadas do Telegram'))
  }

  const cancelDeletion = async (post: Post): Promise<void> => {
    const ok = await confirm({
      title: t('Remover exclusão automática?'),
      description: t('O post permanecerá publicado indefinidamente.'),
      confirmLabel: t('Manter publicado'),
      level: 'single'
    })
    if (ok) await run(() => rpc('posts.cancelDeletion', { id: post.id }), t('Exclusão automática removida'))
  }

  const remove = async (post: Post): Promise<void> => {
    const live = (post.status === 'sent' || post.status === 'partial') && post.deleteAt
    const ok = await confirm({
      title: t('Excluir registro do app?'),
      description: live
        ? t('Atenção: a exclusão automática agendada deixará de acontecer. As mensagens já publicadas NÃO serão apagadas do Telegram.')
        : t('O registro e as imagens anexadas serão removidos deste computador. Mensagens já publicadas permanecem no Telegram.'),
      summary: <PostSummary post={post} />,
      checks: [t('Entendo que o registro será removido permanentemente')],
      confirmLabel: t('Excluir registro'),
      danger: true
    })
    if (ok) await run(() => rpc('posts.remove', { id: post.id }), t('Registro excluído'))
  }

  const saveAsTemplate = (post: Post): void =>
    useTemplates.getState().ask({
      suggestedName: suggestName(post.source),
      source: post.source,
      options: post.options,
      note: post.note,
      targets: post.targets.map((x) => x.chatId),
      topics: post.targets
        .filter((x) => x.topicId && x.topicTitle)
        .map((x) => ({ chatId: x.chatId, topicId: x.topicId as number, topicTitle: x.topicTitle as string })),
      mediaIds: post.media.map((m) => m.id)
    })

  const menuFor = (post: Post): (MenuItem | 'separator')[] => {
    const s = post.status
    const items: (MenuItem | 'separator')[] = []
    if (['scheduled', 'failed', 'cancelled', 'missed'].includes(s))
      items.push({ label: t('Editar'), icon: <Pencil size={15} />, onSelect: () => edit(post) })
    items.push({ label: t('Duplicar'), icon: <Copy size={15} />, onSelect: () => void duplicate(post) })
    items.push({ label: t('Salvar como modelo'), icon: <Star size={15} />, onSelect: () => saveAsTemplate(post) })
    if (hasStats(post)) items.push({ label: t('Estatísticas'), icon: <BarChart3 size={15} />, onSelect: () => usePostStats.getState().open(post) })
    if (['scheduled', 'missed', 'cancelled'].includes(s))
      items.push({ label: t('Publicar agora'), icon: <Send size={15} />, onSelect: () => void sendNow(post) })
    if (['failed', 'partial'].includes(s))
      items.push({ label: t('Tentar novamente'), icon: <RotateCcw size={15} />, onSelect: () => void retry(post) })
    items.push('separator')
    if (post.deleteAt && ['scheduled', 'sent', 'partial'].includes(s))
      items.push({ label: t('Remover exclusão automática'), icon: <TimerOff size={15} />, onSelect: () => void cancelDeletion(post) })
    if (['sent', 'partial'].includes(s))
      items.push({ label: t('Apagar do Telegram agora'), icon: <Eraser size={15} />, danger: true, onSelect: () => void deleteNow(post) })
    if (s === 'scheduled')
      items.push({ label: t('Cancelar agendamento'), icon: <Ban size={15} />, danger: true, onSelect: () => void cancel(post) })
    if (s !== 'sending')
      items.push({ label: t('Excluir registro'), icon: <Trash2 size={15} />, danger: true, onSelect: () => void remove(post) })
    return items
  }

  return { edit, duplicate, saveAsTemplate, sendNow, retry, cancel, deleteNow, cancelDeletion, remove, menuFor }
}
