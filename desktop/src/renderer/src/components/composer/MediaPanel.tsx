/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion, Reorder } from 'motion/react'
import { GripVertical, ImagePlus, UploadCloud, X } from 'lucide-react'
import { forwardRef, useImperativeHandle, useState, type DragEvent } from 'react'
import type { MediaItem } from '@shared/types'
import { MediaThumb, primeThumb } from '@/components/posts/MediaThumb'
import { Spinner } from '@/components/ui/Spinner'
import { formatBytes } from '@/lib/format'
import { errorMessage, importDroppedFiles, pasteClipboardImage, pickImages } from '@/lib/rpc'
import { toast } from '@/store/toasts'
import { t } from '@shared/i18n'

export const MAX_MEDIA = 10

export interface MediaPanelHandle {
  /** Imagens coladas no editor: arquivos com caminho, ou null para a imagem da área de transferência */
  paste: (files: File[] | null) => void
}

export const MediaPanel = forwardRef<
  MediaPanelHandle,
  {
    items: MediaItem[]
    onChange: (items: MediaItem[]) => void
    onRemove: (item: MediaItem) => void
  }
>(function MediaPanel({ items, onChange, onRemove }, ref) {
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const remaining = MAX_MEDIA - items.length

  const handle = async (fn: () => Promise<{ items: MediaItem[]; errors: string[] }>): Promise<void> => {
    setBusy(true)
    try {
      const res = await fn()
      res.items.forEach((m) => primeThumb(m.id, m.thumb))
      const accepted = res.items.slice(0, remaining)
      if (accepted.length) onChange([...items, ...accepted])
      if (res.items.length > accepted.length) toast.warning(t('Máximo de {max} imagens por post', { max: MAX_MEDIA }))
      res.errors.forEach((e) => toast.error(t('Imagem recusada'), e))
    } catch (err) {
      toast.error(t('Falha ao anexar'), errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  useImperativeHandle(ref, () => ({
    paste: (files) => {
      if (remaining <= 0) {
        toast.warning(t('Máximo de {max} imagens por post', { max: MAX_MEDIA }))
        return
      }
      if (files) void handle(() => importDroppedFiles(files.slice(0, remaining)))
      else void handle(pasteClipboardImage)
    }
  }))

  const onDrop = (e: DragEvent): void => {
    e.preventDefault()
    setDragging(false)
    const files = Array.from(e.dataTransfer.files).slice(0, remaining)
    if (files.length) void handle(() => importDroppedFiles(files))
  }

  return (
    <div
      className={clsx('media-panel', dragging && 'is-dragging')}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={onDrop}
    >
      {items.length > 0 && (
        <Reorder.Group axis="x" values={items} onReorder={onChange} className="media-grid">
          <AnimatePresence initial={false}>
            {items.map((m, i) => (
              <Reorder.Item
                key={m.id}
                value={m}
                className="media-item"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                whileDrag={{ scale: 1.06, zIndex: 5, boxShadow: 'var(--shadow-lg)' }}
              >
                <MediaThumb id={m.id} initial={m.thumb} />
                <span className="media-item__grip"><GripVertical size={14} /></span>
                {i === 0 && items.length > 1 && <span className="media-item__first">{t('Capa')}</span>}
                <span className="media-item__info">
                  {m.width}×{m.height} · {formatBytes(m.size)}
                </span>
                <button type="button" className="media-item__remove" onClick={() => onRemove(m)} aria-label={t('Remover imagem')}>
                  <X size={13} />
                </button>
              </Reorder.Item>
            ))}
          </AnimatePresence>
        </Reorder.Group>
      )}

      {remaining > 0 && (
        <button type="button" className={clsx('dropzone', items.length > 0 && 'dropzone--compact')} onClick={() => void handle(pickImages)} disabled={busy}>
          <motion.span className="dropzone__icon" animate={dragging ? { scale: 1.15, y: -3 } : { scale: 1, y: 0 }}>
            {busy ? <Spinner size={22} /> : dragging ? <UploadCloud size={22} /> : <ImagePlus size={22} />}
          </motion.span>
          <span className="dropzone__text">
            <b>{busy ? t('Processando imagens…') : dragging ? t('Solte para anexar') : t('Adicionar imagens')}</b>
            {items.length === 0 && <span className="subtle">{t('Arraste aqui ou clique · JPG, PNG, WEBP · até 10 MB · máx. {max}', { max: MAX_MEDIA })}</span>}
          </span>
        </button>
      )}
    </div>
  )
})
