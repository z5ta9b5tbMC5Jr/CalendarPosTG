/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Tipos de domínio compartilhados entre main, preload e renderer.
 *
 * Desenvolvido por: Bypass-dev
 */

export type PostStatus =
  | 'scheduled'
  | 'sending'
  | 'sent'
  | 'partial'
  | 'failed'
  | 'cancelled'
  | 'missed'
  | 'deleted'

export type TargetStatus =
  | 'pending'
  | 'sent'
  | 'failed'
  | 'deleted'
  | 'delete_failed'
  | 'cancelled'
  | 'missed'

export type ChatKind = 'channel' | 'megagroup' | 'group' | 'self'

/** Estado do agendamento salvo junto do rascunho */
/** Exclusão de um destino no modo "horário por destino" */
export type TargetDeleteMode = 'default' | 'none' | 'at'

export interface DraftTargetTiming {
  chatId: number
  sendAt: string | null
  deleteMode: TargetDeleteMode
  deleteAt: string | null
}

export interface DraftSchedule {
  mode: 'at' | 'now'
  sendAt: string | null
  deleteOn: boolean
  deleteMode: 'after' | 'at'
  deleteAfterHours: number
  deleteAt: string | null
  /** Cada destino com o próprio horário */
  perTarget?: boolean
  targets?: DraftTargetTiming[]
  /** Tópico escolhido para cada grupo com tópicos */
  topics?: TopicChoice[]
}

/** Tópico escolhido para um grupo com tópicos (fórum) */
export interface TopicChoice {
  chatId: number
  topicId: number
  topicTitle: string
}

/** Tópico de um grupo-fórum do Telegram. O "Geral" tem id 1. */
export interface ForumTopic {
  id: number
  title: string
  iconColor: number
  closed: boolean
  pinned: boolean
}

export interface Draft {
  id: number
  source: string
  targets: number[]
  options: PostOptions
  schedule: DraftSchedule
  note: string | null
  media: MediaItem[]
  createdAt: string
  updatedAt: string
}

export interface DraftInput {
  id?: number
  source: string
  targets: number[]
  mediaIds: string[]
  options: PostOptions
  schedule: DraftSchedule
  note: string | null
}

export interface PostOptions {
  silent: boolean
  disablePreview: boolean
  pin: boolean
}

export interface MediaItem {
  id: string
  mime: string
  size: number
  width: number
  height: number
  position?: number
  thumb?: string | null
}

export interface PostTarget {
  id: number
  chatId: number
  chatTitle: string
  status: TargetStatus
  messageIds: number[]
  error: string | null
  sentAt: string | null
  deletedAt: string | null
  /** Horário de envio deste destino */
  sendAt: string | null
  /** Exclusão automática deste destino */
  deleteAt: string | null
  /** Tópico do grupo (só em grupos com tópicos) */
  topicId: number | null
  topicTitle: string | null
}

export interface Post {
  id: number
  source: string
  html: string
  options: PostOptions
  note: string | null
  sendAt: string
  deleteAt: string | null
  status: PostStatus
  createdAt: string
  updatedAt: string
  targets: PostTarget[]
  media: MediaItem[]
}

export interface PostInput {
  source: string
  html: string
  targets: number[]
  mediaIds: string[]
  sendAt: string
  deleteAt: string | null
  /** Horários próprios por destino (sem esta lista, todos usam sendAt/deleteAt) */
  schedules?: { chatId: number; sendAt: string; deleteAt: string | null }[]
  /** Obrigatório para cada grupo com tópicos */
  topics?: TopicChoice[]
  options: PostOptions
  note?: string | null
}

export interface Chat {
  id: number
  kind: ChatKind
  title: string
  username: string | null
  members: number | null
  favorite: boolean
  available: boolean
  /** Supergrupo com tópicos: todo post precisa de um tópico */
  forum: boolean
  /** A conta é dona (criadora) do canal ou grupo */
  owner: boolean
  defaultTopicId: number | null
  defaultTopicTitle: string | null
}

/** Reação somada nas estatísticas (emoji comum ou Premium) */
export interface AnalyticsReaction {
  emoji: string | null
  customEmojiId: string | null
  count: number
}

export interface AnalyticsTarget {
  chatId: number
  chatTitle: string
  kind: ChatKind | null
  messageId: number | null
  status: TargetStatus
  sentAt: string | null
  available: boolean
  /** Mensagem já apagada: números finais guardados logo antes da exclusão */
  archived?: boolean
  capturedAt?: string | null
  /** null: o destino não conta visualizações (grupos) */
  views: number | null
  forwards: number | null
  replies: number | null
  reactions: number
  error: string | null
}

export interface PostAnalytics {
  postId: number
  /** segundos desde 1970 */
  fetchedAt: number
  totals: { views: number | null; forwards: number; reactions: number; replies: number }
  reactions: AnalyticsReaction[]
  targets: AnalyticsTarget[]
}

export interface PostAnalyticsDetail {
  postId: number
  chatId: number
  canViewStats: boolean
  publicForwards: number | null
  /** [ms, visualizações] */
  graph: [number, number][]
  reason: string | null
}

/** Números de um destino (canal/grupo) */
export interface ChatStats {
  chatId: number
  /** Posts agendados ainda por enviar a este destino */
  scheduled: number
  /** Publicações já feitas aqui (inclui as apagadas depois) */
  published: number
  lastSentAt: string | null
  nextSendAt: string | null
}

export interface TgUser {
  id: number
  firstName: string
  lastName: string
  username: string | null
  phoneMasked: string | null
  premium: boolean
  avatar: string | null
}

export type TelegramState = 'unconfigured' | 'logged_out' | 'connecting' | 'ready' | 'offline'

export interface TelegramStatus {
  state: TelegramState
  configured: boolean
  authorized: boolean
  user: TgUser | null
}

export type ThemeMode = 'dark' | 'light' | 'system'
export type Accent = 'violet' | 'blue' | 'emerald' | 'rose' | 'amber' | 'cyan'
export type ConfirmLevel = 'single' | 'double' | 'triple'

import type { LangPref } from './i18n'

export interface Settings {
  theme: ThemeMode
  accent: Accent
  confirmLevel: ConfirmLevel
  closeToTray: boolean
  launchAtStartup: boolean
  notifications: boolean
  missedGraceMinutes: number
  defaultSilent: boolean
  defaultDisablePreview: boolean
  reduceMotion: boolean
  autoUpdate: boolean
  /** Idioma da interface: igual ao sistema, português ou inglês */
  language: LangPref
}

export interface ActivityEntry {
  id: number
  ts: string
  level: 'info' | 'success' | 'warning' | 'error'
  kind: string
  message: string
  postId: number | null
}

export interface Stats {
  counts: Partial<Record<PostStatus, number>>
  next: Post | null
  pendingDeletes: number
}

export interface ImportResult {
  items: MediaItem[]
  errors: string[]
}

export interface AppInfo {
  name: string
  version: string
  electron: string
  chrome: string
  node: string
  platform: string
  dataDir: string
  secureStorage: boolean
  author: string
  credits: string
}

export type BackendState = 'starting' | 'ready' | 'restarting' | 'failed'

export interface RpcErrorShape {
  code: string
  message: string
  data?: Record<string, unknown>
}

/** Estado do atualizador automático (Releases do GitHub). */
export type UpdateState =
  | 'unsupported'
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error'

export interface UpdateStatus {
  state: UpdateState
  currentVersion: string
  /** Versão nova encontrada */
  version: string | null
  releaseNotes: string | null
  releaseDate: string | null
  percent: number | null
  error: string | null
  checkedAt: string | null
  /** Por que as atualizações automáticas não estão disponíveis nesta instalação */
  reason: string | null
  /** true = esta instalação não se atualiza sozinha: o usuário baixa a nova versão no GitHub */
  manual: boolean
  /** Página da Release da versão nova (ou da lista de Releases) */
  releaseUrl: string | null
}

/** Pastas locais de canais/grupos — só organização no app, nada muda na conta do Telegram. */
export type FolderColor = 'violet' | 'blue' | 'cyan' | 'emerald' | 'amber' | 'orange' | 'rose' | 'pink' | 'slate'

export interface Folder {
  id: number
  name: string
  color: FolderColor
  emoji: string | null
  position: number
  chatIds: number[]
  /** Pasta compartilhada com outras contas do app (mesma chave em todas) */
  shareKey: string | null
  createdAt: string
  updatedAt: string
}

export interface FolderShareAccount {
  id: number
  user: TgUser | null
  label: string
  connected: boolean
  /** A conta já sincronizou a lista de canais e grupos */
  synced: boolean
  /** Destinos da pasta que essa conta também tem */
  available: number
  missing: { id: number; title: string }[]
  missingCount: number
  shared: boolean
  /** Já existe uma pasta com o mesmo nome nessa conta: ela passa a ser a compartilhada */
  replaces: string | null
}

export interface FolderShareInfo {
  folderId: number
  total: number
  shared: boolean
  accounts: FolderShareAccount[]
}

export interface FolderInput {
  id?: number
  name: string
  color: FolderColor
  emoji: string | null
  chatIds: number[]
}

/** Ações em lote na tela Postagens (cada post dá certo ou falha sozinho) */
export type BulkAction = 'reschedule' | 'setDeletion' | 'cancelDeletion' | 'cancel' | 'sendNow' | 'retry' | 'deleteNow' | 'remove'

export interface BulkParams {
  ids: number[]
  action: BulkAction
  /** reschedule: "at" (nova data), "shift" (adiar/adiantar), "stagger" (um depois do outro) */
  mode?: 'at' | 'shift' | 'stagger'
  sendAt?: string
  minutes?: number
  intervalMinutes?: number
  /** setDeletion: data exata ou X horas depois de publicar */
  deleteAt?: string
  afterHours?: number
}

export interface BulkResult {
  done: number[]
  failed: { id: number; error: string }[]
}

/** Modelo de post: copy + imagens prontas para reutilizar (anúncios, divulgação) */
export interface Template {
  id: number
  name: string
  source: string
  options: PostOptions
  note: string | null
  /** Destinos sugeridos (opcional) */
  targets: number[]
  topics: TopicChoice[]
  media: MediaItem[]
  useCount: number
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface TemplateInput {
  id?: number
  name: string
  source: string
  options: PostOptions
  note: string | null
  targets: number[]
  topics: TopicChoice[]
  mediaIds: string[]
}

/** Emoji Premium (custom emoji). Ids são texto: passam do limite seguro de número do JS. */
export type CustomEmojiKind = 'tgs' | 'webm' | 'image'

export interface CustomEmojiPack {
  id: string
  title: string
  shortName: string
  count: number
  thumbId: string | null
}

export interface CustomEmoji {
  id: string
  alt: string
  kind: CustomEmojiKind
}

export interface CustomEmojiFile {
  id: string
  kind: CustomEmojiKind
  /** JSON do Lottie (tgs) ou data URL (webm / imagem) */
  data: string
}

/** Conta do Telegram conectada ao app (até 3, cada uma com seus próprios dados) */
export interface AccountInfo {
  id: number
  active: boolean
  /** A primeira conta: usa a pasta de dados original e não pode ser removida */
  primary: boolean
  state: TelegramState
  user: TgUser | null
  /** Posts agendados nesta conta */
  scheduled: number
}

export interface AccountsList {
  max: number
  accounts: AccountInfo[]
}

/** Formatação copiada do Telegram Desktop (tags do campo de texto dele) */
export interface ClipboardTag {
  offset: number
  length: number
  /** Ex.: "**", "__", "||", ">", "```py", "custom-emoji://123?4", "https://…"; várias juntas com "\\" */
  id: string
}

export interface ClipboardTelegram {
  text: string
  tags: ClipboardTag[]
}
