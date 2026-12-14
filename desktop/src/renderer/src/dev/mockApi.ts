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
import type { AccountInfo, ActivityEntry, BulkParams, BulkResult, Chat, ClipboardTelegram, Draft, DraftInput, Folder, FolderInput, ForumTopic, MediaItem, Post, PostInput, PostStatus, Settings, TelegramStatus, Template, TemplateInput, UpdateStatus } from '@shared/types'

const qs = new URLSearchParams(location.search)
const now = Date.now()
const iso = (offsetMin: number): string => new Date(now + offsetMin * 60_000).toISOString()

const chats: Chat[] = [
  { id: -1001, kind: 'channel', title: 'Tech Insights BR', username: 'techinsightsbr', members: 48210, favorite: true, available: true, owner: true, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1002, kind: 'channel', title: 'Promoções Relâmpago ⚡', username: 'promorelampago', members: 132900, favorite: true, available: true, owner: true, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1003, kind: 'megagroup', title: 'Comunidade Dev Brasil', username: 'devbrasil', members: 8740, favorite: false, available: true, owner: false, forum: true, defaultTopicId: 4, defaultTopicTitle: 'Vagas' },
  { id: -1006, kind: 'megagroup', title: 'Clube do Investidor', username: null, members: 1530, favorite: false, available: true, owner: false, forum: true, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1004, kind: 'channel', title: 'Notícias do Dia', username: null, members: 2210, favorite: false, available: true, owner: false, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: -1005, kind: 'group', title: 'Equipe Marketing', username: null, members: 14, favorite: false, available: true, owner: false, forum: false, defaultTopicId: null, defaultTopicTitle: null },
  { id: 42, kind: 'self', title: 'Mensagens salvas', username: null, members: null, favorite: false, available: true, owner: false, forum: false, defaultTopicId: null, defaultTopicTitle: null }
]
// ?many: muitos canais, para testar listas grandes
if (qs.has('many')) {
  const names = ['Concurso Banco do Brasil', 'Polícia Federal', 'INSS Técnico', 'Caixa Escriturário', 'Receita Federal', 'TRT Analista', 'Petrobras Nível Médio', 'Correios Agente']
  for (let i = 0; i < 80; i++) {
    chats.push({ id: -5000 - i, kind: i % 5 === 0 ? 'megagroup' : 'channel', title: `${names[i % names.length]} ${i + 1}`, username: null, members: 40 + ((i * 937) % 9000), favorite: false, available: true, owner: i % 7 === 0, forum: false, defaultTopicId: null, defaultTopicTitle: null })
  }
}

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
      status: status === 'sent' ? 'sent' : status === 'deleted' ? 'deleted' : status === 'failed' ? 'failed' : 'pending',
      messageIds: status === 'sent' || status === 'deleted' ? [id * 100 + i] : [],
      error: status === 'failed' ? 'É preciso ser administrador com permissão de postar.' : null,
      sentAt: status === 'sent' || status === 'deleted' ? iso(sendOffset) : null,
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
// Emojis Premium de demonstração (desenhos simples em SVG)
const EMOJI_PACKS = [
  { id: '910', title: 'Neon Vendas', items: ['🔥', '💰', '🚀', '✅', '⭐', '💎', '📣', '🎯', '⚡', '🏆', '👑', '💸', '📈', '🛒', '🎁', '❤️'] },
  { id: '920', title: 'Setas & Selos', items: ['👉', '👇', '☝️', '✔️', '❌', '🆕', '🔝', '🆓', '💯', '‼️', '⏰', '📌'] },
  { id: '930', title: 'Pacote 3', items: ['🦊', '✨', '🎉', '💥'] },
  { id: '940', title: 'Pacote 4', items: ['🐉', '✨', '🎉', '💥'] },
  { id: '950', title: 'Pacote 5', items: ['🌈', '✨', '🎉', '💥'] },
  { id: '960', title: 'Pacote 6', items: ['🍕', '✨', '🎉', '💥'] },
  { id: '970', title: 'Pacote 7', items: ['⚽', '✨', '🎉', '💥'] },
  { id: '980', title: 'Pacote 8', items: ['🎮', '✨', '🎉', '💥'] },
  { id: '990', title: 'Pacote 9', items: ['🎧', '✨', '🎉', '💥'] },
  { id: '1000', title: 'Pacote 10', items: ['🚗', '✨', '🎉', '💥'] },
  { id: '1010', title: 'Pacote 11', items: ['🌙', '✨', '🎉', '💥'] },
  { id: '1020', title: 'Pacote 12', items: ['🍀', '✨', '🎉', '💥'] }
]
const EMOJI_COLORS = ['#ff5a5f', '#f5b83d', '#8b5cf6', '#22c55e', '#06b6d4', '#ec4899', '#f97316', '#3b82f6']
function demoEmoji(id: string): string {
  const pack = EMOJI_PACKS.find((x) => id.startsWith(x.id))
  const i = pack ? Number(id.slice(pack.id.length)) : 0
  const alt = pack?.items[i] ?? '⭐'
  const c1 = EMOJI_COLORS[i % EMOJI_COLORS.length]
  const c2 = EMOJI_COLORS[(i + 3) % EMOJI_COLORS.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="6" y="6" width="88" height="88" rx="26" fill="url(#g)"/><text x="50" y="66" font-size="48" text-anchor="middle">${alt}</text></svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

// Modelos de demonstração
let templateSeq = 3
const templates: Template[] = [
  { id: 1, name: 'Anúncio — Curso de Inglês', source: '🇺🇸 **Inglês fluente em 6 meses!**\n\nAulas ao vivo, certificado e suporte. Vagas limitadas: chame no privado 👇', options: { silent: false, disablePreview: true, pin: true }, note: null, targets: [chats[1].id, chats[3].id], topics: [], media: [], useCount: 7, lastUsedAt: iso(-180), createdAt: iso(-20000), updatedAt: iso(-180) },
  { id: 2, name: 'Divulgação semanal do grupo', source: '📣 Entre no nosso grupo e receba conteúdo todo dia! Link na bio.', options: { silent: true, disablePreview: false, pin: false }, note: null, targets: [], topics: [], media: [], useCount: 0, lastUsedAt: null, createdAt: iso(-5000), updatedAt: iso(-5000) }
]

// Pastas de demonstração
let folderSeq = 3
const folders: Folder[] = [
  { id: 1, name: 'Canais de vendas', color: 'amber', emoji: '🛒', position: 0, chatIds: [chats[1].id, chats[3].id], shareKey: 'k1', createdAt: iso(-9000), updatedAt: iso(-900) },
  { id: 2, name: 'Comunidades', color: 'emerald', emoji: '💬', position: 1, chatIds: chats.slice(2, 5).map((c) => c.id), shareKey: null, createdAt: iso(-9000), updatedAt: iso(-900) }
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
  launchAtStartup: true,
  notifications: true,
  missedGraceMinutes: 60,
  defaultSilent: false,
  defaultDisablePreview: false,
  reduceMotion: false,
  autoUpdate: true,
  language: qs.get('lang') === 'en' ? 'en' : qs.get('lang') === 'pt' ? 'pt-BR' : 'system'
}

const user = { id: 7, firstName: 'Ana', lastName: 'Souza', username: 'anasouza', phoneMasked: '•••• 4321', premium: true, avatar: null }

// Contas de demonstração
const accounts: AccountInfo[] = [
  { id: 1, active: true, primary: true, state: 'ready', user, scheduled: 5 },
  { id: 2, active: false, primary: false, state: 'ready', user: { id: 8, firstName: 'Loja', lastName: 'Ofertas', username: 'lojaofertas', phoneMasked: '•••• 8812', premium: false, avatar: null }, scheduled: 12 }
]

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
    case 'posts.analytics': {
      const post = posts.find((x) => x.id === (p as { id: number }).id)
      const targets = (post?.targets ?? []).map((t, i) => {
        const chat = chats.find((c) => c.id === t.chatId)
        // Destino apagado: mostra os números finais guardados antes da exclusão
        const archived = t.status === 'deleted'
        const live = t.status === 'sent' || t.status === 'delete_failed' || archived
        const isChannel = chat?.kind === 'channel'
        return {
          archived, capturedAt: archived ? (t.sentAt ?? new Date().toISOString()) : null,
          chatId: t.chatId, chatTitle: t.chatTitle, kind: chat?.kind ?? null, messageId: 100 + i, status: t.status, sentAt: t.sentAt,
          available: live, views: live && isChannel ? 1330 - i * 410 : null, forwards: live ? 12 - i * 4 : null,
          replies: live ? 6 - i : null, reactions: live ? 41 - i * 15 : 0, error: live ? null : 'Post apagado deste destino.'
        }
      })
      const on = targets.filter((t) => t.available)
      return delay({
        postId: post?.id ?? 0,
        fetchedAt: Date.now() / 1000 - 20,
        totals: {
          views: on.some((t) => t.views != null) ? on.reduce((s, t) => s + (t.views ?? 0), 0) : null,
          forwards: on.reduce((s, t) => s + (t.forwards ?? 0), 0),
          reactions: on.reduce((s, t) => s + t.reactions, 0),
          replies: on.reduce((s, t) => s + (t.replies ?? 0), 0)
        },
        reactions: [
          { emoji: '🔥', customEmojiId: null, count: 23 },
          { emoji: '❤', customEmojiId: null, count: 11 },
          { emoji: '👏', customEmojiId: null, count: 7 },
          { emoji: '⭐', customEmojiId: null, count: 3 }
        ],
        targets
      }, 500)
    }
    case 'posts.analyticsDetail': {
      const start = Date.now() - 48 * 3600_000
      let acc = 0
      const graph = Array.from({ length: 48 }, (_, i) => {
        const v = Math.round(260 * Math.exp(-i / 7) + 8 + (i % 5) * 3)
        acc += v
        return [start + i * 3600_000, v] as [number, number]
      })
      void acc
      return delay({ postId: (p as { id: number }).id, chatId: (p as { chatId: number }).chatId, canViewStats: true, publicForwards: 4, graph, reason: null }, 400)
    }
    case 'chats.stats': {
      // Calcula a partir dos posts de demonstração
      const m = new Map<number, { chatId: number; scheduled: number; published: number; lastSentAt: string | null; nextSendAt: string | null }>()
      for (const p of posts) {
        for (const t of p.targets) {
          const s = m.get(t.chatId) ?? { chatId: t.chatId, scheduled: 0, published: 0, lastSentAt: null, nextSendAt: null }
          const at = t.sendAt ?? p.sendAt
          if (p.status === 'scheduled' && t.status === 'pending') {
            s.scheduled++
            if (!s.nextSendAt || at < s.nextSendAt) s.nextSendAt = at
          }
          if (t.status === 'sent' || t.status === 'deleted' || t.status === 'delete_failed') {
            s.published++
            if (t.sentAt && (!s.lastSentAt || t.sentAt > s.lastSentAt)) s.lastSentAt = t.sentAt
          }
          m.set(t.chatId, s)
        }
      }
      return delay([...m.values()])
    }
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
    case 'posts.bulk':
      return bulk(p as unknown as BulkParams)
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
    case 'accounts.list':
      return { max: 3, accounts }
    case 'accounts.add': {
      const acc: AccountInfo = { id: accounts.length + 1, active: true, primary: false, state: 'logged_out', user: null, scheduled: 0 }
      accounts.forEach((x) => (x.active = false))
      accounts.push(acc)
      return acc
    }
    case 'accounts.switch': {
      accounts.forEach((x) => (x.active = x.id === p.id))
      return accounts.find((x) => x.id === p.id)
    }
    case 'accounts.remove': {
      const i = accounts.findIndex((x) => x.id === p.id)
      if (i > 0) accounts.splice(i, 1)
      return { max: 3, accounts }
    }
    case 'emoji.packs':
      return EMOJI_PACKS.map((p) => ({ id: p.id, title: p.title, shortName: p.id, count: p.items.length, thumbId: `${p.id}0` }))
    case 'emoji.pack':
      return (EMOJI_PACKS.find((x) => x.id === p.id)?.items ?? []).map((alt, i) => ({ id: `${p.id}${i}`, alt, kind: 'image' }))
    case 'emoji.files':
      return (p.ids as string[]).map((id) => ({ id, kind: 'image', data: demoEmoji(id) }))
    case 'templates.list':
      return templates
    case 'templates.save': {
      const input = p.template as TemplateInput
      const now = new Date().toISOString()
      const data = { name: input.name, source: input.source, options: input.options, note: input.note, targets: input.targets, topics: input.topics, media: input.mediaIds.length ? [demoMedia()] : [] }
      const existing = templates.find((t) => t.id === input.id)
      if (existing) return Object.assign(existing, data, { updatedAt: now })
      const created: Template = { id: templateSeq++, ...data, useCount: 0, lastUsedAt: null, createdAt: now, updatedAt: now }
      templates.unshift(created)
      return created
    }
    case 'templates.rename': {
      const t = templates.find((x) => x.id === p.id) as Template
      t.name = String(p.name)
      return t
    }
    case 'templates.use': {
      const t = templates.find((x) => x.id === p.id) as Template
      t.useCount += 1
      t.lastUsedAt = new Date().toISOString()
      return { ...t, media: t.media.map(() => demoMedia()) }
    }
    case 'templates.remove': {
      const i = templates.findIndex((t) => t.id === p.id)
      if (i >= 0) templates.splice(i, 1)
      return true
    }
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
      const created: Folder = { id: folderSeq++, name: input.name, color: input.color, emoji: input.emoji, position: folders.length, chatIds: [...new Set(input.chatIds)], shareKey: null, createdAt: now, updatedAt: now }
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
    case 'folders.shareInfo': {
      const f = folders.find((x) => x.id === p.id)!
      const others = accounts.filter((a) => !a.active)
      return delay({
        folderId: f.id,
        total: f.chatIds.length,
        shared: !!f.shareKey,
        accounts: others.map((a, i) => {
          const missing = i === 0 ? f.chatIds.slice(-1) : []
          return {
            id: a.id, user: a.user, label: a.user?.firstName ?? `Conta ${a.id}`, connected: a.state === 'ready', synced: true,
            available: f.chatIds.length - missing.length, missingCount: missing.length, shared: !!f.shareKey && i === 0,
            missing: missing.map((id) => ({ id, title: chats.find((c) => c.id === id)?.title ?? '?' })), replaces: null
          }
        })
      }, 300)
    }
    case 'folders.share': {
      const f = folders.find((x) => x.id === p.id)!
      f.shareKey = f.shareKey ?? 'k' + f.id
      return delay({ folder: f, accounts: (p.accounts as number[]).map((id) => ({ id, added: f.chatIds.length, missing: 0 })) }, 400)
    }
    case 'folders.unshare': {
      const f = folders.find((x) => x.id === p.id)!
      f.shareKey = null
      return delay(f, 200)
    }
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

// Eventos simulados (como os que o backend real emite)
const listeners: Record<string, Set<(data: unknown) => void>> = {}
function emit(event: string, data: unknown): void {
  setTimeout(() => listeners[event]?.forEach((cb) => cb(data)), 0)
}

function bulk(p: BulkParams): BulkResult {
  const done: number[] = []
  const failed: { id: number; error: string }[] = []
  p.ids.forEach((id, i) => {
    const post = posts.find((x) => x.id === id)
    if (!post) return failed.push({ id, error: 'Post não encontrado.' })
    const shift = (d: string | null, ms: number): string | null => (d ? new Date(new Date(d).getTime() + ms).toISOString() : null)
    switch (p.action) {
      case 'reschedule': {
        const target =
          p.mode === 'shift'
            ? new Date(post.sendAt).getTime() + (p.minutes ?? 0) * 60_000
            : new Date(p.sendAt as string).getTime() + (p.mode === 'stagger' ? (p.intervalMinutes ?? 0) * 60_000 * i : 0)
        if (target < Date.now() - 60_000) return failed.push({ id, error: 'A data de publicação já passou.' })
        const ms = target - new Date(post.sendAt).getTime()
        post.sendAt = shift(post.sendAt, ms) as string
        post.deleteAt = shift(post.deleteAt, ms)
        post.status = 'scheduled'
        for (const t of post.targets) Object.assign(t, { status: 'pending', sendAt: shift(t.sendAt, ms), deleteAt: shift(t.deleteAt, ms) })
        break
      }
      case 'setDeletion':
        post.deleteAt = p.afterHours ? new Date(new Date(post.sendAt).getTime() + p.afterHours * 3_600_000).toISOString() : (p.deleteAt ?? null)
        break
      case 'cancelDeletion':
        post.deleteAt = null
        break
      case 'cancel':
        post.status = 'cancelled'
        break
      case 'sendNow':
        post.sendAt = new Date().toISOString()
        break
      case 'remove':
        posts.splice(posts.indexOf(post), 1)
        emit('post.removed', { id })
        return done.push(id)
      default:
        return failed.push({ id, error: 'Indisponível no modo demonstração.' })
    }
    emit('post.updated', { ...post, targets: post.targets.map((t) => ({ ...t })) })
    done.push(id)
  })
  return { done, failed }
}

export function installMockApi(): void {
  const api: CalendarPosApi = {
    invoke: ((method: string, params?: Record<string, unknown>) => ok(handle(method, params ?? {}))) as CalendarPosApi['invoke'],
    on: ((event: string, cb: (data: unknown) => void) => {
      ;(listeners[event] ??= new Set()).add(cb)
      return () => listeners[event]?.delete(cb)
    }) as CalendarPosApi['on'],
    backend: {
      // ?failed: simula a abertura que falhou (ex.: dados de uma versão mais nova)
      state: () => delay(qs.has('failed') ? ('failed' as const) : ('ready' as const)),
      error: () =>
        delay(
          qs.has('failed')
            ? 'Seus dados foram criados por uma versão mais nova do CalendarPosTG. Instale a versão mais recente para continuar — nada foi alterado.'
            : null
        ),
      onState: () => () => undefined
    },
    media: {
      pick: () => ok({ items: [demoMedia()], errors: [] }),
      importFiles: () => ok({ items: [], errors: ['Modo demonstração: anexos indisponíveis.'] }),
      pathsOf: () => [],
      pasteImage: () => ok({ items: [demoMedia()], errors: [] })
    },
    clipboard: {
      /** No modo demonstração, testes podem simular a área de transferência do Telegram */
      telegram: () => Promise.resolve((window as unknown as { __tgClipboard?: ClipboardTelegram }).__tgClipboard ?? null)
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
