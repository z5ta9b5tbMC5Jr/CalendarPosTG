/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { Check, FolderPlus, FolderPen, Link2, Search, Share2, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Folder, FolderColor } from '@shared/types'
import { KIND_LABEL } from '@/components/composer/TargetPicker'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { ShareFolderModal } from './ShareFolderModal'
import { errorMessage } from '@/lib/rpc'
import { useAccounts } from '@/store/accounts'
import { useChats } from '@/store/chats'
import { confirm } from '@/store/confirm'
import { FOLDER_COLORS, useFolders } from '@/store/folders'
import { toast } from '@/store/toasts'
import { t, tn } from '@shared/i18n'

const EMOJIS = ['📁', '📢', '💬', '🛒', '📚', '🎓', '💼', '🔥', '⭐', '🎯', '💰', '🧪']

/** Criar/editar pasta: nome, cor, ícone e quais canais/grupos fazem parte */
export function FolderEditor({
  open,
  folder,
  initialChats = [],
  onClose,
  onSaved
}: {
  open: boolean
  /** Pasta a editar (sem ela, cria uma nova) */
  folder?: Folder | null
  /** Chats já marcados ao criar (ex.: criada a partir de um card) */
  initialChats?: number[]
  onClose: () => void
  onSaved?: (f: Folder) => void
}) {
  const chats = useChats((s) => s.list)
  const save = useFolders((s) => s.save)
  const remove = useFolders((s) => s.remove)
  const [name, setName] = useState('')
  const [color, setColor] = useState<FolderColor>('violet')
  const [emoji, setEmoji] = useState<string | null>('📁')
  const [ids, setIds] = useState<number[]>([])
  const [q, setQ] = useState('')
  const [onlySelected, setOnlySelected] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const accountCount = useAccounts((s) => s.list.length)
  useEffect(() => {
    // A lista de contas só carrega ao abrir o seletor de contas: garante que exista aqui
    if (open && folder && useAccounts.getState().list.length === 0) void useAccounts.getState().load().catch(() => undefined)
  }, [open, folder])
  const live = useFolders((s) => (folder ? s.list.find((f) => f.id === folder.id) : undefined)) ?? folder

  useEffect(() => {
    if (!open) return
    setName(folder?.name ?? '')
    setColor(folder?.color ?? 'violet')
    setEmoji(folder ? folder.emoji : '📁')
    setIds(folder?.chatIds ?? initialChats)
    setQ('')
    setOnlySelected(false)
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, folder?.id])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return chats.filter((c) => {
      if (onlySelected && !ids.includes(c.id)) return false
      return !term || c.title.toLowerCase().includes(term) || (c.username ?? '').toLowerCase().includes(term)
    })
  }, [chats, q, onlySelected, ids])

  const toggle = (id: number): void => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  const allVisible = list.length > 0 && list.every((c) => ids.includes(c.id))

  const submit = async (): Promise<void> => {
    if (!name.trim()) {
      setError(t('Dê um nome para a pasta.'))
      return
    }
    setBusy(true)
    try {
      const f = await save({
        id: folder?.id,
        name: name.trim(),
        color,
        emoji,
        chatIds: ids
      })
      toast.success(folder ? t('Pasta atualizada') : t('Pasta criada'), `${f.name} · ${tn(f.chatIds.length, '{n} chat', '{n} chats')}`)
      onSaved?.(f)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const destroy = async (): Promise<void> => {
    if (!folder) return
    const ok = await confirm({
      title: t('Excluir a pasta "{name}"?', { name: folder.name }),
      description: t('Só a pasta é removida. Os canais e grupos continuam na sua conta e nos posts agendados.'),
      confirmLabel: t('Excluir pasta'),
      danger: true,
      level: 'single'
    })
    if (!ok) return
    try {
      await remove(folder.id)
      toast.success(t('Pasta excluída'))
      onClose()
    } catch (err) {
      toast.error(t('Não foi possível excluir'), errorMessage(err))
    }
  }

  return (
    <>
      <Modal open={open} onClose={onClose} width={560} className="confirm folder-editor">
        <div className="confirm__head">
          <div
            className="confirm__icon"
            style={{
              color: FOLDER_COLORS[color],
              background: `${FOLDER_COLORS[color]}22`
            }}
          >
            {emoji ? <span className="folder-editor__emoji">{emoji}</span> : folder ? <FolderPen size={22} /> : <FolderPlus size={22} />}
          </div>
          <div className="grow">
            <h2>{folder ? t('Editar pasta') : t('Nova pasta')}</h2>
            <p className="muted">{t('Organize seus canais e grupos para publicar em todos de uma vez. Fica só no app, nada muda na sua conta do Telegram.')}</p>
          </div>
        </div>

        <div className="confirm__body col" style={{ gap: 14 }}>
          <Field
            label={t('Nome')}
            placeholder={t('Ex.: Canais de vendas')}
            maxLength={40}
            value={name}
            autoFocus
            error={error ?? undefined}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && void submit()}
          />

          <div className="folder-editor__look">
            <div>
              <p className="field__label">{t('Cor')}</p>
              <div className="folder-swatches">
                {(Object.keys(FOLDER_COLORS) as FolderColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={clsx('folder-swatch', color === c && 'is-on')}
                    style={{ background: FOLDER_COLORS[c] }}
                    onClick={() => setColor(c)}
                    aria-label={t('Cor {color}', { color: c })}
                  >
                    {color === c && <Check size={13} strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="field__label">{t('Ícone')}</p>
              <div className="folder-emojis">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" className={clsx('folder-emoji', emoji === e && 'is-on')} onClick={() => setEmoji(emoji === e ? null : e)}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="folder-picker">
            <div className="folder-picker__head">
              <span className="field__label" style={{ margin: 0 }}>
                {t('Canais e grupos')} <b className="folder-picker__count">{ids.length}</b>
              </span>
              <div className="grow" />
              <button type="button" className={clsx('chip', onlySelected && 'is-active')} onClick={() => setOnlySelected((v) => !v)}>
                {t('Só marcados')}
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() =>
                  setIds((cur) => (allVisible ? cur.filter((id) => !list.some((c) => c.id === id)) : [...new Set([...cur, ...list.map((c) => c.id)])]))
                }
              >
                {allVisible ? t('Desmarcar visíveis') : t('Marcar visíveis')}
              </button>
            </div>
            <div className="search search--block">
              <Search size={15} />
              <input placeholder={t('Buscar canal ou grupo…')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="folder-picker__list">
              {list.length === 0 && <div className="target-popover__empty">{t('Nenhum chat encontrado.')}</div>}
              {list.map((c) => {
                const on = ids.includes(c.id)
                return (
                  <button key={c.id} type="button" className={clsx('target-option', on && 'is-on')} onClick={() => toggle(c.id)}>
                    <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={30} />
                    <span className="grow target-option__text">
                      <span className="truncate target-option__title">{c.title}</span>
                      <span className="target-option__sub">
                        {t(KIND_LABEL[c.kind])}
                        {c.username && ` · @${c.username}`}
                      </span>
                    </span>
                    <span className="target-option__check">{on && <Check size={13} strokeWidth={3} />}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="confirm__foot">
          {folder && (
            <Button variant="ghost" className="text-danger" icon={<Trash2 size={15} />} onClick={() => void destroy()}>
              {t('Excluir')}
            </Button>
          )}
          {live && accountCount > 1 && (
            <Button variant="ghost" icon={live.shareKey ? <Link2 size={15} /> : <Share2 size={15} />} onClick={() => setSharing(true)}>
              {live.shareKey ? t('Compartilhada') : t('Compartilhar')}
            </Button>
          )}
          <div className="grow" />
          <Button variant="ghost" onClick={onClose}>
            {t('Cancelar')}
          </Button>
          <Button variant="primary" loading={busy} onClick={() => void submit()}>
            {folder ? t('Salvar pasta') : t('Criar pasta')}
          </Button>
        </div>
      </Modal>
      {live && <ShareFolderModal folder={live} open={open && sharing} onClose={() => setSharing(false)} />}
    </>
  )
}
