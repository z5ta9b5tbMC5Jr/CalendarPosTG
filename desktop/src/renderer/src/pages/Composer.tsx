/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { addDays, addHours, addMinutes, isBefore, setHours, setMinutes, startOfMinute } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, CalendarCheck, CheckCircle2, Circle, CloudOff, Eye, FilePen, PenSquare, Rocket, Save, Send, SplitSquareVertical, Trash2, Zap } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Chat, Draft, DraftInput, MediaItem, Post, PostInput, PostOptions } from '@shared/types'
import { DateTimePicker } from '@/components/composer/DateTimePicker'
import { Editor } from '@/components/composer/Editor'
import { MediaPanel, type MediaPanelHandle } from '@/components/composer/MediaPanel'
import { ScheduleSummary } from '@/components/composer/ScheduleSummary'
import { TargetPicker } from '@/components/composer/TargetPicker'
import { TargetSchedule, type TargetTiming } from '@/components/composer/TargetSchedule'
import { TemplatePicker } from '@/components/templates/TemplatePicker'
import { suggestName, useTemplates } from '@/store/templates'
import { type TopicPick, TopicRows } from '@/components/composer/TopicSelect'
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
import { getLang, intlLocale, t, tn } from '@shared/i18n'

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
  perTarget: boolean
  timings: Record<number, TargetTiming>
  topics: Record<number, TopicPick>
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
      deleteAt: v.deleteAt ? v.deleteAt.toISOString() : null,
      perTarget: v.perTarget,
      targets: v.perTarget
        ? v.targets.map((id) => {
            const t = v.timings[id]
            return {
              chatId: id,
              sendAt: t?.sendAt ? t.sendAt.toISOString() : null,
              deleteMode: t?.deleteMode ?? 'default',
              deleteAt: t?.deleteAt ? t.deleteAt.toISOString() : null
            }
          })
        : [],
      topics: v.targets
        .filter((id) => v.topics[id])
        .map((id) => ({ chatId: id, topicId: v.topics[id].id, topicTitle: v.topics[id].title }))
    }
  }
}

/** Data futura ou null (horários vencidos de rascunhos/edições voltam a ser escolhidos) */
function future(iso: string | null | undefined): Date | null {
  if (!iso) return null
  const d = new Date(iso)
  return isBefore(d, new Date()) ? null : d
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
    deleteAt: d.schedule.deleteAt ? new Date(d.schedule.deleteAt) : null,
    perTarget: !!d.schedule.perTarget,
    timings: Object.fromEntries(
      (d.schedule.targets ?? []).map((t) => [
        t.chatId,
        { sendAt: future(t.sendAt), deleteMode: t.deleteMode, deleteAt: t.deleteAt ? new Date(t.deleteAt) : null }
      ])
    ),
    topics: Object.fromEntries((d.schedule.topics ?? []).map((t) => [t.chatId, { id: t.topicId, title: t.topicTitle }]))
  }
}

function defaultSendAt(): Date {
  return startOfMinute(addMinutes(setMinutes(new Date(), 0), 60))
}

function hoursLabel(h: number): string {
  if (h < 24) return `${h}h`
  if (h % 24 === 0) return tn(h / 24, '{n} dia', '{n} dias')
  return `${h}h`
}

/** "Hoje, 14:30" dentro de uma frase ("hoje, 14:30"; em inglês só Today/Tomorrow/Yesterday ficam minúsculos) */
function inlineWhen(d: Date): string {
  const s = friendlyDateTime(d)
  return getLang() === 'en' ? s.replace(/^(Today|Tomorrow|Yesterday)\b/, (m) => m.toLowerCase()) : s.toLowerCase()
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
  const mediaPanel = useRef<MediaPanelHandle>(null)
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
  // Horário por destino
  const [perTarget, setPerTarget] = useState(false)
  const [timings, setTimings] = useState<Record<number, TargetTiming>>({})
  // Tópico de cada grupo com tópicos
  const [topics, setTopics] = useState<Record<number, TopicPick>>({})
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
  // O que aparece na tela: salvamentos rápidos (quase todos) não piscam "Salvando…";
  // o indicador só surge se o salvamento demorar de verdade.
  const [shownSave, setShownSave] = useState<SaveState>('idle')
  useEffect(() => {
    if (saveState === 'pending' || saveState === 'saving') {
      const t = setTimeout(() => setShownSave('saving'), 1200)
      return () => clearTimeout(t)
    }
    setShownSave(saveState)
  }, [saveState])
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
      setTopics(
        Object.fromEntries(
          p.targets.filter((t) => t.topicId && t.topicTitle).map((t) => [t.chatId, { id: t.topicId as number, title: t.topicTitle as string }])
        )
      )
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
        // Destinos com horários diferentes entre si: abre no modo "horário por destino"
        const distinct = new Set(p.targets.map((t) => `${t.sendAt}|${t.deleteAt}`))
        if (p.targets.length > 1 && distinct.size > 1) {
          setPerTarget(true)
          setDeleteOn(false)
          setTimings(
            Object.fromEntries(
              p.targets.map((t) => [
                t.chatId,
                {
                  sendAt: future(t.sendAt) ?? defaultSendAt(),
                  deleteMode: t.deleteAt ? ('at' as const) : ('none' as const),
                  deleteAt: t.deleteAt ? new Date(t.deleteAt) : null
                }
              ])
            )
          )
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
          toast.error(t('Post não encontrado'), errorMessage(err))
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
          setPerTarget(v.perTarget)
          setTimings(v.timings)
          setTopics(v.topics)
          draftIdRef.current = d.id
          lastSavedRef.current = JSON.stringify(toDraftInput(v))
          setDraftId(d.id)
          setSavedAt(new Date(d.updatedAt))
          setSaveState('saved')
          setRestoredDraft(true)
        })
        .catch((err) => {
          toast.error(t('Rascunho não encontrado'), errorMessage(err))
          navigate('queue', { queueTab: 'drafts' })
        })
        .finally(finish)
      return
    }
    if (params?.template) {
      fill(params.template, true)
      if (!params.templateName && params.template.media.length) toast.info(t('Post duplicado'), t('Ajuste a data e confirme o novo agendamento.'))
    } else if (params?.targets?.length) {
      setTargets(params.targets)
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

  useEffect(() => {
    if (!perTarget) return
    setTimings((prev) => {
      const missing = targets.filter((id) => !prev[id])
      if (!missing.length) return prev
      const next = { ...prev }
      for (const id of missing) next[id] = { sendAt: sendAt, deleteMode: 'default', deleteAt: null }
      return next
    })
  }, [perTarget, targets, sendAt])

  // Grupos com tópicos: já vem com o tópico padrão salvo em "Canais e grupos"
  const forumChats = selectedChats.filter((c) => c.forum)
  useEffect(() => {
    const missing = forumChats.filter((c) => !topics[c.id] && c.defaultTopicId && c.defaultTopicTitle)
    if (!missing.length) return
    setTopics((prev) => {
      const next = { ...prev }
      for (const c of missing) next[c.id] = { id: c.defaultTopicId as number, title: c.defaultTopicTitle as string }
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forumChats.map((c) => c.id).join(','), chats])
  const missingTopics = forumChats.filter((c) => !topics[c.id])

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
    const input = toDraftInput({ source, targets, media, options, note, sendMode, sendAt, deleteOn, deleteMode, deleteAfter, deleteAt, perTarget, timings, topics })
    if (JSON.stringify(input) === lastSavedRef.current) return
    latestRef.current = input
    setSaveState('pending')
    const t = setTimeout(() => {
      latestRef.current = null
      void persist(input)
    }, AUTOSAVE_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, targets, media, options, note, sendMode, sendAt, deleteOn, deleteMode, deleteAfter, deleteAt, perTarget, timings, topics, editId, setDirty])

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

  // Horário por destino só faz sentido agendando para 2+ destinos
  const usePerTarget = perTarget && sendMode === 'schedule' && targets.length > 1
  /** Regra geral de exclusão aplicada a um envio (opção "Padrão" de cada destino) */
  const defaultDeleteFor = (send: Date): Date | null =>
    !deleteOn ? null : deleteMode === 'after' ? addHours(send, deleteAfter) : deleteAt
  /** Plano final de cada destino: quando envia e quando apaga */
  const plan = selectedChats.map((c) => {
    const t = timings[c.id]
    const send = usePerTarget ? (t?.sendAt ?? null) : effectiveSend
    const del = !send
      ? null
      : !usePerTarget || !t || t.deleteMode === 'default'
        ? defaultDeleteFor(send)
        : t.deleteMode === 'none'
          ? null
          : t.deleteAt
    return { chat: c, sendAt: send, deleteAt: del, ownDelete: usePerTarget && t?.deleteMode === 'at' }
  })
  const targetErrors: Record<number, string> = {}
  if (usePerTarget) {
    for (const p of plan) {
      if (!p.sendAt || isBefore(p.sendAt, addMinutes(new Date(), -1))) targetErrors[p.chat.id] = t('Escolha uma data futura para este destino.')
      else if (p.ownDelete && !p.deleteAt) targetErrors[p.chat.id] = t('Escolha quando apagar neste destino.')
      else if (p.deleteAt && isBefore(p.deleteAt, addMinutes(p.sendAt, 1)))
        targetErrors[p.chat.id] = t('A exclusão deve ser pelo menos 1 minuto após a publicação deste destino.')
    }
  }
  const planSends = plan.map((p) => p.sendAt).filter((d): d is Date => !!d)
  const firstSend = planSends.length ? new Date(Math.min(...planSends.map((d) => d.getTime()))) : null
  const lastSend = planSends.length ? new Date(Math.max(...planSends.map((d) => d.getTime()))) : null

  const errors = {
    targets: targets.length === 0 ? t('Escolha pelo menos um destino.') : null,
    topics: missingTopics.length
      ? t('Escolha o tópico de {names}.', { names: missingTopics.map((c) => c.title).join(', ') })
      : null,
    content:
      length === 0 && media.length === 0
        ? t('Escreva um texto ou anexe uma imagem.')
        : length > limit
          ? t('Texto acima do limite ({length}/{limit}).', { length, limit })
          : null,
    sendAt: usePerTarget
      ? Object.keys(targetErrors).length
        ? t('Confira os horários de cada destino.')
        : null
      : sendMode === 'schedule' && (!sendAt || isBefore(sendAt, addMinutes(new Date(), -1)))
        ? t('Escolha uma data futura para a publicação.')
        : null,
    deleteAt: usePerTarget
      ? deleteOn && deleteMode === 'at' && !deleteAt
        ? t('Escolha a data da exclusão padrão.')
        : null
      : deleteOn && (!effectiveDelete || !effectiveSend || isBefore(effectiveDelete, addMinutes(effectiveSend, 1)))
        ? t('A exclusão deve ser pelo menos 1 minuto após a publicação.')
        : null
  }
  const firstError = Object.values(errors).find(Boolean)
  const previewChat = selectedChats.find((c) => c.id === previewId) ?? selectedChats[0] ?? null

  const checklist = [
    { label: t('Destino escolhido'), ok: !errors.targets },
    ...(forumChats.length ? [{ label: t('Tópicos dos grupos'), ok: !errors.topics }] : []),
    { label: t('Conteúdo pronto'), ok: !errors.content },
    { label: usePerTarget ? t('Horários dos destinos') : t('Data de publicação'), ok: !errors.sendAt },
    ...(deleteOn ? [{ label: t('Exclusão programada'), ok: !errors.deleteAt }] : [])
  ]

  // ------------------------------------------------------------ ações
  const removeMedia = (m: MediaItem): void => {
    setMedia((list) => list.filter((x) => x.id !== m.id))
    if (!initialMedia.current.has(m.id)) void rpc('media.discard', { ids: [m.id] }).catch(() => undefined)
  }

  const discard = async (): Promise<void> => {
    const ok = await confirm({
      title: editId ? t('Descartar alterações?') : t('Apagar este rascunho?'),
      description: editId
        ? t('O post continuará como estava.')
        : t('O rascunho sai da lista de Rascunhos e o texto, os destinos e as imagens são apagados.'),
      confirmLabel: t('Descartar'),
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
      toast.error(t('Confira o post'), firstError)
      return
    }
    const sendDate = sendMode === 'now' ? new Date() : usePerTarget ? (firstSend as Date) : (sendAt as Date)
    const spread = usePerTarget && firstSend && lastSend && firstSend.getTime() !== lastSend.getTime()
    const anyDelete = plan.some((p) => p.deleteAt)
    const ok = await confirm({
      title: editId ? t('Salvar alterações?') : sendMode === 'now' ? t('Publicar agora?') : t('Confirmar agendamento'),
      description:
        sendMode === 'now'
          ? t('O post será enviado assim que você confirmar.')
          : spread
            ? t('Cada destino será publicado no próprio horário, de {from} a {to}.', { from: inlineWhen(firstSend), to: inlineWhen(lastSend) })
            : t('O post será publicado {when} usando sua conta.', { when: inlineWhen(sendDate) }),
      summary: (
        <ScheduleSummary
          source={source}
          chats={selectedChats}
          mediaCount={media.length}
          sendAt={sendDate}
          sendNow={sendMode === 'now'}
          deleteAt={effectiveDelete}
          options={options}
          plan={usePerTarget ? plan.map((p) => ({ chat: p.chat, sendAt: p.sendAt as Date, deleteAt: p.deleteAt })) : undefined}
          topics={Object.fromEntries(forumChats.map((c) => [c.id, topics[c.id]?.title ?? '']))}
        />
      ),
      checks: [
        t('Revisei o texto e a formatação na prévia'),
        tn(selectedChats.length, 'O destino está correto', 'Os {n} destinos estão corretos'),
        ...(forumChats.length ? [t('O tópico de cada grupo está certo')] : []),
        sendMode === 'now'
          ? t('Quero publicar imediatamente')
          : usePerTarget
            ? t('O horário de cada destino está correto')
            : t('A data e a hora de publicação estão corretas'),
        ...((usePerTarget ? anyDelete : effectiveDelete) ? [t('A exclusão automática está no horário certo')] : [])
      ],
      confirmLabel: editId ? t('Salvar') : sendMode === 'now' ? t('Publicar') : t('Agendar'),
      icon: sendMode === 'now' ? <Rocket size={22} /> : <CalendarCheck size={22} />
    })
    if (!ok) return

    // Recalcula no momento da confirmação (o usuário pode ter demorado)
    const finalSend = sendMode === 'now' ? new Date() : usePerTarget ? (firstSend as Date) : (sendAt as Date)
    const finalDelete = !deleteOn ? null : deleteMode === 'after' ? addHours(finalSend, deleteAfter) : deleteAt
    const input: PostInput = {
      source,
      html: sourceToHtml(source),
      targets,
      mediaIds: media.map((m) => m.id),
      sendAt: finalSend.toISOString(),
      deleteAt: usePerTarget ? null : finalDelete ? finalDelete.toISOString() : null,
      // Cada destino leva o próprio envio e a própria exclusão (sempre explícita)
      schedules: usePerTarget
        ? plan.map((p) => ({
            chatId: p.chat.id,
            sendAt: (p.sendAt as Date).toISOString(),
            deleteAt: p.deleteAt ? p.deleteAt.toISOString() : null
          }))
        : undefined,
      topics: forumChats.map((c) => ({ chatId: c.id, topicId: topics[c.id].id, topicTitle: topics[c.id].title })),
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
        editId ? t('Alterações salvas') : sendMode === 'now' ? t('Enviando agora 🚀') : t('Post agendado ✅'),
        sendMode === 'now' ? undefined : friendlyDateTime(post.sendAt)
      )
      navigate('queue', { focusPostId: post.id })
    } catch (err) {
      toast.error(t('Não foi possível salvar'), errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const dayTime = getLang() === 'en' ? 'MM/dd HH:mm' : 'dd/MM HH:mm'
  const now = new Date()
  const sendPresets: { label: string; date: Date }[] = [
    { label: t('Em 30 min'), date: startOfMinute(addMinutes(now, 30)) },
    { label: t('Em 1 hora'), date: startOfMinute(addHours(now, 1)) },
    { label: t('Hoje {time}', { time: '18:00' }), date: setMinutes(setHours(now, 18), 0) },
    { label: t('Hoje {time}', { time: '21:00' }), date: setMinutes(setHours(now, 21), 0) },
    { label: t('Amanhã {time}', { time: '09:00' }), date: setMinutes(setHours(addDays(now, 1), 9), 0) },
    { label: t('Amanhã {time}', { time: '12:00' }), date: setMinutes(setHours(addDays(now, 1), 12), 0) }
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
        <p>{t('Este post já foi processado e não pode ser editado. Use “Duplicar”.')}</p>
        <Button onClick={() => navigate('queue')}>{t('Voltar')}</Button>
      </div>
    )
  }

  return (
    <div className="composer">
      <div className="composer__main">
        <PageHeader
          icon={<PenSquare size={22} />}
          title={editId ? t('Editar post #{id}', { id: editId }) : t('Novo post')}
          subtitle={
            editId ? (
              t('Edite o conteúdo e confirme para reagendar.')
            ) : restoredDraft || shownSave !== 'idle' ? (
              <span className="composer-sub">
                {restoredDraft && (
                  <span className="badge badge--accent">
                    <FilePen size={12} /> {draftId ? t('Rascunho #{id}', { id: draftId }) : t('Rascunho restaurado')}
                  </span>
                )}
                <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={shownSave === 'saved' ? `saved-${savedAt?.getTime() ?? 0}` : shownSave}
                  className={clsx('composer-save', shownSave === 'saved' && 'composer-save--saved', shownSave === 'error' && 'composer-save--error')}
                  role="status"
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.16 }}
                >
                  {shownSave === 'error' ? (
                    <>
                      <CloudOff size={14} /> {t('Não foi possível salvar o rascunho')}
                    </>
                  ) : shownSave === 'saved' ? (
                    <>
                      <CheckCircle2 size={14} /> {savedAt ? t('Rascunho salvo às {time}', { time: fmt(savedAt, 'HH:mm') }) : t('Rascunho salvo')}
                    </>
                  ) : shownSave === 'idle' ? (
                    t('continuando de onde você parou')
                  ) : (
                    <>
                      <Spinner size={12} /> {t('Salvando rascunho…')}
                    </>
                  )}
                </motion.span>
                </AnimatePresence>
              </span>
            ) : (
              <span className="composer-sub">{t('Escreva, escolha os destinos e agende — veja a prévia ao lado. O rascunho é salvo sozinho.')}</span>
            )
          }
          actions={
            <div className="row" style={{ gap: 6 }}>
              <TemplatePicker
                hasContent={!!source.trim() || media.length > 0}
                onSaveCurrent={
                  source.trim() || media.length > 0
                    ? () =>
                        useTemplates.getState().ask({
                          suggestedName: suggestName(source),
                          source,
                          options,
                          note: note.trim() || null,
                          targets,
                          topics: forumChats
                            .filter((c) => topics[c.id])
                            .map((c) => ({ chatId: c.id, topicId: topics[c.id].id, topicTitle: topics[c.id].title })),
                          mediaIds: media.map((m) => m.id)
                        })
                    : undefined
                }
              />
              {!editId && draftCount > 0 && (
                <Button variant="ghost" icon={<FilePen size={15} />} onClick={() => navigate('queue', { queueTab: 'drafts' })}>
                  {t('Rascunhos ({count})', { count: draftCount })}
                </Button>
              )}
              {(source || targets.length > 0 || media.length > 0 || editId || draftId) && (
                <Button variant="ghost" icon={<Trash2 size={15} />} onClick={() => void discard()}>
                  {t('Descartar')}
                </Button>
              )}
            </div>
          }
        />

        <Step n={1} title={t('Destinos')} done={!errors.targets && !errors.topics}>
          <TargetPicker value={targets} onChange={setTargets} invalid={touched && !!errors.targets} />
          {touched && errors.targets && <p className="field__error">{errors.targets}</p>}
          <TopicRows
            chats={forumChats}
            value={topics}
            touched={touched}
            onChange={(id, tp) =>
              setTopics((prev) => {
                const next = { ...prev }
                if (tp) next[id] = tp
                else delete next[id]
                return next
              })
            }
          />
          {touched && errors.topics && <p className="field__error">{errors.topics}</p>}
        </Step>

        <Step n={2} title={t('Conteúdo')} done={!errors.content}>
          <Editor
            value={source}
            onChange={setSource}
            limit={limit}
            placeholder={[
              t('Escreva sua mensagem…'),
              '',
              t('Use a barra acima para **negrito**, __itálico__, ||spoiler|| e mais.'),
              t('Ou cole com Ctrl+V um post copiado do Telegram: a formatação vem junto.')
            ].join('\n')}
            onPasteImages={(files) => mediaPanel.current?.paste(files)}
          />
          <MediaPanel ref={mediaPanel} items={media} onChange={setMedia} onRemove={removeMedia} />
          {media.length > 0 && (
            <p className="hint-line">
              {t('Com imagens, o texto vira legenda (limite de {limit} caracteres).', { limit: limit.toLocaleString(intlLocale()) })}
              {media.length > 1 && ` ${t('Arraste para reordenar — a primeira é a capa do álbum.')}`}
            </p>
          )}
          {touched && errors.content && <p className="field__error">{errors.content}</p>}
        </Step>

        <Step n={3} title={t('Agendamento')} done={!errors.sendAt && !errors.deleteAt}>
          <div className="schedule">
            <div className="schedule__block">
              <div className="schedule__label">
                <Send size={15} /> {t('Publicar')}
              </div>
              <Segmented
                layoutId="send-mode"
                value={sendMode}
                onChange={setSendMode}
                options={[
                  { value: 'schedule', label: t('Agendar'), icon: <CalendarCheck size={14} /> },
                  { value: 'now', label: t('Agora'), icon: <Zap size={14} /> }
                ]}
              />
              {sendMode === 'schedule' ? (
                <motion.div className="col" style={{ gap: 10 }} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                  {usePerTarget && <span className="schedule__sublabel">{t('Horário base · usado ao escalonar e para novos destinos')}</span>}
                  <DateTimePicker value={sendAt} onChange={setSendAt} min={new Date()} invalid={!usePerTarget && touched && !!errors.sendAt} />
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
                  <Zap size={14} /> {t('Será publicado imediatamente após a confirmação.')}
                </p>
              )}
              {sendMode === 'schedule' && (
                <div className={clsx('per-target-toggle', targets.length < 2 && 'is-disabled')}>
                  <Switch
                    checked={usePerTarget}
                    disabled={targets.length < 2}
                    onChange={setPerTarget}
                    label={
                      <span className="row" style={{ gap: 6 }}>
                        <SplitSquareVertical size={15} /> {t('Horário por destino')}
                      </span>
                    }
                    description={targets.length < 2 ? t('Escolha 2 ou mais destinos para usar') : t('Cada canal/grupo com o próprio horário')}
                  />
                </div>
              )}
              {touched && errors.sendAt && !usePerTarget && <p className="field__error">{errors.sendAt}</p>}
            </div>

            <div className={clsx('schedule__block', !deleteOn && 'is-off')}>
              <Switch
                checked={deleteOn}
                onChange={setDeleteOn}
                label={
                  <span className="row" style={{ gap: 6 }}>
                    <Trash2 size={15} /> {t('Apagar automaticamente')}
                  </span>
                }
                description={usePerTarget ? t('Regra padrão: cada destino conta a partir do próprio envio') : t('Remove a mensagem dos destinos no momento definido')}
              />
              {deleteOn && (
                <motion.div className="col" style={{ gap: 10 }} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                  <Segmented
                    layoutId="delete-mode"
                    size="sm"
                    value={deleteMode}
                    onChange={setDeleteMode}
                    options={[
                      { value: 'after', label: t('Depois de…') },
                      { value: 'at', label: t('Em data específica') }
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
                      placeholder={t('Quando apagar')}
                      invalid={touched && !!errors.deleteAt}
                    />
                  )}
                  {effectiveDelete && !errors.deleteAt && !usePerTarget && (
                    <p className="hint-line">
                      <Trash2 size={13} /> {t('Será apagado:')} <b>{friendlyDateTime(effectiveDelete)}</b>
                    </p>
                  )}
                  {touched && errors.deleteAt && <p className="field__error">{errors.deleteAt}</p>}
                </motion.div>
              )}
            </div>
            <AnimatePresence initial={false}>
              {usePerTarget && (
                <TargetSchedule
                  key="tsched"
                  chats={selectedChats}
                  timings={timings}
                  base={sendAt}
                  defaultDelete={defaultDeleteFor}
                  errors={targetErrors}
                  touched={touched}
                  onChange={(id, patch) => setTimings((prev) => ({ ...prev, [id]: { ...(prev[id] ?? { sendAt, deleteMode: 'default', deleteAt: null }), ...patch } }))}
                  onReplace={setTimings}
                />
              )}
            </AnimatePresence>
            {touched && errors.sendAt && usePerTarget && <p className="field__error schedule__full">{errors.sendAt}</p>}
          </div>
        </Step>

        <Step n={4} title={t('Opções')} done>
          <div className="options-grid">
            <Switch
              checked={options.silent}
              onChange={(v) => setOptions((o) => ({ ...o, silent: v }))}
              label={t('Envio silencioso')}
              description={t('Membros recebem sem som de notificação')}
            />
            <Switch
              checked={options.disablePreview}
              onChange={(v) => setOptions((o) => ({ ...o, disablePreview: v }))}
              label={t('Sem prévia de links')}
              description={t('Não gera o cartão de pré-visualização')}
              disabled={media.length > 0}
            />
            <Switch
              checked={options.pin}
              onChange={(v) => setOptions((o) => ({ ...o, pin: v }))}
              label={t('Fixar mensagem')}
              description={t('Fixa no topo após publicar (requer permissão)')}
            />
          </div>
          <Field
            label={t('Nota interna (opcional)')}
            placeholder={t('Só você vê — ex.: campanha Black Friday')}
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
          <h3>{t('Prévia')}</h3>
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
          sendAt={usePerTarget ? (plan.find((p) => p.chat.id === previewChat?.id)?.sendAt ?? effectiveSend) : effectiveSend}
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
              {targets.length ? tn(targets.length, '{n} destino', '{n} destinos') : t('Nenhum destino')} ·{' '}
              {sendMode === 'now'
                ? t('publicação imediata')
                : usePerTarget && firstSend && lastSend && firstSend.getTime() !== lastSend.getTime()
                  ? t('horário por destino · de {from} a {to}', { from: fmt(firstSend, dayTime), to: fmt(lastSend, dayTime) })
                  : sendAt
                    ? friendlyDateTime(usePerTarget && firstSend ? firstSend : sendAt)
                    : t('sem data')}
              {!usePerTarget && effectiveDelete && ` · ${t('apaga {when}', { when: inlineWhen(effectiveDelete) })}`}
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
          {editId ? t('Salvar alterações') : sendMode === 'now' ? t('Publicar agora') : t('Agendar post')}
        </Button>
      </motion.footer>
    </div>
  )
}
