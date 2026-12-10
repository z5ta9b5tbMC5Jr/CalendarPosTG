/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Colar do Telegram mantendo a formatação.
 *
 * O Telegram Desktop põe na área de transferência, além do texto puro, o texto do
 * campo (UTF-8) e as "tags" de formatação serializadas com QDataStream (Qt 5.1,
 * big-endian): qint32 quantidade; para cada tag qint32 início, qint32 tamanho e
 * QString id (quint32 bytes + UTF-16BE). Posições em unidades UTF-16.
 * A interface (Chromium) não enxerga esses formatos; aqui no processo principal sim
 * (no Electron 45 eles aparecem como "electron application/osclipboard;format=…").
 *
 * Desenvolvido por: Bypass-dev
 */
import { app, clipboard } from 'electron'
import { randomUUID } from 'node:crypto'
import { unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ClipboardTelegram, ClipboardTag } from '@shared/types'

const TAGS_MIME = 'application/x-td-field-tags'
const TEXT_MIME = 'application/x-td-field-text'
const MAX_TAGS = 2000
const MAX_TEXT = 64 * 1024
const MAX_IMAGE_BYTES = 25 * 1024 * 1024

/** Primeiro item da área de transferência e os formatos que ele oferece */
async function firstItem(): Promise<Electron.ClipboardItem | null> {
  try {
    return (await clipboard.read())[0] ?? null
  } catch {
    return null
  }
}

/**
 * Lê um formato próprio do Qt. Cada sistema dá um nome diferente ao mesmo MIME
 * (Windows: application/x-qt-windows-mime;value="…"), então procuramos pelo nome.
 */
async function readRaw(item: Electron.ClipboardItem, mime: string): Promise<Buffer | null> {
  const type = item.types.find((t) => t.startsWith('electron application/osclipboard') && t.includes(mime)) ?? (item.types.includes(mime) ? mime : null)
  if (!type) return null
  try {
    const blob = (await item.getType(type)) as Blob
    const buf = Buffer.from(await blob.arrayBuffer())
    return buf.length ? buf : null
  } catch {
    return null
  }
}

export function parseTags(buf: Buffer, textLength: number): ClipboardTag[] | null {
  let p = 0
  const int = (): number => {
    if (p + 4 > buf.length) throw new Error('fim')
    const v = buf.readInt32BE(p)
    p += 4
    return v
  }
  try {
    const count = int()
    if (count <= 0 || count > MAX_TAGS) return null
    const tags: ClipboardTag[] = []
    for (let i = 0; i < count; i++) {
      const offset = int()
      const length = int()
      const bytes = buf.readUInt32BE(p)
      p += 4
      let id = ''
      if (bytes !== 0xffffffff) {
        if (bytes % 2 || p + bytes > buf.length || bytes > 8192) return null
        const units = Buffer.from(buf.subarray(p, p + bytes))
        units.swap16() // UTF-16BE → LE
        id = units.toString('utf16le')
        p += bytes
      }
      if (offset < 0 || length <= 0 || offset + length > textLength) return null
      tags.push({ offset, length, id })
    }
    return tags
  } catch {
    return null
  }
}

/** Texto + formatação copiados do Telegram Desktop (null se não veio de lá) */
export async function readTelegramClipboard(): Promise<ClipboardTelegram | null> {
  const item = await firstItem()
  if (!item) return null
  const tagsBuf = await readRaw(item, TAGS_MIME)
  const textBuf = tagsBuf ? await readRaw(item, TEXT_MIME) : null
  if (!tagsBuf || !textBuf) return null
  // No Windows o bloco de memória pode vir com zeros no fim
  const text = textBuf.toString('utf8').replace(/\0+$/, '')
  if (!text || text.length > MAX_TEXT) return null
  const tags = parseTags(tagsBuf, text.length)
  return tags ? { text, tags } : null
}

/** Imagem copiada (ex.: "Copiar imagem" no Telegram): salva num arquivo temporário */
export async function withClipboardImage<T>(fn: (path: string) => Promise<T>): Promise<T | null> {
  const item = await firstItem()
  const type = item?.types.find((t) => t === 'image/png') ?? item?.types.find((t) => /^image\/(png|jpeg|webp|gif|bmp)$/.test(t))
  if (!item || !type) return null
  let data: Buffer
  try {
    data = Buffer.from(await ((await item.getType(type)) as Blob).arrayBuffer())
  } catch {
    return null
  }
  if (!data.length || data.length > MAX_IMAGE_BYTES) return null
  const ext = type.split('/')[1] === 'jpeg' ? 'jpg' : type.split('/')[1]
  const path = join(app.getPath('temp'), `calendarpos-colar-${randomUUID()}.${ext}`)
  await writeFile(path, data)
  try {
    return await fn(path)
  } finally {
    await unlink(path).catch(() => undefined)
  }
}
