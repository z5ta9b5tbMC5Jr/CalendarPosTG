/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Atualizações automáticas a partir das Releases do GitHub (electron-updater).
 *
 * Desenvolvido por: Bypass-dev
 *
 * Garantias para os dados do usuário:
 * - Os dados ficam em `userData` (fora da pasta de instalação): o instalador nunca os toca.
 * - Antes de instalar, o agendador termina o envio em andamento e pausa novos envios
 *   (`system.prepareUpdate`); depois o backend é encerrado com calma, e só então o
 *   instalador roda. Assim nenhum post fica "interrompido" e nenhum arquivo fica preso.
 * - O banco é migrado na próxima abertura, com backup automático antes (backend).
 * - Integridade: o electron-updater confere o SHA-512 do instalador baixado contra o
 *   `latest.yml` publicado na Release (HTTPS). Pré-lançamentos e downgrades são ignorados.
 * - Nada reinicia sozinho no meio do uso: o usuário escolhe "Reiniciar e atualizar",
 *   ou a atualização é aplicada quando o app for encerrado.
 */
import { appendFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, net, powerMonitor } from 'electron'
import electronUpdater, { type ProgressInfo, type UpdateInfo } from 'electron-updater'
import { RELEASES_URL, REPO_NAME, REPO_OWNER } from '@shared/meta'
import type { UpdateStatus } from '@shared/types'
import type { BackendProcess } from './backend/BackendProcess'
import { t } from '@shared/i18n'

const { autoUpdater } = electronUpdater

const FIRST_CHECK_DELAY = 20_000
const CHECK_INTERVAL = 6 * 60 * 60 * 1000 // 6 horas
// Sem internet (ex.: logo ao ligar o PC): tenta de novo em 1, 3, 10 e 30 minutos, sem esperar 6 horas
const NETWORK_RETRY = [60_000, 3 * 60_000, 10 * 60_000, 30 * 60_000]
// Só mostra "sem conexão" depois de algumas falhas seguidas (uma rede que demora a subir não é erro)
const NETWORK_FAILURES_BEFORE_WARNING = 3
const IDLE_INSTALL_INTERVAL = 10 * 60 * 1000 // tenta a instalação silenciosa a cada 10 min

export interface UpdaterDeps {
  backend: BackendProcess
  /** Configuração "Baixar atualizações automaticamente" */
  autoDownload: () => boolean
  onStatus: (status: UpdateStatus) => void
  notify: (title: string, body: string) => void
  /** Chamado logo antes de fechar para instalar (desliga o "fechar para a bandeja") */
  beforeInstall: (silent: boolean) => void
  /** Pode instalar sem incomodar? (janela oculta na bandeja e atualização automática ligada) */
  canInstallSilently: () => boolean
}

/** Modo de dev: não consulta nada (a versão do package.json não é uma versão publicada). */
function devReason(): string | null {
  return app.isPackaged ? null : t('As atualizações funcionam apenas no app instalado (não no modo de desenvolvimento).')
}

/**
 * Instalações que não conseguem se atualizar sozinhas. Nelas o app ainda DETECTA a versão nova
 * (consultando as Releases do GitHub) e pede ao usuário para baixá-la pelo repositório.
 */
function manualReason(): string | null {
  if (process.env.PORTABLE_EXECUTABLE_DIR) return t('A versão portátil não se atualiza sozinha.')
  if (process.platform === 'linux' && !process.env.APPIMAGE) return t('Instalações .deb não se atualizam sozinhas.')
  // O atualizador do macOS exige app assinado pela Apple; enquanto não houver, é manual
  if (process.platform === 'darwin') return t('No macOS, a nova versão é instalada manualmente.')
  return null
}

/** Compara versões "1.2.3" (ignora prefixo "v" e sufixos de pré-lançamento). */
export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string): number[] =>
    v.replace(/^v/i, '').split('-')[0].split('.').map((n) => Number.parseInt(n, 10) || 0)
  const a = parse(candidate)
  const b = parse(current)
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return false
}

interface GithubRelease {
  tag_name: string
  html_url: string
  body: string | null
  published_at: string | null
  draft: boolean
  prerelease: boolean
}

/** Última Release publicada (consulta só leitura e anônima à API pública do GitHub). */
async function fetchLatestRelease(): Promise<GithubRelease | null> {
  const res = await net.fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CalendarPosTG-Updater' }
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`)
  const data = (await res.json()) as GithubRelease
  if (!data || typeof data.tag_name !== 'string' || data.draft || data.prerelease) return null
  // Só aceita links para o próprio repositório
  const url = typeof data.html_url === 'string' && data.html_url.startsWith(RELEASES_URL) ? data.html_url : RELEASES_URL
  return { ...data, html_url: url }
}

function notesToText(notes: UpdateInfo['releaseNotes']): string | null {
  if (!notes) return null
  const raw = typeof notes === 'string' ? notes : notes.map((n) => n.note ?? '').join('\n\n')
  // As notas chegam em HTML; a interface mostra apenas texto (nunca HTML de fora)
  const text = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|h\d)>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.slice(0, 4000) || null
}

export class Updater {
  private status: UpdateStatus
  private timer: ReturnType<typeof setInterval> | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private networkFailures = 0
  /** Instalação que nunca se atualiza sozinha (portátil, .deb, macOS). Fixo desde a abertura. */
  private readonly installManual: boolean

  constructor(private readonly deps: UpdaterDeps) {
    const dev = devReason()
    const manual = dev ? null : manualReason()
    this.installManual = manual !== null
    this.status = {
      state: dev ? 'unsupported' : 'idle',
      currentVersion: app.getVersion(),
      version: null,
      releaseNotes: null,
      releaseDate: null,
      percent: null,
      error: null,
      checkedAt: null,
      reason: dev ?? manual,
      manual: manual !== null,
      releaseUrl: null
    }
  }

  get current(): UpdateStatus {
    return this.status
  }

  private set(patch: Partial<UpdateStatus>): void {
    this.status = { ...this.status, ...patch }
    this.deps.onStatus(this.status)
  }

  start(): void {
    if (this.status.state === 'unsupported') return
    if (!this.installManual) this.setupAuto()
    setTimeout(() => void this.check(), FIRST_CHECK_DELAY)
    this.timer = setInterval(() => void this.check(), CHECK_INTERVAL)
    // Ao voltar da suspensão/desbloquear, a rede volta depois de alguns segundos: verifica de novo
    const soon = (): void => void setTimeout(() => void this.check(), FIRST_CHECK_DELAY)
    powerMonitor.on('resume', soon)
    powerMonitor.on('unlock-screen', soon)
    setInterval(() => this.installSilentlyIfIdle(), IDLE_INSTALL_INTERVAL)
  }

  private setupAuto(): void {

    autoUpdater.autoDownload = false // o download respeita a configuração do usuário
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowPrerelease = false
    autoUpdater.allowDowngrade = false
    autoUpdater.logger = {
      info: (m: unknown) => {
        console.log('[updater]', m)
        logUpdater(String(m))
      },
      warn: (m: unknown) => console.warn('[updater]', m),
      error: (m: unknown) => console.error('[updater]', m),
      debug: () => undefined
    }

    autoUpdater.on('checking-for-update', () => this.set({ state: 'checking', error: null }))
    autoUpdater.on('update-not-available', () => {
      this.ok()
      this.set({ state: 'not-available', checkedAt: new Date().toISOString(), version: null })
    })
    autoUpdater.on('update-available', (info: UpdateInfo) => {
      this.ok()
      logUpdater(`versão ${info.version} disponível`)
      this.set({
        state: 'available',
        checkedAt: new Date().toISOString(),
        version: info.version,
        releaseNotes: notesToText(info.releaseNotes),
        releaseDate: info.releaseDate ?? null,
        releaseUrl: `${RELEASES_URL}/tag/v${info.version}`
      })
      if (this.deps.autoDownload()) void this.download()
      else
        this.deps.notify(
          t('Nova versão {version} disponível', { version: info.version }),
          t('Você está usando a versão {current}. Atualize para receber as correções e novidades.', { current: this.status.currentVersion })
        )
    })
    autoUpdater.on('download-progress', (p: ProgressInfo) =>
      this.set({ state: 'downloading', percent: Math.round(p.percent) })
    )
    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      this.set({ state: 'downloaded', percent: 100, version: info.version })
      // Em segundo plano (app na bandeja): instala em silêncio e reabre na bandeja
      if (this.installSilentlyIfIdle()) return
      this.deps.notify(
        t('Atualização {version} pronta', { version: info.version }),
        t('Será instalada ao reiniciar o CalendarPosTG. Seus posts, rascunhos e sua conta continuam intactos.')
      )
    })
    autoUpdater.on('error', (err: Error) => {
      console.error('[updater] erro:', err)
      if (this.status.state === 'installing') return
      this.fail(err)
      // Mesmo que a atualização automática falhe, ainda avisa se houver versão nova
      if (!isNetworkError(err)) void this.checkManual(true)
    })
  }

  /**
   * Consulta direta às Releases: usada nas instalações manuais e como reserva quando o
   * atualizador automático falha. Se houver versão nova, pede para baixar pelo GitHub.
   */
  private async checkManual(fallback = false): Promise<void> {
    if (!fallback) this.set({ state: 'checking', error: null })
    try {
      const rel = await fetchLatestRelease()
      const checkedAt = new Date().toISOString()
      this.ok()
      if (rel && isNewer(rel.tag_name, this.status.currentVersion)) {
        const version = rel.tag_name.replace(/^v/i, '')
        const already = this.status.version === version && this.status.state === 'available'
        this.set({
          state: 'available',
          manual: true,
          checkedAt,
          version,
          releaseNotes: rel.body ? notesToText(rel.body) : null,
          releaseDate: rel.published_at,
          releaseUrl: rel.html_url,
          error: null
        })
        if (!already) {
          this.deps.notify(
            t('Nova versão {version} disponível', { version }),
            t('Você está usando a versão {current}. Baixe a atualização no GitHub.', { current: this.status.currentVersion })
          )
        }
      } else if (!fallback) {
        this.set({ state: 'not-available', checkedAt, version: null, releaseUrl: null })
      }
    } catch (err) {
      if (!fallback) this.fail(err)
    }
  }

  /**
   * Erro ao verificar/baixar. Falta de rede é tratada como passageira: tenta de novo logo e só
   * avisa o usuário depois de algumas falhas seguidas.
   */
  private fail(err: unknown): void {
    logUpdater(`erro: ${err instanceof Error ? err.stack ?? err.message : String(err)}`)
    if (isNetworkError(err)) {
      this.networkFailures++
      const delay = NETWORK_RETRY[Math.min(this.networkFailures - 1, NETWORK_RETRY.length - 1)]
      if (this.retryTimer) clearTimeout(this.retryTimer)
      this.retryTimer = setTimeout(() => void this.check(), delay)
      if (this.networkFailures < NETWORK_FAILURES_BEFORE_WARNING) {
        this.set({ state: 'idle', error: null })
        return
      }
    }
    this.set({ state: 'error', error: friendlyError(err) })
  }

  /** Verificação deu certo: zera as falhas de rede */
  private ok(): void {
    this.networkFailures = 0
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
  }

  async check(): Promise<UpdateStatus> {
    const busy = ['checking', 'downloading', 'downloaded', 'installing', 'unsupported']
    if (busy.includes(this.status.state)) return this.status
    if (this.installManual) {
      await this.checkManual()
      return this.status
    }
    // Um erro passageiro antes pode ter mostrado o aviso "baixe no GitHub": tenta o automático de novo
    if (this.status.manual) this.set({ manual: false })
    try {
      await autoUpdater.checkForUpdates()
    } catch (err) {
      this.fail(err)
    }
    return this.status
  }

  async download(): Promise<UpdateStatus> {
    if (this.status.manual) return this.status // a interface abre a página da Release
    if (this.status.state !== 'available' && this.status.state !== 'error') return this.status
    if (!this.status.version) return this.check()
    this.set({ state: 'downloading', percent: 0, error: null })
    try {
      await autoUpdater.downloadUpdate()
    } catch (err) {
      this.fail(err)
    }
    return this.status
  }

  /**
   * Atualização silenciosa: com a atualização baixada e o app fora de vista (na bandeja),
   * instala sem perguntar e o app volta sozinho para a bandeja, já na versão nova.
   * Chamado quando o download termina, quando a janela é escondida e periodicamente.
   */
  installSilentlyIfIdle(): boolean {
    if (this.status.manual || this.status.state !== 'downloaded' || !this.deps.canInstallSilently()) return false
    void this.install(true)
    return true
  }

  /** Encerra tudo com segurança e instala. Nunca interrompe um envio em andamento. */
  async install(silent = false): Promise<UpdateStatus> {
    if (this.status.manual || this.status.state !== 'downloaded') return this.status
    this.set({ state: 'installing' })
    try {
      // 1) Termina o envio em andamento (até 2 min) e pausa o agendador
      await this.deps.backend.request('system.prepareUpdate', { timeout: 120 }, 135_000)
    } catch {
      /* backend indisponível: segue (não há envio a proteger) */
    }
    // 2) Encerra o backend com calma (libera o executável e o banco para o instalador)
    await this.deps.backend.stop()
    // 3) Fecha o app e roda o instalador em silêncio (sem assistente, mantém a pasta de
    //    instalação e os atalhos); o app reabre sozinho ao final
    this.deps.beforeInstall(silent)
    setImmediate(() => autoUpdater.quitAndInstall(true, true))
    return this.status
  }
}

const NETWORK_RE = /ENOTFOUND|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|ENETUNREACH|socket hang up|net::/i

function isNetworkError(err: unknown): boolean {
  return NETWORK_RE.test(err instanceof Error ? err.message : String(err))
}

/** Registro do atualizador em data/logs/updater.log (para diagnosticar; fica pequeno) */
function logUpdater(line: string): void {
  try {
    const dir = join(app.getPath('userData'), 'data', 'logs')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'updater.log')
    try {
      if (statSync(file).size > 512 * 1024) writeFileSync(file, '')
    } catch {
      /* arquivo ainda não existe */
    }
    appendFileSync(file, `${new Date().toISOString()} ${line}\n`)
  } catch {
    /* registro é opcional */
  }
}

function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (NETWORK_RE.test(msg)) {
    return t('Sem conexão com o GitHub. Tentaremos de novo mais tarde.')
  }
  if (/404|Cannot find latest/i.test(msg)) return t('Nenhuma versão publicada encontrada ainda.')
  if (/sha512|checksum/i.test(msg)) return t('O arquivo baixado não passou na verificação de integridade e foi descartado.')
  if (/rate limit|403/i.test(msg)) return t('Limite de consultas ao GitHub atingido. Tentaremos de novo mais tarde.')
  return t('Não foi possível verificar ou baixar a atualização agora.')
}
