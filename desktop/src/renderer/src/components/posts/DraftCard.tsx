/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { motion } from 'motion/react'
import { CalendarClock, Copy, FilePen, MoreHorizontal, PenLine, Pin, Star, Timer, Trash2, VolumeX } from 'lucide-react'
import clsx from 'clsx'
import { type MouseEvent, useRef, useState } from 'react'
import { SelectCheck } from './SelectCheck'
import type { Draft } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { AvatarStack } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Misc'
import { Menu } from '@/components/ui/Popover'
import { useNow } from '@/hooks/useNow'
import { friendlyDateTime, relative } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { errorMessage } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { confirm } from '@/store/confirm'
import { useDrafts } from '@/store/drafts'
import { suggestName, useTemplates } from '@/store/templates'
import { toast } from '@/store/toasts'
import { MediaThumb } from './MediaThumb'

export function DraftCard({
  draft,
  selecting,
  selected,
  onSelect
}: {
  draft: Draft
  selecting?: boolean
  selected?: boolean
  onSelect?: (e: MouseEvent) => void
}) {
  const navigate = useApp((s) => s.navigate)
  const chats = useChats((s) => s.list)
  const remove = useDrafts((s) => s.remove)
  const menuRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  useNow(30_000) // mantém o "editado há…" atualizado

  const targets = draft.targets
    .map((id) => chats.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map((c) => ({ id: c.id, title: c.title, kind: c.kind }))
  const text = snippet(draft.source, 180)
  const plannedSend = draft.schedule.mode === 'at' && draft.schedule.sendAt ? new Date(draft.schedule.sendAt) : null
  const plannedPast = plannedSend ? plannedSend.getTime() < Date.now() : false

  const open = (): void => navigate('composer', { composer: { draftId: draft.id } })

  const askRemove = async (): Promise<void> => {
    const ok = await confirm({
      title: t('Apagar rascunho?'),
      description: t('O texto, os destinos e as imagens deste rascunho serão apagados deste computador.'),
      confirmLabel: t('Apagar'),
      danger: true,
      level: 'single',
      icon: <Trash2 size={22} />
    })
    if (!ok) return
    try {
      await remove(draft.id)
      toast.success(t('Rascunho apagado'))
    } catch (err) {
      toast.error(t('Não foi possível apagar'), errorMessage(err))
    }
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className={clsx('post-card post-card--draft', selecting && 'is-selecting', selected && 'is-selected')}
      onDoubleClick={() => !selecting && open()}
      onClick={(e) => selecting && !(e.target as HTMLElement).closest('button, a, input, select') && onSelect?.(e)}
    >
      <span className="post-card__stripe" />
      {selecting && <SelectCheck checked={!!selected} onClick={(e) => onSelect?.(e)} />}
      {draft.media.length > 0 && (
        <div className="post-card__media">
          <MediaThumb id={draft.media[0].id} />
          {draft.media.length > 1 && <span className="post-card__media-count">+{draft.media.length - 1}</span>}
        </div>
      )}
      <div className="post-card__body">
        <div className="post-card__top">
          <Badge tone="neutral" icon={<FilePen size={12} />}>
            {t('Rascunho')}
          </Badge>
          <span className="post-card__id">{t('editado {when}', { when: relative(draft.updatedAt) })}</span>
          {draft.options.silent && <VolumeX size={13} className="subtle" aria-label={t('Silencioso')} />}
          {draft.options.pin && <Pin size={13} className="subtle" aria-label={t('Fixar')} />}
          <div className="grow" />
          <Button size="sm" variant="soft" icon={<PenLine size={14} />} onClick={open}>
            {t('Continuar')}
          </Button>
          <IconButton ref={menuRef} label={t('Ações')} size="sm" onClick={() => setMenuOpen((o) => !o)} active={menuOpen}>
            <MoreHorizontal size={16} />
          </IconButton>
          <Menu
            anchor={menuRef}
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            items={[
              { label: t('Continuar editando'), icon: <PenLine size={15} />, onSelect: open },
              {
                label: t('Copiar texto'),
                icon: <Copy size={15} />,
                disabled: !draft.source,
                onSelect: () =>
                  void navigator.clipboard.writeText(draft.source).then(
                    () => toast.success(t('Texto copiado')),
                    () => toast.error(t('Não foi possível copiar'))
                  )
              },
              {
                label: t('Salvar como modelo'),
                icon: <Star size={15} />,
                disabled: !draft.source.trim() && !draft.media.length,
                onSelect: () =>
                  useTemplates.getState().ask({
                    suggestedName: suggestName(draft.source),
                    source: draft.source,
                    options: draft.options,
                    note: draft.note,
                    targets: draft.targets,
                    topics: draft.schedule.topics ?? [],
                    mediaIds: draft.media.map((m) => m.id)
                  })
              },
              'separator',
              { label: t('Apagar rascunho'), icon: <Trash2 size={15} />, danger: true, onSelect: () => void askRemove() }
            ]}
          />
        </div>

        <p className={text ? 'post-card__text' : 'post-card__text subtle'}>
          {text || (draft.media.length ? t('Somente imagem') : t('Rascunho vazio'))}
        </p>
        {draft.note && <p className="post-card__note">📝 {draft.note}</p>}

        <div className="post-card__meta">
          {targets.length > 0 ? (
            <>
              <AvatarStack items={targets} size={22} />
              <span className="post-card__targets truncate">
                {targets.length === 1 ? targets[0].title : tn(targets.length, '{n} destino', '{n} destinos')}
              </span>
            </>
          ) : (
            <span className="subtle">{t('Sem destino ainda')}</span>
          )}
          <div className="grow" />
          {plannedSend && (
            <span className="post-card__time" title={plannedPast ? t('A data planejada já passou') : t('Data planejada')}>
              <CalendarClock size={13} />
              {plannedPast ? <s>{friendlyDateTime(plannedSend)}</s> : friendlyDateTime(plannedSend)}
            </span>
          )}
          {draft.schedule.deleteOn && (
            <span className="post-card__time post-card__time--delete" title={t('Exclusão automática planejada')}>
              <Timer size={13} />
              {draft.schedule.deleteMode === 'after'
                ? t('apaga após {hours}h', { hours: draft.schedule.deleteAfterHours })
                : draft.schedule.deleteAt
                  ? friendlyDateTime(draft.schedule.deleteAt)
                  : t('apagar')}
            </span>
          )}
        </div>
      </div>
    </motion.article>
  )
}
