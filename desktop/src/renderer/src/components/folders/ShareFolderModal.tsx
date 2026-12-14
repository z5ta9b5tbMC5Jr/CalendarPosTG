/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Compartilhar uma pasta com as outras contas do app. Desenvolvido por: Bypass-dev */
import clsx from 'clsx'
import { AlertTriangle, Check, ChevronDown, Info, Link2, Link2Off, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Folder, FolderShareAccount, FolderShareInfo } from '@shared/types'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage, rpc } from '@/lib/rpc'
import { FOLDER_COLORS, useFolders } from '@/store/folders'
import { toast } from '@/store/toasts'
import { t, tn } from '@shared/i18n'

export function ShareFolderModal({ folder, open, onClose }: { folder: Folder; open: boolean; onClose: () => void }) {
  const [info, setInfo] = useState<FolderShareInfo | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let alive = true
    setInfo(null)
    setErr(null)
    rpc('folders.shareInfo', { id: folder.id })
      .then((r) => {
        if (!alive) return
        setInfo(r)
        // Já marca as contas que ainda não recebem a pasta e têm algum destino dela
        setPicked(r.accounts.filter((a) => !a.shared && a.available > 0).map((a) => a.id))
      })
      .catch((e) => alive && setErr(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [open, folder.id])

  const share = async (): Promise<void> => {
    setBusy(true)
    try {
      const res = await rpc('folders.share', { id: folder.id, accounts: picked })
      await useFolders.getState().load()
      const missing = res.accounts.reduce((s, a) => s + a.missing, 0)
      toast.success(
        tn(res.accounts.length, 'Pasta compartilhada com {n} conta', 'Pasta compartilhada com {n} contas'),
        missing ? tn(missing, '{n} destino ficou de fora (a outra conta não participa dele).', '{n} destinos ficaram de fora (a outra conta não participa deles).') : undefined
      )
      onClose()
    } catch (e) {
      toast.error(t('Não foi possível compartilhar'), errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const unshare = async (): Promise<void> => {
    setBusy(true)
    try {
      await rpc('folders.unshare', { id: folder.id })
      await useFolders.getState().load()
      toast.success(t('Compartilhamento desfeito'), t('Cada conta continua com a sua cópia da pasta, agora independente.'))
      onClose()
    } catch (e) {
      toast.error(t('Não foi possível desfazer'), errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const color = FOLDER_COLORS[folder.color]
  const toggle = (id: number): void => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const newPicks = picked.filter((id) => !info?.accounts.find((a) => a.id === id)?.shared)

  return (
    <Modal open={open} onClose={onClose} width={560} className="confirm share-folder">
      <div className="confirm__head">
        <div className="confirm__icon" style={{ color, background: `${color}22` }}>
          <Share2 size={22} />
        </div>
        <div className="grow">
          <h2>{t('Compartilhar "{name}"', { name: folder.name })}</h2>
          <p className="muted">{t('Use a mesma pasta nas suas outras contas, sem montar tudo de novo.')}</p>
        </div>
      </div>

      <div className="confirm__body col" style={{ gap: 14 }}>
        <div className="share-folder__how">
          <p>
            <Info size={15} /> <b>{t('Como funciona')}</b>
          </p>
          <ul>
            <li>{t('A pasta aparece nas contas escolhidas e fica ligada: mudar nome, cor, ícone ou destinos em uma conta muda nas outras.')}</li>
            <li>{t('Cada conta só recebe os canais e grupos em que ela também está. O Telegram não deixa publicar onde a conta não participa.')}</li>
            <li>{t('Para publicar nos canais, a outra conta também precisa ser administradora com permissão de postar.')}</li>
            <li>{t('Os posts não são compartilhados: cada conta agenda os seus.')}</li>
          </ul>
        </div>

        {err ? (
          <p className="muted">{err}</p>
        ) : !info ? (
          <p className="muted row" style={{ gap: 8 }}>
            <Spinner size={14} /> {t('Verificando os destinos de cada conta…')}
          </p>
        ) : info.accounts.length === 0 ? (
          <p className="share-folder__empty">{t('Conecte outra conta do Telegram em Configurações para compartilhar pastas.')}</p>
        ) : (
          <div className="col" style={{ gap: 8 }}>
            {info.accounts.map((a) => (
              <AccountRow key={a.id} a={a} total={info.total} on={picked.includes(a.id)} onToggle={() => toggle(a.id)} />
            ))}
          </div>
        )}
      </div>

      <div className="confirm__foot">
        {info?.shared && (
          <Button variant="ghost" className="text-danger" icon={<Link2Off size={15} />} loading={busy} onClick={() => void unshare()}>
            {t('Parar de compartilhar')}
          </Button>
        )}
        <div className="grow" />
        <Button variant="ghost" onClick={onClose}>
          {t('Cancelar')}
        </Button>
        <Button variant="primary" icon={<Share2 size={15} />} loading={busy} disabled={!info || newPicks.length === 0} onClick={() => void share()}>
          {t('Compartilhar')}
        </Button>
      </div>
    </Modal>
  )
}

function AccountRow({ a, total, on, onToggle }: { a: FolderShareAccount; total: number; on: boolean; onToggle: () => void }) {
  const [showMissing, setShowMissing] = useState(false)
  const u = a.user
  const none = a.synced && a.available === 0 && total > 0
  return (
    <div className={clsx('share-folder__acc', (on || a.shared) && 'is-on')}>
      <button type="button" className="share-folder__row" onClick={onToggle} disabled={a.shared}>
        <Avatar src={u?.avatar ?? null} title={u ? `${u.firstName} ${u.lastName ?? ''}` : a.label} seed={u?.id ?? a.id} size={34} />
        <span className="grow col" style={{ gap: 2, minWidth: 0 }}>
          <b className="truncate">
            {a.label}
            {u?.username && <span className="muted"> · @{u.username}</span>}
          </b>
          <small className={clsx(none ? 'text-warn' : 'muted')}>
            {!a.synced
              ? t('Essa conta ainda não sincronizou os canais e grupos. Abra-a e clique em Sincronizar.')
              : t('Tem {have} de {total} destinos desta pasta', { have: a.available, total })}
          </small>
        </span>
        {a.shared ? (
          <span className="chip share-folder__linked">
            <Link2 size={12} /> {t('Já compartilhada')}
          </span>
        ) : (
          <span className="target-option__check">{on && <Check size={13} strokeWidth={3} />}</span>
        )}
      </button>
      {a.replaces && on && (
        <p className="share-folder__note">
          <AlertTriangle size={13} /> {t('Essa conta já tem uma pasta "{name}". Ela vira a pasta compartilhada e ganha os destinos desta.', { name: a.replaces })}
        </p>
      )}
      {!a.connected && a.synced && <p className="share-folder__note muted">{t('Conta desconectada: a pasta é copiada, mas só publica quando ela voltar a se conectar.')}</p>}
      {a.missingCount > 0 && (
        <>
          <button type="button" className="share-folder__missing-btn" onClick={() => setShowMissing((s) => !s)}>
            <ChevronDown size={13} className={clsx(showMissing && 'rot180')} />
            {tn(a.missingCount, '{n} destino fica de fora (essa conta não participa)', '{n} destinos ficam de fora (essa conta não participa)')}
          </button>
          {showMissing && (
            <ul className="share-folder__missing">
              {a.missing.map((m) => (
                <li key={m.id} className="truncate">
                  {m.title}
                </li>
              ))}
              {a.missingCount > a.missing.length && <li className="muted">{t('e mais {n}…', { n: a.missingCount - a.missing.length })}</li>}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
