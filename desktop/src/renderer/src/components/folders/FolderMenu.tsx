/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { Check, FolderPlus, Folders } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Chat } from '@shared/types'
import { Popover } from '@/components/ui/Popover'
import { errorMessage } from '@/lib/rpc'
import { FOLDER_COLORS, useFolders } from '@/store/folders'
import { toast } from '@/store/toasts'
import { t } from '@shared/i18n'

/** Botão do card: coloca/tira o chat de pastas, ou cria uma pasta nova com ele */
export function FolderMenu({ chat, onCreate }: { chat: Chat; onCreate: (chatId: number) => void }) {
  const folders = useFolders((s) => s.list)
  const setMember = useFolders((s) => s.setMember)
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const mine = folders.filter((f) => f.chatIds.includes(chat.id))

  const toggle = (folderId: number, member: boolean): void => {
    setMember(folderId, chat.id, member).catch((err) => toast.error(t('Não foi possível atualizar a pasta'), errorMessage(err)))
  }

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={clsx('chat-card__folders', mine.length > 0 && 'has-folders', open && 'is-open')}
        onClick={() => setOpen((o) => !o)}
        title={mine.length ? t('Em: {folders}', { folders: mine.map((f) => f.name).join(', ') }) : t('Adicionar a uma pasta')}
        aria-label={t('Pastas')}
      >
        {mine.length ? (
          <span className="chat-card__dots">
            {mine.slice(0, 4).map((f) => (
              <i key={f.id} style={{ background: FOLDER_COLORS[f.color] }} />
            ))}
          </span>
        ) : (
          <FolderPlus size={15} />
        )}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} className="folder-menu">
        <div className="folder-menu__title">
          <Folders size={14} /> {t('Pastas de')} <b className="truncate">{chat.title}</b>
        </div>
        <div className="folder-menu__list">
          {folders.length === 0 && <p className="folder-menu__empty">{t('Você ainda não tem pastas.')}</p>}
          {folders.map((f) => {
            const on = f.chatIds.includes(chat.id)
            return (
              <button key={f.id} type="button" className={clsx('folder-menu__item', on && 'is-on')} onClick={() => toggle(f.id, !on)}>
                <span className="folder-dot" style={{ background: FOLDER_COLORS[f.color] }} />
                {f.emoji && <span>{f.emoji}</span>}
                <span className="grow truncate">{f.name}</span>
                <span className="target-option__check">{on && <Check size={12} strokeWidth={3} />}</span>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="folder-menu__new"
          onClick={() => {
            setOpen(false)
            onCreate(chat.id)
          }}
        >
          <FolderPlus size={14} /> {t('Nova pasta com este chat')}
        </button>
      </Popover>
    </>
  )
}
