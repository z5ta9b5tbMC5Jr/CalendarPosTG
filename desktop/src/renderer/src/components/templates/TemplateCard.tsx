/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { motion } from 'motion/react'
import { Copy, ImageIcon, MoreHorizontal, PenLine, Repeat2, Rocket, Star, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Template } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { MediaThumb } from '@/components/posts/MediaThumb'
import { AvatarStack } from '@/components/ui/Avatar'
import { Button, IconButton } from '@/components/ui/Button'
import { Menu } from '@/components/ui/Popover'
import { relative } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { errorMessage } from '@/lib/rpc'
import { useChats } from '@/store/chats'
import { confirm } from '@/store/confirm'
import { useTemplates } from '@/store/templates'
import { toast } from '@/store/toasts'
import { useUseTemplate } from './useUseTemplate'

export function TemplateCard({ template }: { template: Template }) {
  const chats = useChats((s) => s.list)
  const remove = useTemplates((s) => s.remove)
  const rename = useTemplates((s) => s.rename)
  const ask = useTemplates((s) => s.ask)
  const use = useUseTemplate()
  const menuRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(template.name)
  const [busy, setBusy] = useState(false)

  const targets = template.targets
    .map((id) => chats.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => ({ id: c!.id, title: c!.title, kind: c!.kind }))
  const text = snippet(template.source, 200)

  const go = async (): Promise<void> => {
    setBusy(true)
    await use(template.id)
    setBusy(false)
  }

  const saveName = async (): Promise<void> => {
    setEditing(false)
    if (!name.trim() || name.trim() === template.name) return setName(template.name)
    try {
      await rename(template.id, name.trim())
    } catch (err) {
      setName(template.name)
      toast.error(t('Não foi possível renomear'), errorMessage(err))
    }
  }

  const askRemove = async (): Promise<void> => {
    const ok = await confirm({
      title: t('Excluir o modelo "{name}"?', { name: template.name }),
      description: t('O modelo e as imagens dele saem do app. Posts já criados a partir dele não mudam.'),
      confirmLabel: t('Excluir modelo'),
      danger: true,
      level: 'single'
    })
    if (!ok) return
    try {
      await remove(template.id)
      toast.success(t('Modelo excluído'))
    } catch (err) {
      toast.error(t('Não foi possível excluir'), errorMessage(err))
    }
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
      className="post-card post-card--template"
      onDoubleClick={() => !editing && void go()}
    >
      <span className="post-card__stripe" />
      {template.media.length > 0 && (
        <div className="post-card__media">
          <MediaThumb id={template.media[0].id} />
          {template.media.length > 1 && <span className="post-card__media-count">+{template.media.length - 1}</span>}
        </div>
      )}
      <div className="post-card__body">
        <div className="post-card__top">
          <span className="template-badge">
            <Star size={12} fill="currentColor" /> {t('Modelo')}
          </span>
          {editing ? (
            <input
              className="template-name-input"
              autoFocus
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => void saveName()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void saveName()
                if (e.key === 'Escape') {
                  setName(template.name)
                  setEditing(false)
                }
              }}
            />
          ) : (
            <b className="template-name truncate" title={t('Duplo clique no card para usar')}>
              {template.name}
            </b>
          )}
          <div className="grow" />
          <Button size="sm" variant="soft" icon={<Rocket size={14} />} loading={busy} onClick={() => void go()}>
            {t('Usar modelo')}
          </Button>
          <IconButton ref={menuRef} label={t('Mais ações')} size="sm" onClick={() => setMenuOpen((o) => !o)}>
            <MoreHorizontal size={16} />
          </IconButton>
          <Menu
            anchor={menuRef}
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            items={[
              { label: t('Usar modelo'), icon: <Rocket size={15} />, onSelect: () => void go() },
              { label: t('Renomear'), icon: <PenLine size={15} />, onSelect: () => setEditing(true) },
              {
                label: t('Duplicar modelo'),
                icon: <Repeat2 size={15} />,
                onSelect: () =>
                  ask({
                    suggestedName: t('{name} (cópia)', { name: template.name }),
                    source: template.source,
                    options: template.options,
                    note: template.note,
                    targets: template.targets,
                    topics: template.topics,
                    mediaIds: template.media.map((m) => m.id)
                  })
              },
              {
                label: t('Copiar texto'),
                icon: <Copy size={15} />,
                disabled: !template.source,
                onSelect: () =>
                  void navigator.clipboard.writeText(template.source).then(
                    () => toast.success(t('Texto copiado')),
                    () => toast.error(t('Não foi possível copiar'))
                  )
              },
              'separator',
              { label: t('Excluir modelo'), icon: <Trash2 size={15} />, danger: true, onSelect: () => void askRemove() }
            ]}
          />
        </div>
        <p className={text ? 'post-card__text' : 'post-card__text subtle'}>{text || t('Somente imagem')}</p>
        <div className="post-card__meta">
          {targets.length > 0 ? (
            <span className="row" style={{ gap: 6 }}>
              <AvatarStack items={targets} size={22} />
              <span className="post-card__targets truncate">{targets.length === 1 ? targets[0].title : tn(targets.length, '{n} destino', '{n} destinos')}</span>
            </span>
          ) : (
            <span className="subtle">{t('Destinos escolhidos a cada uso')}</span>
          )}
          <div className="grow" />
          {template.media.length > 0 && (
            <span className="post-card__time">
              <ImageIcon size={13} /> {template.media.length}
            </span>
          )}
          <span className="post-card__time" title={t('Vezes usado')}>
            <Repeat2 size={13} />
            {template.useCount
              ? t('usado {count}x · {when}', { count: template.useCount, when: relative(template.lastUsedAt as string) })
              : t('nunca usado')}
          </span>
        </div>
      </div>
    </motion.article>
  )
}
