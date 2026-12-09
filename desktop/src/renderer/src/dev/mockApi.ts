/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * API simulada para desenvolvimento da interface SEM Electron/Telegram.
 *
 * Só é carregada quando `import.meta.env.DEV` é verdadeiro e o renderer roda
 * num navegador comum (sem o preload). Nunca entra no build de produção.
 *
 *   npm run dev:ui   → abre http://localhost:5173/?page=dashboard
 *   Parâmetros: ?page=composer|queue|calendar|channels|activity|settings
 *               ?page=composer&draft=4   (abre um rascunho de exemplo)
 *               ?theme=light   ?onboarding=1
 *
 * Desenvolvido por: Bypass-dev
 */
import type { CalendarPosApi } from '../../../preload/index'
import type { ActivityEntry, Chat, Draft, DraftInput, Folder, FolderInput, ForumTopic, MediaItem, Post, PostInput, PostStatus, Settings, TelegramStatus, UpdateStatus } from '@shared/types'

const qs = new URLSearchParams(location.search)
const now = Date.now()
const iso = (offsetMin: number): string => new Date(now + offsetMin * 60_000).toISOString()

const chats: Chat[] = [
  { id: -1001, kind: 'channel', title: 'Tech Insights BR', username: 'techinsightsbr', members: 48210, favorite: true, available: true, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1002, kind: 'channel', title: 'Promoções Relâmpago ⚡', username: 'promorelampago', members: 132900, favorite: true, available: true, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1003, kind: 'megagroup', title: 'Comunidade Dev Brasil', username: 'devbrasil', members: 8740, favorite: false, available: true, forum: true, defaultTopicId: 4, defaultTopicTitle: 'Vagas' },
  { id: -1006, kind: 'megagroup', title: 'Clube do Investidor', username: null, members: 1530, favorite: false, available: true, forum: true, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1004, kind: 'channel', title: 'Notícias do Dia', username: null, members: 2210, favorite: false, available: true, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1005, kind: 'group', title: 'Equipe Marketing', username: null, members: 14, favorite: false, available: true, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: 42, kind: 'self', title: 'Mensagens salvas', username: null, members: null, favorite: false, available: true, forum: false, defaultTopicId: null, defaultTopicTitle: null }
]

let seq = 20
function post(status: PostStatus, sendOffset: number, source: string, targets: number[], extra: Partial<Post> = {}): Post {
  const id = seq++
  return {
    id,
    source,
    html: '',
    options: { silent: false, disablePreview: false, pin: false },
    note: null,
    sendAt: iso(sendOffset),
    deleteAt: null,
    status,
    createdAt: iso(-600),
    updatedAt: iso(-60),
    media: [],
    targets: targets.map((cid, i) => ({
      id: id * 10 + i,
      chatId: cid,
      chatTitle: chats.find((c) => c.id === cid)!.title,
      status: status === 'sent' ? 'sent' : status === 'failed' ? 'failed' : 'pending',
      messageIds: [],
      error: status === 'failed' ? 'É preciso ser administrador com permissão de postar.' : null,
      sentAt: null,
      deletedAt: null,
      sendAt: (extra.sendAt as string | undefined) ?? iso(sendOffset),
      deleteAt: (extra.deleteAt as string | null | undefined) ?? null,
      topicId: null,
      topicTitle: null
    })),
    ...extra
  }
}

const posts: Post[] = [
  post('scheduled', 47, '🚀 **Lançamento hoje!** A nova versão do app chegou com __modo escuro__ e muito mais.\n\nConfira: https://exemplo.com', [-1001, -1003], { deleteAt: iso(47 + 24 * 60) }),
  post('scheduled', 180, '⚡ ||Cupom secreto|| liberado só para os primeiros 100: `BLACK50`', [-1002], { options: { silent: true, disablePreview: false, pin: true } }),
  post('scheduled', 60 * 20, '> Uma boa ideia hoje vale mais que uma ideia perfeita amanhã.\n\n#motivação', [-1004]),
  post('scheduled', 60 * 26, '📊 Relatório semanal da comunidade — participe da enquete!', [-1003, -1005]),
  post('scheduled', 60 * 72, 'Webinar gratuito: **Automação com Python** 🐍', [-1001, -1002, -1003, -1004]),
  post('sent', -90, '✅ Live encerrada! Obrigado a todos que participaram.', [-1001], { deleteAt: iso(60 * 5) }),
  post('sent', -60 * 26, 'Bom dia, pessoal! ☀️', [-1003]),
  post('failed', -30, 'Post de teste no grupo da equipe', [-1005]),
  post('missed', -60 * 5, 'Lembrete: reunião às 15h', [-1005]),
  post('deleted', -60 * 50, 'Oferta por tempo limitado 🔥', [-1002])
]

const noSchedule = { mode: 'at' as const, sendAt: null, deleteOn: false, deleteMode: 'after' as const, deleteAfterHours: 24, deleteAt: null }
// Pastas de demonstração
let folderSeq = 3
const folders: Folder[] = [
  { id: 1, name: 'Canais de vendas', color: 'amber', emoji: '🛒', position: 0, chatIds: [chats[1].id, chats[3].id], createdAt: iso(-9000), updatedAt: iso(-900) },
  { id: 2, name: 'Comunidades', color: 'emerald', emoji: '💬', position: 1, chatIds: chats.slice(2, 5).map((c) => c.id), createdAt: iso(-9000), updatedAt: iso(-900) }
]

let draftSeq = 5
const drafts: Draft[] = [
  {
    id: 4,
    source: '🚀 **Versão 2.0 chegou!**\n\nAgora com __modo escuro__, atalhos de teclado e ||uma surpresa para quem chegar primeiro||.\n\n> Obrigado a todos que testaram a versão beta 💜\n\nCupom de lançamento: `BETA2026`\n👉 [Baixe agora](https://exemplo.com)',
    targets: [-1001, -1003],
    options: { silent: false, disablePreview: true, pin: true },
    schedule: { mode: 'at', sendAt: null, deleteOn: true, deleteMode: 'after', deleteAfterHours: 24, deleteAt: null },
    note: null,
    media: [{ id: 'democover', mime: 'image/jpeg', size: 284_000, width: 1280, height: 720 }],
    createdAt: iso(-20),
    updatedAt: iso(-1)
  },
  { id: 3, source: '🎄 **Especial de fim de ano**\n\nPreparamos uma lista com os 10 melhores artigos de 2026. Qual foi o seu favorito?', targets: [-1001, -1003], options: { silent: false, disablePreview: false, pin: true }, schedule: { ...noSchedule, sendAt: iso(60 * 24 * 14), deleteOn: true, deleteAfterHours: 72 }, note: 'Revisar a lista com a equipe', media: [], createdAt: iso(-60 * 3), updatedAt: iso(-12) },
  { id: 2, source: '⚡ Promoção relâmpago: ||50% OFF|| só hoje!', targets: [-1002], options: { silent: true, disablePreview: false, pin: false }, schedule: noSchedule, note: null, media: [], createdAt: iso(-60 * 30), updatedAt: iso(-60 * 26) },
  { id: 1, source: 'Ideia: enquete sobre o próximo tema da live', targets: [], options: { silent: false, disablePreview: false, pin: false }, schedule: noSchedule, note: null, media: [], createdAt: iso(-60 * 72), updatedAt: iso(-60 * 50) }
]

function saveDraft(input: DraftInput): Draft {
  const existing = drafts.find((d) => d.id === input.id)
  const media: MediaItem[] = input.mediaIds.map((id) => ({ id, mime: 'image/jpeg', size: 284_000, width: 1280, height: 720 }))
  const d: Draft = {
    id: existing?.id ?? draftSeq++,
    source: input.source,
    targets: input.targets,
    options: input.options,
    schedule: input.schedule,
    note: input.note,
    media,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
  if (existing) drafts.splice(drafts.indexOf(existing), 1)
  drafts.unshift(d)
  return d
}

const activity: ActivityEntry[] = [
  { id: 9, ts: iso(-2), level: 'success', kind: 'scheduled', message: 'Post #20 agendado para 2 destino(s).', postId: 20 },
  { id: 8, ts: iso(-30), level: 'error', kind: 'failed', message: 'Falha ao publicar o post #27.', postId: 27 },
  { id: 7, ts: iso(-90), level: 'success', kind: 'sent', message: 'Post #25 publicado com sucesso.', postId: 25 },
  { id: 6, ts: iso(-300), level: 'warning', kind: 'missed', message: 'Post #28 não foi enviado no horário (app fechado/offline).', postId: 28 },
  { id: 5, ts: iso(-60 * 26), level: 'success', kind: 'sent', message: 'Post #26 publicado com sucesso.', postId: 26 },
  { id: 4, ts: iso(-60 * 30), level: 'info', kind: 'deleted', message: 'Post #29 apagado automaticamente.', postId: 29 }
]

// ?update=downloaded|available|downloading|none — simula o atualizador
const updateMode = qs.get('update')
const demoUpdate: UpdateStatus = {
  state: updateMode === 'downloaded' ? 'downloaded' : updateMode === 'available' ? 'available' : updateMode === 'downloading' ? 'downloading' : 'not-available',
  currentVersion: '0.1.0',
  version: updateMode ? '0.2.0' : null,
  releaseNotes: updateMode ? '• Rascunhos ilimitados com salvamento automático\n• Atualizações automáticas pelo GitHub\n• Correções e melhorias de desempenho' : null,
  releaseDate: null,
  percent: updateMode === 'downloading' ? 64 : null,
  error: null,
  checkedAt: new Date(Date.now() - 4 * 60_000).toISOString(),
  reason: null,
  manual: qs.get('manual') === '1',
  releaseUrl: updateMode ? 'https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG/releases' : null
}

let settings: Settings = {
  theme: qs.get('theme') === 'light' ? 'light' : 'dark',
  accent: 'violet',
  confirmLevel: 'triple',
  closeToTray: true,
  launchAtStartup: false,
  notifications: true,
  missedGraceMinutes: 60,
  defaultSilent: false,
  defaultDisablePreview: false,
  reduceMotion: false,
  autoUpdate: true
}

const user = { id: 7, firstName: 'Ana', lastName: 'Souza', username: 'anasouza', phoneMasked: '•••• 4321', premium: false, avatar: null }
let telegram: TelegramStatus = qs.has('onboarding')
  ? { state: 'unconfigured', configured: false, authorized: false, user: null }
  : { state: 'ready', configured: true, authorized: true, user }

// Imagem ilustrativa (SVG) usada como anexo no modo demonstração
const DEMO_IMAGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#2563eb"/></linearGradient>
<radialGradient id="r" cx=".5" cy=".25" r=".55"><stop offset="0" stop-color="#f0abfc" stop-opacity=".5"/><stop offset="1" stop-color="#f0abfc" stop-opacity="0"/></radialGradient></defs>
<rect width="1280" height="720" fill="url(#g)"/><rect width="1280" height="720" fill="url(#r)"/>
<circle cx="1120" cy="620" r="240" fill="#fff" fill-opacity=".06"/><circle cx="150" cy="110" r="150" fill="#fff" fill-opacity=".06"/>
<g transform="translate(572 150) scale(2.1)"><path d="M13 31 L50 17 L27 36.5 Z" fill="#fff"/><path d="M27 36.5 L50 17 L42 47 L30.5 39.5 Z" fill="#ece8ff"/><path d="M27 36.5 L30.5 39.5 L27 45 Z" fill="#c4bcff"/></g>
<text x="640" y="420" font-family="Segoe UI, Arial" font-size="96" font-weight="800" fill="#fff" text-anchor="middle">Versão 2.0</text>
<text x="640" y="482" font-family="Segoe UI, Arial" font-size="34" fill="#fff" fill-opacity=".88" text-anchor="middle">Modo escuro · atalhos · muito mais</text>
</svg>`
const DEMO_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DEMO_IMAGE_SVG)}`
const demoMedia = (): MediaItem => ({ id: `demo${Math.random().toString(16).slice(2, 8)}`, mime: 'image/jpeg', size: 284_000, width: 1280, height: 720, thumb: DEMO_IMAGE })

const delay = <T,>(v: T, ms = 120): Promise<T> => new Promise((r) => setTimeout(() => r(v), ms))
const ok = <T,>(result: T) => delay({ ok: true as const, result })

function handle(method: string, p: Record<string, unknown>): unknown {
  switch (method) {
    case 'auth.status':
      return telegram
    case 'settings.get':
      return settings
    case 'settings.set':
      settings = { ...settings, ...(p.values as Partial<Settings>) }
      return settings
    case 'chats.list':
    case 'chats.setFavorite':
      if (method === 'chats.setFavorite') {
        const c = chats.find((x) => x.id === p.id)
        if (c) c.favorite = Boolean(p.favorite)
      }
      return chats
    case 'chats.topics':
      return [
        { id: 1, title: 'Geral', iconColor: 0, closed: false, pinned: false },
        { id: 2, title: 'Avisos', iconColor: 0xffd67e, closed: true, pinned: true },
        { id: 3, title: 'Dúvidas', iconColor: 0x6fb9f0, closed: false, pinned: false },
        { id: 4, title: 'Vagas', iconColor: 0x8eee98, closed: false, pinned: false },
        { id: 5, title: 'Off-topic', iconColor: 0xff93b2, closed: false, pinned: false }
      ] satisfies ForumTopic[]
    case 'chats.setDefaultTopic': {
      const c = chats.find((x) => x.id === p.id)
      if (c) Object.assign(c, { defaultTopicId: p.topicId ?? null, defaultTopicTitle: p.topicTitle ?? null })
      return chats
    }
    case 'chats.avatar':
      return null
    case 'posts.list':
      return posts
    case 'posts.get':
      return posts.find((x) => x.id === p.id)
    case 'posts.stats': {
      const counts: Record<string, number> = {}
      posts.forEach((x) => (counts[x.status] = (counts[x.status] ?? 0) + 1))
      return { counts, next: null, pendingDeletes: posts.filter((x) => x.status === 'sent' && x.deleteAt).length }
    }
    case 'drafts.list':
      return drafts
    case 'drafts.get':
      return drafts.find((d) => d.id === p.id)
    case 'drafts.save':
      return saveDraft(p.draft as DraftInput)
    case 'folders.list':
      return folders
    case 'folders.save': {
      const input = p.folder as FolderInput
      const now = new Date().toISOString()
      const existing = folders.find((f) => f.id === input.id)
      if (existing) {
        Object.assign(existing, { name: input.name, color: input.color, emoji: input.emoji, chatIds: [...new Set(input.chatIds)], updatedAt: now })
        return existing
      }
      const created: Folder = { id: folderSeq++, name: input.name, color: input.color, emoji: input.emoji, position: folders.length, chatIds: [...new Set(input.chatIds)], createdAt: now, updatedAt: now }
      folders.push(created)
      return created
    }
    case 'folders.setMember': {
      const f = folders.find((x) => x.id === p.folderId) as Folder
      const id = p.chatId as number
      f.chatIds = p.member ? [...new Set([...f.chatIds, id])] : f.chatIds.filter((x) => x !== id)
      return f
    }
    case 'folders.reorder':
      return folders
    case 'folders.remove': {
      const i = folders.findIndex((f) => f.id === p.id)
      if (i >= 0) folders.splice(i, 1)
      return true
    }
    case 'drafts.remove': {
      const i = drafts.findIndex((d) => d.id === p.id)
      if (i >= 0) drafts.splice(i, 1)
      return true
    }
    case 'posts.create': {
      if (typeof p.draftId === 'number') {
        const i = drafts.findIndex((d) => d.id === p.draftId)
        if (i >= 0) drafts.splice(i, 1)
      }
      const input = p.post as PostInput
      const created = post('scheduled', 0, input.source, input.targets, { sendAt: input.sendAt, deleteAt: input.deleteAt, options: input.options })
      // Horário por destino (mesma regra do backend: o post mostra o próximo envio)
      for (const tp of input.topics ?? []) {
        const t = created.targets.find((x) => x.chatId === tp.chatId)
        if (t) Object.assign(t, { topicId: tp.topicId, topicTitle: tp.topicTitle })
      }
      for (const sch of input.schedules ?? []) {
        const t = created.targets.find((x) => x.chatId === sch.chatId)
        if (t) Object.assign(t, { sendAt: sch.sendAt, deleteAt: sch.deleteAt })
      }
      if (input.schedules?.length) {
        created.sendAt = created.targets.map((t) => t.sendAt as string).sort()[0]
        created.deleteAt = created.targets.map((t) => t.deleteAt).filter((d): d is string => !!d).sort()[0] ?? null
      }
      posts.push(created)
      return created
    }
    case 'media.thumb':
      return DEMO_IMAGE
    case 'activity.list':
      return activity
    case 'auth.setCredentials':
      telegram = { state: 'logged_out', configured: true, authorized: false, user: null }
      return telegram
    case 'auth.sendCode':
      return { codeType: 'app', timeout: null }
    case 'auth.signIn':
      telegram = { state: 'ready', configured: true, authorized: true, user }
      return { status: 'ok', user }
    default:
      return true
  }
}

export function installMockApi(): void {
  const api: CalendarPosApi = {
    invoke: ((method: string, params?: Record<string, unknown>) => ok(handle(method, params ?? {}))) as CalendarPosApi['invoke'],
    on: () => () => undefined,
    backend: { state: () => delay('ready' as const), error: () => delay(null), onState: () => () => undefined },
    media: {
      pick: () => ok({ items: [demoMedia()], errors: [] }),
      importFiles: () => ok({ items: [], errors: ['Modo demonstração: anexos indisponíveis.'] })
    },
    app: {
      info: () =>
        delay({ name: 'CalendarPosTG', version: '0.1.0', electron: '45', chrome: '-', node: '-', platform: 'win32 x64', dataDir: '(demo)', secureStorage: true, author: 'Bypass-dev', credits: 'Desenvolvido por: Bypass-dev' }),
      openExternal: () => delay(false),
      openDataDir: () => delay(false),
      setTheme: () => delay(true),
      platform: 'win32' as CalendarPosApi['app']['platform']
    },
    update: {
      status: () => delay(demoUpdate),
      check: () => delay(demoUpdate),
      download: () => delay(demoUpdate),
      install: () => delay(demoUpdate),
      onStatus: () => () => undefined
    }
  }
  ;(window as unknown as { calendarpos: CalendarPosApi }).calendarpos = api

  const page = qs.get('page')
  const draft = Number(qs.get('draft'))
  if (page) {
    void import('@/store/app').then(({ useApp }) =>
      setTimeout(() => useApp.getState().navigate(page as never, draft ? { composer: { draftId: draft } } : {}), 400)
    )
  }
}
