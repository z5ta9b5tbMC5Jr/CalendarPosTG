/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { addMinutes } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, CalendarClock, CheckSquare, Eraser, RotateCcw, Send, Timer, Trash2, X } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import type { BulkAction, BulkParams, Draft, Post } from '@shared/types'
import { DateTimePicker } from '@/components/composer/DateTimePicker'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { Modal } from '@/components/ui/Modal'
import { fmt } from '@/lib/format'
import { snippet } from '@/lib/markup'
import { errorMessage, rpc } from '@/lib/rpc'
import { confirm } from '@/store/confirm'
import { useDrafts } from '@/store/drafts'
import { toast } from '@/store/toasts'

/** Quais posts aceitam cada ação (o backend confere de novo) */
const ELIGIBLE: Record<BulkAction, (p: Post) => boolean> = {
  reschedule: (p) => ['scheduled', 'missed', 'cancelled'].includes(p.status),
  setDeletion: (p) => ['scheduled', 'sent', 'partial'].includes(p.status),
  cancelDeletion: (p) => ['scheduled', 'sent', 'partial'].includes(p.status) && !!p.deleteAt,
  sendNow: (p) => ['scheduled', 'missed', 'cancelled'].includes(p.status),
  retry: (p) => ['failed', 'partial'].includes(p.status) && p.targets.some((t) => t.status === 'failed' || t.status === 'missed'),
  cancel: (p) => p.status === 'scheduled',
  deleteNow: (p) => ['sent', 'partial'].includes(p.status) && p.targets.some((t) => t.status === 'sent' || t.status === 'delete_failed'),
  remove: (p) => p.status !== 'sending'
}

const byNextSend = (a: Post, b: Post): number => new Date(a.sendAt).getTime() - new Date(b.sendAt).getTime()

async function runBulk(params: BulkParams, okTitle: (n: number) => string): Promise<number[]> {
  try {
    const r = await rpc('posts.bulk', params)
    if (r.done.length) toast.success(okTitle(r.done.length))
    if (r.failed.length) {
      const first = r.failed.slice(0, 2).map((f) => `#${f.id}: ${f.error}`).join(' · ')
      toast.warning(`${r.failed.length} post(s) não puderam ser alterados`, r.failed.length > 2 ? `${first} · …` : first)
    }
    return r.done
  } catch (err) {
    toast.error('Não foi possível concluir', errorMessage(err))
    return []
  }
}

function Preview({ rows, deletion }: { rows: { post: Post; from: Date; to: Date | null }[]; deletion?: boolean }) {
  if (!rows.length) return null
  return (
    <ul className="bulk-preview">
      {rows.slice(0, 6).map(({ post, from, to }) => (
        <li key={post.id}>
          <span className="bulk-preview__id">#{post.id}</span>
          <span className="truncate grow">{snippet(post.source, 60) || 'Post com imagem'}</span>
          {deletion ? (
            <>
              <span className="bulk-preview__send">publica {fmt(from, 'dd/MM HH:mm')}</span>
              <b className="bulk-preview__del">apaga {to ? fmt(to, 'dd/MM HH:mm') : '—'}</b>
            </>
          ) : (
            <>
              <span className="bulk-preview__from">{fmt(from, 'dd/MM HH:mm')}</span>
              <span className="subtle">→</span>
              <b className="bulk-preview__to">{to ? fmt(to, 'dd/MM HH:mm') : '—'}</b>
            </>
          )}
        </li>
      ))}
      {rows.length > 6 && <li className="bulk-preview__more">e mais {rows.length - 6} post(s)…</li>}
    </ul>
  )
}

const SHIFT_PRESETS: [string, number][] = [
  ['−1 h', -60],
  ['+15 min', 15],
  ['+30 min', 30],
  ['+1 h', 60],
  ['+3 h', 180],
  ['+1 dia', 1440],
  ['+1 semana', 10080]
]
const STAGGER: [string, number][] = [
  ['5 min', 5],
  ['15 min', 15],
  ['30 min', 30],
  ['1 h', 60],
  ['2 h', 120],
  ['1 dia', 1440]
]

/** Reagendar vários posts: nova data, adiar/adiantar ou escalonar */
function RescheduleModal({ posts, onClose, onDone }: { posts: Post[]; onClose: () => void; onDone: (ids: number[]) => void }) {
  const [mode, setMode] = useState<'at' | 'shift' | 'stagger'>('shift')
  const [sendAt, setSendAt] = useState<Date | null>(null)
  const [minutes, setMinutes] = useState(60)
  const [gap, setGap] = useState(30)
  const [busy, setBusy] = useState(false)
  const ordered = useMemo(() => [...posts].sort(byNextSend), [posts])

  useEffect(() => {
    const first = ordered[0] ? new Date(ordered[0].sendAt) : new Date()
    setSendAt(first < new Date() ? addMinutes(new Date(), 60) : first)
  }, [ordered])

  const target = (p: Post, i: number): Date | null => {
    if (mode === 'shift') return addMinutes(new Date(p.sendAt), minutes)
    if (!sendAt) return null
    return mode === 'at' ? sendAt : addMinutes(sendAt, gap * i)
  }
  const rows = ordered.map((p, i) => ({ post: p, from: new Date(p.sendAt), to: target(p, i) }))
  const past = rows.some((r) => r.to && r.to < addMinutes(new Date(), -1))

  const submit = async (): Promise<void> => {
    setBusy(true)
    const done = await runBulk(
      {
        ids: ordered.map((p) => p.id),
        action: 'reschedule',
        mode,
        minutes: mode === 'shift' ? minutes : undefined,
        sendAt: mode !== 'shift' && sendAt ? sendAt.toISOString() : undefined,
        intervalMinutes: mode === 'stagger' ? gap : undefined
      },
      (n) => `${n} post(s) reagendado(s)`
    )
    setBusy(false)
    onDone(done)
  }

  return (
    <Modal open onClose={onClose} width={600} className="confirm bulk-modal">
      <div className="confirm__head">
        <div className="confirm__icon">
          <CalendarClock size={22} />
        </div>
        <div className="grow">
          <h2>Reagendar {posts.length} post(s)</h2>
          <p className="muted">
            Destinos com horários próprios mantêm a distância entre si, e a exclusão automática acompanha o novo horário.
            Posts perdidos ou cancelados voltam para a fila.
          </p>
        </div>
      </div>
      <div className="confirm__body col" style={{ gap: 14 }}>
        <Segmented
          layoutId="bulk-resched"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'shift', label: 'Adiar / adiantar' },
            { value: 'at', label: 'Mesma data para todos' },
            { value: 'stagger', label: 'Escalonar' }
          ]}
        />
        {mode === 'shift' && (
          <div className="col" style={{ gap: 8 }}>
            <div className="bulk-chips">
              {SHIFT_PRESETS.map(([label, m]) => (
                <button key={label} type="button" className={`chip ${minutes === m ? 'is-active' : ''}`} onClick={() => setMinutes(m)}>
                  {label}
                </button>
              ))}
            </div>
            <label className="bulk-inline">
              Mover
              <input type="number" className="bulk-inline__num" value={Math.abs(minutes)} min={1} onChange={(e) => setMinutes(Math.sign(minutes || 1) * Math.max(1, Number(e.target.value) || 1))} />
              minutos
              <select className="select select--sm" value={minutes < 0 ? 'back' : 'fwd'} onChange={(e) => setMinutes(Math.abs(minutes) * (e.target.value === 'back' ? -1 : 1))}>
                <option value="fwd">para depois</option>
                <option value="back">para antes</option>
              </select>
            </label>
          </div>
        )}
        {mode !== 'shift' && (
          <div className="col" style={{ gap: 8 }}>
            <span className="field__label" style={{ margin: 0 }}>
              {mode === 'at' ? 'Novo horário' : 'Primeiro post'}
            </span>
            <DateTimePicker value={sendAt} onChange={setSendAt} min={new Date()} invalid={past} />
          </div>
        )}
        {mode === 'stagger' && (
          <div className="col" style={{ gap: 6 }}>
            <span className="field__label" style={{ margin: 0 }}>
              Um post a cada
            </span>
            <div className="bulk-chips">
              {STAGGER.map(([label, m]) => (
                <button key={label} type="button" className={`chip ${gap === m ? 'is-active' : ''}`} onClick={() => setGap(m)}>
                  {label}
                </button>
              ))}
            </div>
            <p className="field__hint">Na ordem atual da fila, do próximo para o último.</p>
          </div>
        )}
        <Preview rows={rows} />
        {past && <p className="field__error">Algum post ficaria com horário no passado. Ajuste o horário.</p>}
      </div>
      <div className="confirm__foot">
        <div className="grow" />
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" loading={busy} disabled={past || (mode !== 'shift' && !sendAt)} onClick={() => void submit()}>
          Reagendar {posts.length} post(s)
        </Button>
      </div>
    </Modal>
  )
}

const AFTER: [string, number][] = [
  ['1 h', 1],
  ['3 h', 3],
  ['6 h', 6],
  ['12 h', 12],
  ['24 h', 24],
  ['2 dias', 48],
  ['7 dias', 168]
]

/** Exclusão automática em lote: X horas após publicar, data exata ou não apagar */
function DeletionModal({ posts, onClose, onDone }: { posts: Post[]; onClose: () => void; onDone: (ids: number[]) => void }) {
  const [mode, setMode] = useState<'after' | 'at' | 'none'>('after')
  const [hours, setHours] = useState(24)
  const [deleteAt, setDeleteAt] = useState<Date | null>(null)
  const [busy, setBusy] = useState(false)
  const settable = posts.filter(ELIGIBLE.setDeletion)
  const clearable = posts.filter(ELIGIBLE.cancelDeletion)
  const ids = (mode === 'none' ? clearable : settable).map((p) => p.id)

  const rows = settable.map((p) => {
    const pending = p.targets.filter((t) => t.status === 'pending' && t.sendAt).map((t) => new Date(t.sendAt as string).getTime())
    const base = pending.length ? new Date(Math.max(...pending)) : new Date()
    return { post: p, from: new Date(p.sendAt), to: mode === 'after' ? addMinutes(base, hours * 60) : deleteAt }
  })

  const submit = async (): Promise<void> => {
    setBusy(true)
    const done =
      mode === 'none'
        ? await runBulk({ ids, action: 'cancelDeletion' }, (n) => `Exclusão automática removida de ${n} post(s)`)
        : await runBulk(
            { ids, action: 'setDeletion', afterHours: mode === 'after' ? hours : undefined, deleteAt: mode === 'at' && deleteAt ? deleteAt.toISOString() : undefined },
            (n) => `Exclusão agendada em ${n} post(s)`
          )
    setBusy(false)
    onDone(done)
  }

  return (
    <Modal open onClose={onClose} width={600} className="confirm bulk-modal">
      <div className="confirm__head">
        <div className="confirm__icon">
          <Timer size={22} />
        </div>
        <div className="grow">
          <h2>Exclusão automática</h2>
          <p className="muted">Define quando as mensagens somem dos canais e grupos, para todos os posts selecionados de uma vez.</p>
        </div>
      </div>
      <div className="confirm__body col" style={{ gap: 14 }}>
        <Segmented
          layoutId="bulk-del"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'after', label: 'Depois de publicar' },
            { value: 'at', label: 'Em data exata' },
            { value: 'none', label: 'Não apagar' }
          ]}
        />
        {mode === 'after' && (
          <div className="col" style={{ gap: 6 }}>
            <div className="bulk-chips">
              {AFTER.map(([label, h]) => (
                <button key={label} type="button" className={`chip ${hours === h ? 'is-active' : ''}`} onClick={() => setHours(h)}>
                  {label}
                </button>
              ))}
            </div>
            <p className="field__hint">Conta a partir do último envio de cada post. Posts já publicados: a partir de agora.</p>
          </div>
        )}
        {mode === 'at' && <DateTimePicker value={deleteAt} onChange={setDeleteAt} min={new Date()} />}
        {mode === 'none' ? (
          <p className="muted">
            {clearable.length
              ? `A exclusão automática será removida de ${clearable.length} post(s); eles ficam publicados.`
              : 'Nenhum post selecionado tem exclusão automática.'}
          </p>
        ) : (
          <Preview rows={rows} deletion />
        )}
      </div>
      <div className="confirm__foot">
        <div className="grow" />
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" loading={busy} disabled={!ids.length || (mode === 'at' && !deleteAt)} onClick={() => void submit()}>
          {mode === 'none' ? 'Remover exclusão' : `Agendar exclusão (${ids.length})`}
        </Button>
      </div>
    </Modal>
  )
}

function ActionBtn({ icon, label, count, onClick, danger }: { icon: ReactNode; label: string; count: number; onClick: () => void; danger?: boolean }) {
  if (!count) return null
  return (
    <button type="button" className={`bulk-bar__btn ${danger ? 'is-danger' : ''}`} onClick={onClick}>
      {icon}
      {label}
      <span className="bulk-bar__count">{count}</span>
    </button>
  )
}

/** Barra flutuante com as ações para os posts (ou rascunhos) selecionados */
export function BulkBar({
  posts,
  drafts,
  total,
  onSelectAll,
  onClear,
  onDone
}: {
  posts: Post[]
  drafts: Draft[]
  /** Quantos itens visíveis podem ser selecionados */
  total: number
  onSelectAll: () => void
  onClear: () => void
  /** Itens concluídos (saem da seleção) */
  onDone: (ids: number[]) => void
}) {
  const removeDraft = useDrafts((s) => s.remove)
  const [modal, setModal] = useState<'reschedule' | 'deletion' | null>(null)
  const count = posts.length + drafts.length
  const of = (a: BulkAction): Post[] => posts.filter(ELIGIBLE[a])

  const simple = async (
    action: BulkAction,
    opts: { title: string; description: string; label: string; ok: (n: number) => string; danger?: boolean; level?: 'single' | 'double' | 'triple'; checks?: string[] }
  ): Promise<void> => {
    const list = of(action)
    const ok = await confirm({
      title: opts.title.replace('{n}', String(list.length)),
      description: opts.description,
      confirmLabel: opts.label,
      danger: opts.danger,
      level: opts.level,
      checks: opts.checks
    })
    if (!ok) return
    onDone(await runBulk({ ids: list.map((p) => p.id), action }, opts.ok))
  }

  const deleteDrafts = async (): Promise<void> => {
    const ok = await confirm({
      title: `Excluir ${drafts.length} rascunho(s)?`,
      description: 'Os textos e as imagens desses rascunhos serão apagados deste computador.',
      confirmLabel: 'Excluir rascunhos',
      danger: true,
      level: 'single'
    })
    if (!ok) return
    const done: number[] = []
    for (const d of drafts) {
      try {
        await removeDraft(d.id)
        done.push(d.id)
      } catch (err) {
        toast.error(`Rascunho #${d.id}`, errorMessage(err))
      }
    }
    if (done.length) toast.success(`${done.length} rascunho(s) excluído(s)`)
    onDone(done)
  }

  return (
    <>
      <AnimatePresence>
        {count > 0 && (
          <motion.div
            className="bulk-bar"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <div className="bulk-bar__info">
              <CheckSquare size={16} />
              <b>{count}</b> selecionado(s)
              {count < total && (
                <button type="button" className="link-btn" onClick={onSelectAll}>
                  Selecionar todos ({total})
                </button>
              )}
            </div>
            <div className="bulk-bar__actions">
              {drafts.length > 0 ? (
                <ActionBtn icon={<Trash2 size={14} />} label="Excluir" count={drafts.length} danger onClick={() => void deleteDrafts()} />
              ) : (
                <>
                  <ActionBtn icon={<CalendarClock size={14} />} label="Reagendar" count={of('reschedule').length} onClick={() => setModal('reschedule')} />
                  <ActionBtn icon={<Timer size={14} />} label="Exclusão" count={posts.filter((p) => ELIGIBLE.setDeletion(p) || ELIGIBLE.cancelDeletion(p)).length} onClick={() => setModal('deletion')} />
                  <ActionBtn
                    icon={<Send size={14} />}
                    label="Publicar agora"
                    count={of('sendNow').length}
                    onClick={() =>
                      void simple('sendNow', {
                        title: 'Publicar {n} post(s) agora?',
                        description: 'Todos serão enviados imediatamente para os seus destinos, um após o outro.',
                        label: 'Publicar agora',
                        checks: ['Revisei os posts selecionados'],
                        ok: (n) => `Envio de ${n} post(s) iniciado`
                      })
                    }
                  />
                  <ActionBtn
                    icon={<RotateCcw size={14} />}
                    label="Tentar de novo"
                    count={of('retry').length}
                    onClick={() =>
                      void simple('retry', {
                        title: 'Tentar de novo {n} post(s)?',
                        description: 'Somente os destinos que falharam serão reenviados.',
                        label: 'Reenviar',
                        level: 'single',
                        ok: (n) => `Nova tentativa agendada em ${n} post(s)`
                      })
                    }
                  />
                  <ActionBtn
                    icon={<Ban size={14} />}
                    label="Cancelar"
                    count={of('cancel').length}
                    danger
                    onClick={() =>
                      void simple('cancel', {
                        title: 'Cancelar {n} agendamento(s)?',
                        description: 'Esses posts não serão publicados. Você pode reagendá-los depois.',
                        label: 'Cancelar posts',
                        danger: true,
                        checks: ['Entendo que esses posts não serão publicados'],
                        ok: (n) => `${n} agendamento(s) cancelado(s)`
                      })
                    }
                  />
                  <ActionBtn
                    icon={<Eraser size={14} />}
                    label="Apagar do Telegram"
                    count={of('deleteNow').length}
                    danger
                    onClick={() =>
                      void simple('deleteNow', {
                        title: 'Apagar {n} post(s) do Telegram agora?',
                        description: 'As mensagens serão removidas dos canais e grupos para todos os membros. Não dá para desfazer.',
                        label: 'Apagar mensagens',
                        danger: true,
                        level: 'triple',
                        checks: ['Entendo que a exclusão é permanente', 'Confirmo os posts selecionados'],
                        ok: (n) => `Mensagens de ${n} post(s) apagadas do Telegram`
                      })
                    }
                  />
                  <ActionBtn
                    icon={<Trash2 size={14} />}
                    label="Excluir do app"
                    count={of('remove').length}
                    danger
                    onClick={() =>
                      void simple('remove', {
                        title: 'Excluir {n} registro(s) do app?',
                        description:
                          'Os registros e imagens saem deste computador. Mensagens já publicadas continuam no Telegram, e exclusões automáticas agendadas deixam de acontecer.',
                        label: 'Excluir registros',
                        danger: true,
                        checks: ['Entendo que os registros serão removidos permanentemente'],
                        ok: (n) => `${n} registro(s) excluído(s)`
                      })
                    }
                  />
                </>
              )}
            </div>
            <button type="button" className="icon-btn icon-btn--sm icon-btn--ghost" onClick={onClear} title="Limpar seleção (Esc)" aria-label="Limpar seleção">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {modal === 'reschedule' && (
        <RescheduleModal
          posts={of('reschedule')}
          onClose={() => setModal(null)}
          onDone={(ids) => {
            setModal(null)
            onDone(ids)
          }}
        />
      )}
      {modal === 'deletion' && (
        <DeletionModal
          posts={posts.filter((p) => ELIGIBLE.setDeletion(p) || ELIGIBLE.cancelDeletion(p))}
          onClose={() => setModal(null)}
          onDone={(ids) => {
            setModal(null)
            onDone(ids)
          }}
        />
      )}
    </>
  )
}
