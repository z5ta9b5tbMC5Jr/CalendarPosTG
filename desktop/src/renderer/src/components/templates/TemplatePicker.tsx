/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { ImageIcon, Search, Star, StarHalf } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { t } from '@shared/i18n'
import { MediaThumb } from '@/components/posts/MediaThumb'
import { Button } from '@/components/ui/Button'
import { Popover } from '@/components/ui/Popover'
import { snippet } from '@/lib/markup'
import { confirm } from '@/store/confirm'
import { useTemplates } from '@/store/templates'
import { useUseTemplate } from './useUseTemplate'

/** No compositor: escolher um modelo para preencher o post */
export function TemplatePicker({ hasContent, onSaveCurrent }: { hasContent: boolean; onSaveCurrent?: () => void }) {
  const templates = useTemplates((s) => s.list)
  const use = useUseTemplate()
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return templates.filter((x) => !term || x.name.toLowerCase().includes(term) || x.source.toLowerCase().includes(term))
  }, [templates, q])

  if (!templates.length && !onSaveCurrent) return null

  const pick = async (id: number): Promise<void> => {
    setOpen(false)
    if (hasContent) {
      const ok = await confirm({
        title: t('Usar este modelo?'),
        description: t('Um post novo será aberto com o conteúdo do modelo. O que você escreveu agora continua salvo em Rascunhos.'),
        confirmLabel: t('Usar modelo'),
        level: 'single'
      })
      if (!ok) return
    }
    await use(id)
  }

  return (
    <>
      <Button ref={anchor} variant="ghost" icon={<Star size={15} />} onClick={() => setOpen((o) => !o)}>
        {t('Modelos')}
        {templates.length ? ` (${templates.length})` : ''}
      </Button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="template-popover">
        {onSaveCurrent && (
          <button
            type="button"
            className="template-popover__save"
            onClick={() => {
              setOpen(false)
              onSaveCurrent()
            }}
          >
            <StarHalf size={15} /> {t('Salvar este post como modelo')}
          </button>
        )}
        {templates.length > 0 && (
          <div className="target-popover__search">
            <Search size={15} />
            <input autoFocus placeholder={t('Buscar modelo…')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        )}
        <div className="template-popover__list">
          {!templates.length && <div className="target-popover__empty">{t('Nenhum modelo salvo ainda.')}</div>}
          {templates.length > 0 && !list.length && <div className="target-popover__empty">{t('Nenhum modelo encontrado.')}</div>}
          {list.map((tpl) => (
            <button key={tpl.id} type="button" className="template-option" onClick={() => void pick(tpl.id)}>
              <span className="template-option__thumb">{tpl.media.length ? <MediaThumb id={tpl.media[0].id} /> : <Star size={16} />}</span>
              <span className="grow template-option__text">
                <b className="truncate">{tpl.name}</b>
                <span className="truncate">{snippet(tpl.source, 90) || t('Somente imagem')}</span>
              </span>
              {tpl.media.length > 0 && (
                <span className="template-option__meta">
                  <ImageIcon size={12} /> {tpl.media.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </Popover>
    </>
  )
}
