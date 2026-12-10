/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Gerencia o processo Python: spawn, handshake, requisições com timeout,
 * eventos e reinício automático com backoff em caso de queda.
 *
 * Desenvolvido por: Bypass-dev
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { app } from 'electron'
import { resolveLang, t } from '@shared/i18n'
import type { BackendState, RpcErrorShape } from '@shared/types'
import { resolveBackend } from './resolve'

interface Pending {
  resolve: (value: unknown) => void
  reject: (err: RpcErrorShape) => void
  timer: NodeJS.Timeout
}

const DEFAULT_TIMEOUT = 60_000
const MAX_LINE = 8 * 1024 * 1024
const RESTART_DELAYS = [1000, 2000, 5000, 10_000, 20_000]


const FATAL_INIT_ERRORS = new Set(['db_too_new', 'invalid_key'])

export class BackendProcess extends EventEmitter {
  private child: ChildProcessWithoutNullStreams | null = null
  private pending = new Map<number, Pending>()
  private nextId = 1
  private buffer = ''
  private stopping = false
  private restarts = 0
  /** Erro que não se resolve reiniciando (ex.: banco criado por versão mais nova). */
  fatalError: string | null = null
  private stableTimer: NodeJS.Timeout | null = null
  state: BackendState = 'starting'

  constructor(
    private readonly dataDir: string,
    private readonly masterKey: Buffer
  ) {
    super()
  }

  private setState(state: BackendState): void {
    this.state = state
    this.emit('state', state)
  }

  async start(): Promise<void> {
    this.stopping = false
    const { command, args, cwd } = resolveBackend(this.dataDir)
    // Ambiente mínimo: não repassamos variáveis arbitrárias para o Python
    const env: NodeJS.ProcessEnv = {
      PYTHONUNBUFFERED: '1',
      PYTHONIOENCODING: 'utf-8',
      PYTHONDONTWRITEBYTECODE: '1',
      SYSTEMROOT: process.env.SYSTEMROOT,
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      USERPROFILE: process.env.USERPROFILE,
      APPDATA: process.env.APPDATA,
      LOCALAPPDATA: process.env.LOCALAPPDATA,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      TMPDIR: process.env.TMPDIR,
      LANG: process.env.LANG,
      // Idioma do sistema, para as mensagens do serviço interno quando a preferência é "Sistema"
      CALENDARPOS_SYSTEM_LANG: resolveLang(null, app.getPreferredSystemLanguages())
    }

    const child = spawn(command, args, { cwd, env, stdio: 'pipe', windowsHide: true, shell: false })
    this.child = child
    this.buffer = ''

    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => this.onStdout(chunk))
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk: string) => {
      for (const line of chunk.split(/\r?\n/)) if (line.trim()) console.log(`[backend] ${line}`)
    })
    child.on('error', (err) => {
      console.error('[backend] falha ao iniciar:', err.message)
      // Executável não encontrado: 'exit' não é emitido, então tratamos aqui
      if (child.pid === undefined && this.child === child) this.onExit(-1, null)
    })
    child.on('exit', (code, signal) => this.onExit(code, signal))

    try {
      await this.request('system.init', { key: this.masterKey.toString('base64') }, 30_000)
      this.setState('ready')
      // Considera estável após 60s sem quedas: zera o contador de reinícios
      if (this.stableTimer) clearTimeout(this.stableTimer)
      this.stableTimer = setTimeout(() => (this.restarts = 0), 60_000)
    } catch (err) {
      console.error('[backend] handshake falhou:', err)
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : ''
      if (FATAL_INIT_ERRORS.has(code)) {
        // Reiniciar não resolve: para e mostra o motivo ao usuário (os dados ficam intactos)
        this.fatalError = String((err as { message?: unknown }).message ?? t('Falha ao abrir os dados.'))
        this.stopping = true
        child.kill()
        this.setState('failed')
        return
      }
      child.kill()
    }
  }

  private onStdout(chunk: string): void {
    this.buffer += chunk
    if (this.buffer.length > MAX_LINE && !this.buffer.includes('\n')) {
      console.error('[backend] linha excessivamente longa descartada')
      this.buffer = ''
      return
    }
    let idx: number
    while ((idx = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, idx).trim()
      this.buffer = this.buffer.slice(idx + 1)
      if (!line) continue
      let msg: unknown
      try {
        msg = JSON.parse(line)
      } catch {
        console.warn('[backend] saída não-JSON ignorada')
        continue
      }
      this.onMessage(msg)
    }
  }

  private onMessage(msg: unknown): void {
    if (!msg || typeof msg !== 'object') return
    const m = msg as { id?: unknown; result?: unknown; error?: RpcErrorShape; event?: unknown; data?: unknown }
    if (typeof m.id === 'number') {
      const p = this.pending.get(m.id)
      if (!p) return
      this.pending.delete(m.id)
      clearTimeout(p.timer)
      if (m.error) p.reject({ code: String(m.error.code), message: String(m.error.message), data: m.error.data })
      else p.resolve(m.result)
      return
    }
    if (typeof m.event === 'string') this.emit('event', m.event, m.data)
  }

  private onExit(code: number | null, signal: NodeJS.Signals | null): void {
    this.child = null
    for (const [, p] of this.pending) {
      clearTimeout(p.timer)
      p.reject({ code: 'backend_exited', message: t('O serviço interno foi reiniciado. Tente novamente.') })
    }
    this.pending.clear()
    if (this.stopping) return

    console.error(`[backend] encerrou inesperadamente (code=${code}, signal=${signal})`)
    if (this.restarts >= RESTART_DELAYS.length) {
      this.setState('failed')
      return
    }
    const delay = RESTART_DELAYS[this.restarts++]
    this.setState('restarting')
    setTimeout(() => void this.start(), delay)
  }

  request<T = unknown>(method: string, params?: unknown, timeoutMs = DEFAULT_TIMEOUT): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const child = this.child
      if (!child || !child.stdin.writable) {
        reject({ code: 'backend_unavailable', message: t('Serviço interno indisponível no momento.') })
        return
      }
      const id = this.nextId++
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject({ code: 'timeout', message: t('A operação demorou demais. Tente novamente.') })
      }, timeoutMs)
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer })
      child.stdin.write(JSON.stringify({ id, method, params: params ?? {} }) + '\n')
    })
  }

  async stop(): Promise<void> {
    this.stopping = true
    if (this.stableTimer) clearTimeout(this.stableTimer)
    const child = this.child
    if (!child) return
    try {
      // O agendador pode levar alguns segundos para concluir um envio em andamento
      await this.request('system.shutdown', {}, 35_000)
    } catch {
      /* segue para o encerramento forçado */
    }
    await new Promise<void>((resolve) => {
      const killTimer = setTimeout(() => {
        child.kill()
        resolve()
      }, 5000)
      child.once('exit', () => {
        clearTimeout(killTimer)
        resolve()
      })
      child.stdin.end()
    })
  }
}
