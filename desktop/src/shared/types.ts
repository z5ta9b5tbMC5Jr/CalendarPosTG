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
export interface DraftSchedule {
  mode: 'at' | 'now'
  sendAt: string | null
  deleteOn: boolean
  deleteMode: 'after' | 'at'
  deleteAfterHours: number
  deleteAt: string | null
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
