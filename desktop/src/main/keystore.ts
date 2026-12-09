/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Chave mestra usada pelo backend para criptografar segredos em repouso.
 *
 * - Gerada com CSPRNG (32 bytes) na primeira execução.
 * - Persistida protegida por `safeStorage` (DPAPI / Keychain / libsecret).
 * - Entregue ao Python somente via stdin no handshake (nunca argv/env).
 * - Se o SO não oferece armazenamento seguro, a chave é salva com permissão
 *   restrita (0600) e a interface exibe um aviso ao usuário.
 *
 * Desenvolvido por: Bypass-dev
 */
import { app, safeStorage } from 'electron'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const HEADER_SECURE = Buffer.from('CPK1S')
const HEADER_PLAIN = Buffer.from('CPK1P')

export interface MasterKey {
  key: Buffer
  secure: boolean
}

async function secureStorageUsable(): Promise<boolean> {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return false
  if (process.platform === 'linux') {
    // 'basic_text' significa senha fixa embutida — não é proteção real
    const backend = safeStorage.getSelectedStorageBackend()
    if (backend === 'basic_text' || backend === 'unknown') return false
  }
  return true
}

function writeAtomic(path: string, data: Buffer): void {
  const tmp = `${path}.tmp`
  writeFileSync(tmp, data, { mode: 0o600 })
  renameSync(tmp, path)
}

async function sealed(key: Buffer): Promise<Buffer> {
  return Buffer.concat([HEADER_SECURE, await safeStorage.encryptStringAsync(key.toString('base64'))])
}

function decodeKey(b64: string): Buffer {
  const key = Buffer.from(b64, 'base64')
  if (key.length !== 32) throw new Error('Chave mestra corrompida.')
  return key
}

/** Deve ser chamada após app.whenReady(). */
export async function loadMasterKey(): Promise<MasterKey> {
  const file = join(app.getPath('userData'), 'master.key')
  const secure = await secureStorageUsable()

  if (existsSync(file)) {
    const raw = readFileSync(file)
    const header = raw.subarray(0, 5)
    const body = raw.subarray(5)
    if (header.equals(HEADER_SECURE)) {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(body)
      const key = decodeKey(result)
      if (shouldReEncrypt) writeAtomic(file, await sealed(key))
      return { key, secure: true }
    }
    if (header.equals(HEADER_PLAIN)) {
      const key = decodeKey(body.toString('utf8'))
      // Migra para armazenamento seguro assim que ele estiver disponível
      if (secure) writeAtomic(file, await sealed(key))
      return { key, secure }
    }
    throw new Error('Formato de chave mestra desconhecido.')
  }

  const key = randomBytes(32)
  writeAtomic(file, secure ? await sealed(key) : Buffer.concat([HEADER_PLAIN, Buffer.from(key.toString('base64'), 'utf8')]))
  return { key, secure }
}
