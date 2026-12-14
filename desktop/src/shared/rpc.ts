/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Contrato RPC entre a interface e o backend Python.
 *
 * `RENDERER_METHODS` é a ALLOWLIST aplicada no processo main: qualquer método
 * fora desta lista é recusado antes de chegar ao backend. Métodos sensíveis
 * como `system.init` (recebe a chave mestra) e `media.import` (recebe caminhos
 * do disco) nunca são expostos à interface.
 *
 * Desenvolvido por: Bypass-dev
 */
import type {
  ActivityEntry,
  BulkParams,
  BulkResult,
  Chat,
  ChatStats,
  PostAnalytics,
  PostAnalyticsDetail,
  Draft,
  DraftInput,
  Folder,
  FolderInput,
  FolderShareInfo,
  ForumTopic,
  MediaItem,
  Post,
  PostInput,
  PostStatus,
  Settings,
  Stats,
  TelegramStatus,
  AccountInfo,
  AccountsList,
  CustomEmoji,
  CustomEmojiFile,
  CustomEmojiPack,
  Template,
  TemplateInput,
  TgUser,
} from './types'

export interface RpcMethods {
  'system.ping': { params: void; result: { pong: boolean; version: string } }

  'auth.status': { params: void; result: TelegramStatus }
  'auth.setCredentials': { params: { apiId: number; apiHash: string }; result: TelegramStatus }
  'auth.resetCredentials': { params: void; result: TelegramStatus }
  'auth.sendCode': { params: { phone: string }; result: { codeType: string; timeout: number | null } }
  'auth.signIn': {
    params: { code: string }
    result: { status: 'ok'; user: TgUser } | { status: 'password'; hint: string | null }
  }
  'auth.checkPassword': { params: { password: string }; result: { status: 'ok'; user: TgUser } }
  'auth.logout': { params: void; result: TelegramStatus }

  'chats.list': { params: { refresh?: boolean }; result: Chat[] }
  'chats.setFavorite': { params: { id: number; favorite: boolean }; result: Chat[] }
  'chats.stats': { params: Record<string, never>; result: ChatStats[] }
  'posts.analytics': { params: { id: number; refresh?: boolean }; result: PostAnalytics }
  'posts.analyticsDetail': { params: { id: number; chatId: number; refresh?: boolean }; result: PostAnalyticsDetail }
  'chats.topics': { params: { id: number }; result: ForumTopic[] }
  'chats.setDefaultTopic': { params: { id: number; topicId: number | null; topicTitle: string | null }; result: Chat[] }
  'chats.avatar': { params: { id: number }; result: string | null }

  'posts.list': {
    params: {
      statuses?: PostStatus[]
      from?: string
      to?: string
      search?: string
      limit?: number
      offset?: number
      order?: 'asc' | 'desc'
    }
    result: Post[]
  }
  'posts.get': { params: { id: number }; result: Post }
  'posts.create': { params: { post: PostInput; draftId?: number }; result: Post }
  'posts.update': { params: { id: number; post: PostInput }; result: Post }
  'posts.cancel': { params: { id: number }; result: Post }
  'posts.sendNow': { params: { id: number }; result: Post }
  'posts.retry': { params: { id: number }; result: Post }
  'posts.deleteNow': { params: { id: number }; result: Post }
  'posts.setDeletion': { params: { id: number; deleteAt: string }; result: Post }
  'posts.cancelDeletion': { params: { id: number }; result: Post }
  'posts.remove': { params: { id: number }; result: { id: number } }
  'posts.bulk': { params: BulkParams; result: BulkResult }
  'posts.measure': { params: { html: string }; result: { length: number; entities: number } }
  'drafts.list': { params: void; result: Draft[] }
  'drafts.get': { params: { id: number }; result: Draft }
  'drafts.save': { params: { draft: DraftInput }; result: Draft }
  'drafts.remove': { params: { id: number }; result: boolean }
  'accounts.list': { params: void; result: AccountsList }
  'accounts.add': { params: void; result: AccountInfo }
  'accounts.switch': { params: { id: number }; result: AccountInfo }
  'accounts.remove': { params: { id: number }; result: AccountsList }
  'emoji.packs': { params: { refresh?: boolean }; result: CustomEmojiPack[] }
  'emoji.pack': { params: { id: string }; result: CustomEmoji[] }
  'emoji.files': { params: { ids: string[] }; result: CustomEmojiFile[] }
  'templates.list': { params: void; result: Template[] }
  'templates.save': { params: { template: TemplateInput }; result: Template }
  'templates.rename': { params: { id: number; name: string }; result: Template }
  'templates.use': { params: { id: number }; result: Template }
  'templates.remove': { params: { id: number }; result: boolean }
  'folders.list': { params: void; result: Folder[] }
  'folders.save': { params: { folder: FolderInput }; result: Folder }
  'folders.setMember': { params: { folderId: number; chatId: number; member: boolean }; result: Folder }
  'folders.reorder': { params: { ids: number[] }; result: Folder[] }
  'folders.remove': { params: { id: number }; result: boolean }
  'folders.shareInfo': { params: { id: number }; result: FolderShareInfo }
  'folders.share': { params: { id: number; accounts: number[] }; result: { folder: Folder; accounts: { id: number; added: number; missing: number }[] } }
  'folders.unshare': { params: { id: number }; result: Folder }
  'posts.stats': { params: void; result: Stats }

  'media.thumb': { params: { id: string }; result: string | null }
  'media.clone': { params: { ids: string[] }; result: MediaItem[] }
  'media.discard': { params: { ids: string[] }; result: boolean }

  'settings.get': { params: void; result: Settings }
  'settings.set': { params: { values: Partial<Settings> }; result: Settings }

  'activity.list': { params: { limit?: number; before?: number }; result: ActivityEntry[] }
  'activity.clear': { params: void; result: boolean }
}

export type RpcMethod = keyof RpcMethods
export type RpcParams<M extends RpcMethod> = RpcMethods[M]['params']
export type RpcResult<M extends RpcMethod> = RpcMethods[M]['result']

export const RENDERER_METHODS: ReadonlySet<string> = new Set<RpcMethod>([
  'system.ping',
  'auth.status',
  'auth.setCredentials',
  'auth.resetCredentials',
  'auth.sendCode',
  'auth.signIn',
  'auth.checkPassword',
  'auth.logout',
  'chats.list',
  'chats.setFavorite',
  'chats.stats',
  'posts.analytics',
  'posts.analyticsDetail',
  'chats.avatar',
  'posts.list',
  'posts.get',
  'posts.create',
  'posts.update',
  'posts.cancel',
  'posts.sendNow',
  'posts.retry',
  'posts.deleteNow',
  'posts.setDeletion',
  'posts.cancelDeletion',
  'posts.remove',
  'posts.bulk',
  'posts.measure',
  'posts.stats',
  'chats.topics',
  'chats.setDefaultTopic',
  'drafts.list',
  'drafts.get',
  'drafts.save',
  'drafts.remove',
  'accounts.list',
  'accounts.add',
  'accounts.switch',
  'accounts.remove',
  'emoji.packs',
  'emoji.pack',
  'emoji.files',
  'templates.list',
  'templates.save',
  'templates.rename',
  'templates.use',
  'templates.remove',
  'folders.list',
  'folders.save',
  'folders.setMember',
  'folders.reorder',
  'folders.remove',
  'folders.shareInfo',
  'folders.share',
  'folders.unshare',
  'media.thumb',
  'media.clone',
  'media.discard',
  'settings.get',
  'settings.set',
  'activity.list',
  'activity.clear'
])

/** Eventos que o backend emite e que o main repassa para a interface. */
export interface BackendEvents {
  'telegram.state': TelegramStatus
  'post.updated': Post
  'post.removed': { id: number }
  'activity.added': ActivityEntry
  'settings.changed': Settings
  'notify': { title: string; body: string; level: string; postId: number | null }
  'system.ready': { telegram: TelegramStatus }
  'system.error': { message: string }
  /** Pastas mudaram por fora (pasta compartilhada editada em outra conta) */
  'folders.changed': null
  /** Gerado pelo próprio main (bandeja/notificações), não pelo backend. */
  'ui.navigate': { page: string; postId?: number }
}

export type BackendEvent = keyof BackendEvents

export const FORWARDED_EVENTS: ReadonlySet<string> = new Set<BackendEvent>([
  'telegram.state',
  'post.updated',
  'post.removed',
  'activity.added',
  'settings.changed',
  'system.ready',
  'system.error',
  'folders.changed'
])

/** Canais IPC (main <-> preload). */
export const IPC = {
  rpc: 'cp:rpc',
  event: 'cp:event',
  backendState: 'cp:backend-state',
  getBackendState: 'cp:get-backend-state',
  pickImages: 'cp:pick-images',
  importPaths: 'cp:import-paths',
  clipboardTelegram: 'cp:clipboard-telegram',
  pasteImage: 'cp:paste-image',
  appInfo: 'cp:app-info',
  openExternal: 'cp:open-external',
  setTheme: 'cp:set-theme',
  openDataDir: 'cp:open-data-dir',
  getBackendError: 'cp:get-backend-error',
  updateStatus: 'cp:update-status',
  updateGet: 'cp:update-get',
  updateCheck: 'cp:update-check',
  updateDownload: 'cp:update-download',
  updateInstall: 'cp:update-install'
} as const
