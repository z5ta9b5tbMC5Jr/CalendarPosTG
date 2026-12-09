/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { addDays, addHours, addMinutes, isBefore, setHours, setMinutes, startOfMinute } from 'date-fns'
import { motion } from 'motion/react'
import { AlertCircle, CalendarCheck, CheckCircle2, Circle, CloudOff, Eye, FilePen, PenSquare, Rocket, Save, Send, Trash2, Zap } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Chat, Draft, DraftInput, MediaItem, Post, PostInput, PostOptions } from '@shared/types'
import { DateTimePicker } from '@/components/composer/DateTimePicker'
import { Editor } from '@/components/composer/Editor'
import { MediaPanel } from '@/components/composer/MediaPanel'
import { ScheduleSummary } from '@/components/composer/ScheduleSummary'
import { TargetPicker } from '@/components/composer/TargetPicker'
import { TelegramPreview } from '@/components/preview/TelegramPreview'
import { ChatAvatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Segmented, Switch } from '@/components/ui/Controls'
import { Field } from '@/components/ui/Field'
import { Card, PageHeader } from '@/components/ui/Misc'
import { Spinner } from '@/components/ui/Spinner'
import { fmt, friendlyDateTime } from '@/lib/format'
import { sourceToHtml, telegramLength } from '@/lib/markup'
import { errorMessage, rpc, RpcError } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { confirm } from '@/store/confirm'
import { useDrafts } from '@/store/drafts'
import { usePosts } from '@/store/posts'
import { toast } from '@/store/toasts'

const DELETE_PRESETS = [1, 3, 6, 12, 24, 48, 72, 168]
const AUTOSAVE_MS = 700

type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error'

/** Tudo o que o compositor guarda num rascunho (sem o id). */
interface DraftValues {
  source: string
  targets: number[]
  media: MediaItem[]
  options: PostOptions
  note: string
  sendMode: 'schedule' | 'now'
  sendAt: Date | null
  deleteOn: boolean
  deleteMode: 'after' | 'at'
  deleteAfter: number
  deleteAt: Date | null
}

function toDraftInput(v: DraftValues): Omit<DraftInput, 'id'> {
  return {
    source: v.source,
    targets: v.targets,
    mediaIds: v.media.map((m) => m.id),
    options: v.options,
    note: v.note.trim() || null,
    schedule: {
      mode: v.sendMode === 'now' ? 'now' : 'at',
      sendAt: v.sendAt ? v.sendAt.toISOString() : null,
      deleteOn: v.deleteOn,
      deleteMode: v.deleteMode,
      deleteAfterHours: v.deleteAfter,
      deleteAt: v.deleteAt ? v.deleteAt.toISOString() : null
    }
  }
}

function draftToValues(d: Draft): DraftValues {
  const planned = d.schedule.sendAt ? new Date(d.schedule.sendAt) : null
  return {
    source: d.source,
    targets: d.targets,
    media: d.media,
    options: d.options,
    note: d.note ?? '',
    sendMode: d.schedule.mode === 'now' ? 'now' : 'schedule',
    sendAt: planned && !isBefore(planned, new Date()) ? planned : defaultSendAt(),
    deleteOn: d.schedule.deleteOn,
    deleteMode: d.schedule.deleteMode,
    deleteAfter: d.schedule.deleteAfterHours,
    deleteAt: d.schedule.deleteAt ? new Date(d.schedule.deleteAt) : null
  }
}

function defaultSendAt(): Date {
  return startOfMinute(addMinutes(setMinutes(new Date(), 0), 60))
}

function hoursLabel(h: number): string {
  if (h < 24) return `${h}h`
  if (h % 24 === 0) return h === 168 ? '7 dias' : `${h / 24} dia${h > 24 ? 's' : ''}`
  return `${h}h`
}

function Step({ n, title, done, children, extra }: { n: number; title: string; done: boolean; children: ReactNode; extra?: ReactNode }) {
  return (
    <Card className="composer-step">
      <div className="composer-step__head">
        <span className={clsx('composer-step__num', done && 'is-done')}>{done ? <CheckCircle2 size={16} /> : n}</span>
        <h3>{title}</h3>
        <div className="grow" />
        {extra}
      </div>
      {children}
    </Card>
  )
}

export function ComposerPage() {
  const params = useApp((s) => s.params.composer)
  const navigate = useApp((s) => s.navigate)
  const setDirty = useApp((s) => s.setComposerDirty)
  const settings = useApp((s) => s.settings)
  const premium = useApp((s) => !!s.telegram?.user?.premium)
  const chats = useChats((s) => s.list)
  const upsert = usePosts((s) => s.upsert)
  const upsertDraft = useDrafts((s) => s.upsert)
  const forgetDraft = useDrafts((s) => s.forget)
  const draftCount = useDrafts((s) => s.list.length)

  const editId = params?.editId
  const [loading, setLoading] = useState(!!editId || !!params?.draftId)
  const [original, setOriginal] = useState<Post | null>(null)
  const [source, setSource] = useState('')
  const [targets, setTargets] = useState<number[]>([])
  const [media, setMedia] = useState<MediaItem[]>([])
  const [sendMode, setSendMode] = useState<'schedule' | 'now'>('schedule')
  const [sendAt, setSendAt] = useState<Date | null>(defaultSendAt)
  const [deleteOn, setDeleteOn] = useState(false)
  const [deleteMode, setDeleteMode] = useState<'after' | 'at'>('after')
  const [deleteAfter, setDeleteAfter] = useState(24)
  const [deleteAt, setDeleteAt] = useState<Date | null>(null)
  const [options, setOptions] = useState<PostOptions>({
    silent: settings?.defaultSilent ?? false,
    disablePreview: settings?.defaultDisablePreview ?? false,
    pin: false
  })
  const [note, setNote] = useState('')
  const [previewId, setPreviewId] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [restoredDraft, setRestoredDraft] = useState(false)
  const [draftId, setDraftId] = useState<number | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const initialMedia = useRef<Set<string>>(new Set())
  const ready = useRef(false)

  // Salvamento automático do rascunho (somente para posts novos)
  const draftIdRef = useRef<number | null>(null)
  const chainRef = useRef<Promise<void>>(Promise.resolve())
  const lastSavedRef = useRef<string | null>(null)
  const latestRef = useRef<Omit<DraftInput, 'id'> | null>(null) // edição ainda não enviada
  const closedRef = useRef(false) // virou post ou foi descartado: não salva mais

  const persist = (input: Omit<DraftInput, 'id'>): Promise<void> => {
    const run = async (): Promise<void> => {
      if (closedRef.current) return
      const json = JSON.stringify(input)
      if (json === lastSavedRef.current) {
        setSaveState('saved')
        return
      }
      setSaveState('saving')
      try {
        const d = await rpc('drafts.save', { draft: { ...input, id: draftIdRef.current ?? undefined } })
        draftIdRef.current = d.id
        lastSavedRef.current = json
        upsertDraft(d)
        setDraftId(d.id)
        setSavedAt(new Date())
        setSaveState('saved')
      } catch (err) {
        // Rascunho apagado em outra tela: o próximo salvamento cria um novo
        if (err instanceof RpcError && err.code === 'not_found') draftIdRef.current = null
        setSaveState('error')
      }
    }
    chainRef.current = chainRef.current.then(run, run)
    return chainRef.current
  }

  // ------------------------------------------------------------ inicialização
  useEffect(() => {
    const fill = (p: Post, asTemplate: boolean): void => {
      setSource(p.source)
      setTargets(p.targets.map((t) => t.chatId))
      setMedia(p.media)
      setOptions(p.options)
      setNote(p.note ?? '')
      if (!asTemplate) {
        const s = new Date(p.sendAt)
        setSendAt(isBefore(s, new Date()) ? defaultSendAt() : s)
        if (p.deleteAt) {
          setDeleteOn(true)
          setDeleteMode('at')
          setDeleteAt(new Date(p.deleteAt))
        }
      } else if (p.deleteAt) {
        const gapH = Math.round((new Date(p.deleteAt).getTime() - new Date(p.sendAt).getTime()) / 3_600_000)
        setDeleteOn(true)
        setDeleteMode('after')
        setDeleteAfter(Math.max(1, gapH))
      }
    }

    const finish = (): void => {
      ready.current = true
      setLoading(false)
    }

    if (editId) {
      rpc('posts.get', { id: editId })
        .then((p) => {
          setOriginal(p)
          initialMedia.current = new Set(p.media.map((m) => m.id))
          fill(p, false)
        })
        .catch((err) => {
          toast.error('Post não encontrado', errorMessage(err))
          navigate('queue')
        })
        .finally(finish)
      return
    }
    if (params?.draftId) {
      rpc('drafts.get', { id: params.draftId })
        .then((d) => {
          const v = draftToValues(d)
          setSource(v.source)
          setTargets(v.targets)
          setMedia(v.media)
          setOptions(v.options)
          setNote(v.note)
          setSendMode(v.sendMode)
          setSendAt(v.sendAt)
          setDeleteOn(v.deleteOn)
          setDeleteMode(v.deleteMode)
          setDeleteAfter(v.deleteAfter)
          setDeleteAt(v.deleteAt)
          draftIdRef.current = d.id
          lastSavedRef.current = JSON.stringify(toDraftInput(v))
          setDraftId(d.id)
          setSavedAt(new Date(d.updatedAt))
          setSaveState('saved')
          setRestoredDraft(true)
        })
        .catch((err) => {
          toast.error('Rascunho não encontrado', errorMessage(err))
          navigate('queue', { queueTab: 'drafts' })
        })
        .finally(finish)
      return
    }
    if (params?.template) {
      fill(params.template, true)
      if (params.template.media.length) toast.info('Post duplicado', 'Ajuste a data e confirme o novo agendamento.')
    } else if (params?.date) {
      const d = new Date(params.date)
      const base = setMinutes(setHours(d, 9), 0)
      setSendAt(isBefore(base, new Date()) ? defaultSendAt() : base)
    }
    finish()
  }, [])

  // Remove destinos que não existem mais na conta
  const selectedChats = useMemo(
    () => targets.map((id) => chats.find((c) => c.id === id)).filter(Boolean) as Chat[],
    [targets, chats]
  )

  // ------------------------------------------------------------ rascunho automático
  // Posts novos são salvos sozinhos no banco local (vários rascunhos, sobrevivem a
  // fechamentos inesperados). Na edição de um post agendado nada é salvo até confirmar.
  useEffect(() => {
    if (!ready.current) return
    if (editId) {
      setDirty(true)
      return
    }
    setDirty(false)
    const hasContent = !!source.trim() || targets.length > 0 || media.length > 0
    if (!hasContent && draftIdRef.current === null) return
    const input = toDraftInput({ source, targets, media, options, note, sendMode, sendAt, deleteOn, deleteMode, deleteAfter, deleteAt })
    if (JSON.stringify(input) === lastSavedRef.current) return
    latestRef.current = input
    setSaveState('pending')
    const t = setTimeout(() => {
      latestRef.current = null
      void persist(input)
    }, AUTOSAVE_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, targets, media, options, note, sendMode, sendAt, deleteOn, deleteMode, deleteAfter, deleteAt, editId, setDirty])

  // Ao sair da tela, grava imediatamente a última edição pendente
  useEffect(
    () => () => {
      setDirty(false)
      if (latestRef.current && !closedRef.current) void persist(latestRef.current)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setDirty]
  )

  // ------------------------------------------------------------ derivados
  const limit = media.length > 0 ? (premium ? 2048 : 1024) : 4096
  const length = telegramLength(source)
  const effectiveSend = sendMode === 'now' ? new Date() : sendAt
  const effectiveDelete = !deleteOn
    ? null
    : deleteMode === 'after'
      ? effectiveSend
        ? addHours(effectiveSend, deleteAfter)
        : null
      : deleteAt

  const errors = {
    targets: targets.length === 0 ? 'Escolha pelo menos um destino.' : null,
    content:
      length === 0 && media.length === 0
        ? 'Escreva um texto ou anexe uma imagem.'
        : length > limit
          ? `Texto acima do limite (${length}/${limit}).`
          : null,
    sendAt:
      sendMode === 'schedule' && (!sendAt || isBefore(sendAt, addMinutes(new Date(), -1)))
        ? 'Escolha uma data futura para a publicação.'
        : null,
    deleteAt:
      deleteOn && (!effectiveDelete || !effectiveSend || isBefore(effectiveDelete, addMinutes(effectiveSend, 1)))
        ? 'A exclusão deve ser pelo menos 1 minuto após a publicação.'
        : null
  }
  const firstError = Object.values(errors).find(Boolean)
  const previewChat = selectedChats.find((c) => c.id === previewId) ?? selectedChats[0] ?? null

  const checklist = [
    { label: 'Destino escolhido', ok: !errors.targets },
    { label: 'Conteúdo pronto', ok: !errors.content },
    { label: 'Data de publicação', ok: !errors.sendAt },
    ...(deleteOn ? [{ label: 'Exclusão programada', ok: !errors.deleteAt }] : [])
  ]

  // ------------------------------------------------------------ ações
  const removeMedia = (m: MediaItem): void => {
    setMedia((list) => list.filter((x) => x.id !== m.id))
    if (!initialMedia.current.has(m.id)) void rpc('media.discard', { ids: [m.id] }).catch(() => undefined)
  }

  const discard = async (): Promise<void> => {
    const ok = await confirm({
      title: editId ? 'Descartar alterações?' : 'Apagar este rascunho?',
      description: editId
        ? 'O post continuará como estava.'
        : 'O rascunho sai da lista de Rascunhos e o texto, os destinos e as imagens são apagados.',
      confirmLabel: 'Descartar',
      danger: true,
      level: 'single'
    })
    if (!ok) return
    if (!editId) {
      closedRef.current = true
      latestRef.current = null
      await chainRef.current
      const id = draftIdRef.current
      if (id !== null) {
        await rpc('drafts.remove', { id }).catch(() => undefined)
        forgetDraft(id)
      }
    }
    const newMedia = media.filter((m) => !initialMedia.current.has(m.id)).map((m) => m.id)
    if (newMedia.length) void rpc('media.discard', { ids: newMedia }).catch(() => undefined)
    setDirty(false)
    navigate(editId ? 'queue' : 'dashboard')
  }

  const submit = async (): Promise<void> => {
    setTouched(true)
    if (firstError) {
      toast.error('Confira o post', firstError)
      return
    }
    const sendDate = sendMode === 'now' ? new Date() : (sendAt as Date)
    const ok = await confirm({
      title: editId ? 'Salvar alterações?' : sendMode === 'now' ? 'Publicar agora?' : 'Confirmar agendamento',
      description:
        sendMode === 'now'
          ? 'O post será enviado assim que você confirmar.'
          : `O post será publicado ${friendlyDateTime(sendDate).toLowerCase()} usando sua conta.`,
      summary: (
        <ScheduleSummary
          source={source}
          chats={selectedChats}
          mediaCount={media.length}
          sendAt={sendDate}
          sendNow={sendMode === 'now'}
          deleteAt={effectiveDelete}
          options={options}
        />
      ),
      checks: [
        'Revisei o texto e a formatação na prévia',
        `Os ${selectedChats.length} destino(s) estão corretos`,
        sendMode === 'now' ? 'Quero publicar imediatamente' : 'A data e a hora de publicação estão corretas',
        ...(effectiveDelete ? ['A exclusão automática está no horário certo'] : [])
      ],
      confirmLabel: editId ? 'Salvar' : sendMode === 'now' ? 'Publicar' : 'Agendar',
      icon: sendMode === 'now' ? <Rocket size={22} /> : <CalendarCheck size={22} />
    })
    if (!ok) return

    // Recalcula no momento da confirmação (o usuário pode ter demorado)
    const finalSend = sendMode === 'now' ? new Date() : (sendAt as Date)
    const finalDelete = !deleteOn ? null : deleteMode === 'after' ? addHours(finalSend, deleteAfter) : deleteAt
    const input: PostInput = {
      source,
      html: sourceToHtml(source),
      targets,
      mediaIds: media.map((m) => m.id),
      sendAt: finalSend.toISOString(),
      deleteAt: finalDelete ? finalDelete.toISOString() : null,
      options,
      note: note.trim() || null
    }
    setSubmitting(true)
    try {
      let post: Post
      if (editId) {
        post = await rpc('posts.update', { id: editId, post: input })
      } else {
        // Garante que o rascunho já existe/está em dia antes de convertê-lo em post
        latestRef.current = null
        await chainRef.current
        const fromDraft = draftIdRef.current ?? undefined
        post = await rpc('posts.create', { post: input, draftId: fromDraft })
        closedRef.current = true
        if (fromDraft) forgetDraft(fromDraft)
      }
      upsert(post)
      setDirty(false)
      toast.success(
        editId ? 'Alterações salvas' : sendMode === 'now' ? 'Enviando agora 🚀' : 'Post agendado ✅',
        sendMode === 'now' ? undefined : friendlyDateTime(post.sendAt)
      )
      navigate('queue', { focusPostId: post.id })
    } catch (err) {
      toast.error('Não foi possível salvar', errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const now = new Date()
  const sendPresets: { label: string; date: Date }[] = [
    { label: 'Em 30 min', date: startOfMinute(addMinutes(now, 30)) },
    { label: 'Em 1 hora', date: startOfMinute(addHours(now, 1)) },
    { label: 'Hoje 18:00', date: setMinutes(setHours(now, 18), 0) },
    { label: 'Hoje 21:00', date: setMinutes(setHours(now, 21), 0) },
    { label: 'Amanhã 09:00', date: setMinutes(setHours(addDays(now, 1), 9), 0) },
    { label: 'Amanhã 12:00', date: setMinutes(setHours(addDays(now, 1), 12), 0) }
  ].filter((p) => !isBefore(p.date, now))

  if (loading) {
    return (
      <div className="page-center">
        <Spinner size={28} />
      </div>
    )
  }

  if (original && !['scheduled', 'failed', 'cancelled', 'missed'].includes(original.status)) {
    return (
      <div className="page-center col" style={{ gap: 12 }}>
        <AlertCircle size={32} className="subtle" />
        <p>Este post já foi processado e não pode ser editado. Use “Duplicar”.</p>
        <Button onClick={() => navigate('queue')}>Voltar</Button>
      </div>
    )
  }

  return (
    <div className="composer">
      <div className="composer__main">
        <PageHeader
          icon={<PenSquare size={22} />}
          title={editId ? `Editar post #${editId}` : 'Novo post'}
          subtitle={
            editId ? (
              'Edite o conteúdo e confirme para reagendar.'
            ) : restoredDraft || saveState !== 'idle' ? (
              <span className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                {restoredDraft && (
                  <span className="badge badge--accent">
                    <FilePen size={12} /> {draftId ? `Rascunho #${draftId}` : 'Rascunho restaurado'}
                  </span>
                )}
                <span
                  className={clsx('composer-save', saveState === 'saved' && 'composer-save--saved', saveState === 'error' && 'composer-save--error')}
                  role="status"
                >
                  {saveState === 'error' ? (
                    <>
                      <CloudOff size={14} /> Não foi possível salvar o rascunho
                    </>
                  ) : saveState === 'saved' ? (
                    <>
                      <CheckCircle2 size={14} /> Rascunho salvo automaticamente{savedAt ? ` às ${fmt(savedAt, 'HH:mm')}` : ''}
                    </>
                  ) : saveState === 'idle' ? (
                    'continuando de onde você parou'
                  ) : (
                    <>
                      <Spinner size={12} /> Salvando rascunho…
                    </>
                  )}
                </span>
              </span>
            ) : (
              'Escreva, escolha os destinos e agende — veja a prévia ao lado. O rascunho é salvo sozinho.'
            )
          }
          actions={
            <div className="row" style={{ gap: 6 }}>
              {!editId && draftCount > 0 && (
                <Button variant="ghost" icon={<FilePen size={15} />} onClick={() => navigate('queue', { queueTab: 'drafts' })}>
                  Rascunhos ({draftCount})
                </Button>
              )}
              {(source || targets.length > 0 || media.length > 0 || editId || draftId) && (
                <Button variant="ghost" icon={<Trash2 size={15} />} onClick={() => void discard()}>
                  Descartar
                </Button>
              )}
            </div>
          }
        />

        <Step n={1} title="Destinos" done={!errors.targets}>
          <TargetPicker value={targets} onChange={setTargets} invalid={touched && !!errors.targets} />
          {touched && errors.targets && <p className="field__error">{errors.targets}</p>}
        </Step>

        <Step n={2} title="Conteúdo" done={!errors.content}>
          <Editor
            value={source}
            onChange={setSource}
            limit={limit}
            placeholder={'Escreva sua mensagem…\n\nUse a barra acima para **negrito**, __itálico__, ||spoiler|| e mais.'}
          />
          <MediaPanel items={media} onChange={setMedia} onRemove={removeMedia} />
          {media.length > 0 && (
            <p className="hint-line">
              Com imagens, o texto vira legenda (limite de {limit.toLocaleString('pt-BR')} caracteres).
              {media.length > 1 && ' Arraste para reordenar — a primeira é a capa do álbum.'}
            </p>
          )}
          {touched && errors.content && <p className="field__error">{errors.content}</p>}
        </Step>

        <Step n={3} title="Agendamento" done={!errors.sendAt && !errors.deleteAt}>
          <div className="schedule">
            <div className="schedule__block">
              <div className="schedule__label">
                <Send size={15} /> Publicar
              </div>
              <Segmented
                layoutId="send-mode"
                value={sendMode}
                onChange={setSendMode}
                options={[
                  { value: 'schedule', label: 'Agendar', icon: <CalendarCheck size={14} /> },
                  { value: 'now', label: 'Agora', icon: <Zap size={14} /> }
                ]}
              />
              {sendMode === 'schedule' ? (
                <motion.div className="col" style={{ gap: 10 }} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                  <DateTimePicker value={sendAt} onChange={setSendAt} min={new Date()} invalid={touched && !!errors.sendAt} />
                  <div className="chips">
                    {sendPresets.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className={clsx('chip', sendAt && p.date.getTime() === sendAt.getTime() && 'is-active')}
                        onClick={() => setSendAt(p.date)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <p className="hint-line">
                  <Zap size={14} /> Será publicado imediatamente após a confirmação.
                </p>
              )}
              {touched && errors.sendAt && <p className="field__error">{errors.sendAt}</p>}
            </div>

            <div className={clsx('schedule__block', !deleteOn && 'is-off')}>
              <Switch
                checked={deleteOn}
                onChange={setDeleteOn}
                label={
                  <span className="row" style={{ gap: 6 }}>
                    <Trash2 size={15} /> Apagar automaticamente
                  </span>
                }
                description="Remove a mensagem dos destinos no momento definido"
              />
              {deleteOn && (
                <motion.div className="col" style={{ gap: 10 }} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                  <Segmented
                    layoutId="delete-mode"
                    size="sm"
                    value={deleteMode}
                    onChange={setDeleteMode}
                    options={[
                      { value: 'after', label: 'Depois de…' },
                      { value: 'at', label: 'Em data específica' }
                    ]}
                  />
                  {deleteMode === 'after' ? (
                    <div className="chips">
                      {DELETE_PRESETS.map((h) => (
                        <button key={h} type="button" className={clsx('chip', deleteAfter === h && 'is-active')} onClick={() => setDeleteAfter(h)}>
                          {hoursLabel(h)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <DateTimePicker
                      value={deleteAt}
                      onChange={setDeleteAt}
                      min={effectiveSend ?? new Date()}
                      placeholder="Quando apagar"
                      invalid={touched && !!errors.deleteAt}
                    />
                  )}
                  {effectiveDelete && !errors.deleteAt && (
                    <p className="hint-line">
                      <Trash2 size={13} /> Será apagado: <b>{friendlyDateTime(effectiveDelete)}</b>
                    </p>
                  )}
                  {touched && errors.deleteAt && <p className="field__error">{errors.deleteAt}</p>}
                </motion.div>
              )}
            </div>
          </div>
        </Step>

        <Step n={4} title="Opções" done>
          <div className="options-grid">
            <Switch
              checked={options.silent}
              onChange={(v) => setOptions((o) => ({ ...o, silent: v }))}
              label="Envio silencioso"
              description="Membros recebem sem som de notificação"
            />
            <Switch
              checked={options.disablePreview}
              onChange={(v) => setOptions((o) => ({ ...o, disablePreview: v }))}
              label="Sem prévia de links"
              description="Não gera o cartão de pré-visualização"
              disabled={media.length > 0}
            />
            <Switch
              checked={options.pin}
              onChange={(v) => setOptions((o) => ({ ...o, pin: v }))}
              label="Fixar mensagem"
              description="Fixa no topo após publicar (requer permissão)"
            />
          </div>
          <Field
            label="Nota interna (opcional)"
            placeholder="Só você vê — ex.: campanha Black Friday"
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
          />
        </Step>
        <div style={{ height: 90 }} />
      </div>

      <aside className="composer__side">
        <div className="composer__side-head">
          <Eye size={16} />
          <h3>Prévia</h3>
          <div className="grow" />
          {selectedChats.length > 1 && (
            <div className="preview-targets">
              {selectedChats.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  className={clsx('preview-targets__btn', previewChat?.id === c.id && 'is-active')}
                  onClick={() => setPreviewId(c.id)}
                  title={c.title}
                >
                  <ChatAvatar id={c.id} title={c.title} kind={c.kind} size={24} />
                </button>
              ))}
            </div>
          )}
        </div>
        <TelegramPreview
          source={source}
          media={media}
          chat={previewChat}
          extraTargets={Math.max(0, selectedChats.length - 1)}
          sendAt={effectiveSend}
          options={options}
        />
        <div className="checklist">
          {checklist.map((c) => (
            <div key={c.label} className={clsx('checklist__item', c.ok && 'is-ok')}>
              {c.ok ? <CheckCircle2 size={15} /> : <Circle size={15} />}
              {c.label}
            </div>
          ))}
        </div>
      </aside>

      <motion.footer className="composer__bar" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <div className="composer__bar-info">
          {firstError && touched ? (
            <span className="composer__bar-error">
              <AlertCircle size={15} /> {firstError}
            </span>
          ) : (
            <span className="muted">
              {targets.length ? `${targets.length} destino(s)` : 'Nenhum destino'} ·{' '}
              {sendMode === 'now' ? 'publicação imediata' : sendAt ? friendlyDateTime(sendAt) : 'sem data'}
              {effectiveDelete && ` · apaga ${friendlyDateTime(effectiveDelete).toLowerCase()}`}
            </span>
          )}
        </div>
        <Button
          variant="primary"
          size="lg"
          loading={submitting}
          icon={editId ? <Save size={17} /> : sendMode === 'now' ? <Rocket size={17} /> : <CalendarCheck size={17} />}
          onClick={() => void submit()}
        >
          {editId ? 'Salvar alterações' : sendMode === 'now' ? 'Publicar agora' : 'Agendar post'}
        </Button>
      </motion.footer>
    </div>
  )
}
