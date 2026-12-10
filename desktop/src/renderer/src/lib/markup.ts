/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Formatação do editor (sintaxe estilo Telegram) → AST → HTML restrito.
 *
 *   **negrito**   __itálico__   ++sublinhado++   ~~tachado~~   ||spoiler||
 *   `código`      ```bloco```   [texto](https://link)          > citação
 *   ![🔥](tg://emoji?id=123)  emoji Premium (mesma sintaxe da API do Telegram)
 *   \* escapa um marcador
 *
 * A AST alimenta a prévia (renderizada como elementos React — nunca via
 * innerHTML) e o HTML gerado é enviado ao backend, que o sanitiza de novo.
 *
 * Desenvolvido por: Bypass-dev
 */

export type MarkNode =
  | { t: 'text'; v: string }
  | { t: 'b' | 'i' | 'u' | 's' | 'spoiler'; c: MarkNode[] }
  | { t: 'code'; v: string }
  | { t: 'pre'; v: string; lang: string }
  | { t: 'link'; href: string; c: MarkNode[] }
  | { t: 'quote'; c: MarkNode[] }
  | { t: 'emoji'; id: string; alt: string }

type InlineTag = 'b' | 'i' | 'u' | 's' | 'spoiler'

const PAIRS: ReadonlyArray<[string, InlineTag]> = [
  ['**', 'b'],
  ['__', 'i'],
  ['++', 'u'],
  ['~~', 's'],
  ['||', 'spoiler']
]
const ESCAPABLE = '*_+~|`[]()>\\'
/** Emoji Premium: ![🔥](tg://emoji?id=5368324170671202286) */
const CUSTOM_EMOJI_RE = /^!\[([^\]\n]{1,16})\]\(tg:\/\/emoji\?id=(\d{1,20})\)/

/** Texto a inserir no editor para um emoji Premium */
export function customEmojiMarkup(id: string, alt: string): string {
  return `![${alt || '⭐'}](tg://emoji?id=${id})`
}

/** Quantos emojis Premium o texto usa */
export function countCustomEmoji(src: string): number {
  return (src.match(/!\[[^\]\n]{1,16}\]\(tg:\/\/emoji\?id=\d{1,20}\)/g) ?? []).length
}

export function isSafeUrl(url: string): boolean {
  if (url.length > 2048 || /[\s\0]/.test(url)) return false
  try {
    const u = new URL(url)
    if (u.protocol === 'http:' || u.protocol === 'https:') return !!u.hostname
    return u.protocol === 'tg:' || u.protocol === 'mailto:'
  } catch {
    return false
  }
}

function findClose(s: string, marker: string, from: number): number {
  let idx = s.indexOf(marker, from)
  while (idx !== -1 && s[idx - 1] === '\\') idx = s.indexOf(marker, idx + 1)
  return idx
}

export function parseInline(s: string, depth = 0): MarkNode[] {
  const out: MarkNode[] = []
  let buf = ''
  let i = 0
  const flush = (): void => {
    if (buf) {
      out.push({ t: 'text', v: buf })
      buf = ''
    }
  }
  while (i < s.length) {
    const ch = s[i]
    if (ch === '\\' && i + 1 < s.length && ESCAPABLE.includes(s[i + 1])) {
      buf += s[i + 1]
      i += 2
      continue
    }
    if (ch === '`') {
      const end = s.indexOf('`', i + 1)
      if (end > i + 1) {
        flush()
        out.push({ t: 'code', v: s.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }
    if (ch === '!' && s[i + 1] === '[') {
      const m = CUSTOM_EMOJI_RE.exec(s.slice(i))
      if (m) {
        flush()
        out.push({ t: 'emoji', id: m[2], alt: m[1] })
        i += m[0].length
        continue
      }
    }
    if (ch === '[' && depth < 8) {
      const m = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(s.slice(i))
      if (m && isSafeUrl(m[2])) {
        flush()
        out.push({ t: 'link', href: m[2], c: parseInline(m[1], depth + 1) })
        i += m[0].length
        continue
      }
    }
    if (depth < 8) {
      const pair = PAIRS.find(([mk]) => s.startsWith(mk, i))
      if (pair) {
        const [mk, tag] = pair
        const end = findClose(s, mk, i + mk.length)
        if (end > i + mk.length) {
          flush()
          out.push({ t: tag, c: parseInline(s.slice(i + mk.length, end), depth + 1) })
          i = end + mk.length
          continue
        }
      }
    }
    buf += ch
    i++
  }
  flush()
  return out
}

export function parse(src: string): MarkNode[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const out: MarkNode[] = []
  let para: string[] = []
  let first = true

  const push = (nodes: MarkNode[]): void => {
    if (!first) out.push({ t: 'text', v: '\n' })
    first = false
    out.push(...nodes)
  }
  const flushPara = (): void => {
    if (para.length) {
      push(parseInline(para.join('\n')))
      para = []
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fence = /^\s*```(\w{0,32})\s*$/.exec(line)
    if (fence) {
      const body: string[] = []
      let j = i + 1
      while (j < lines.length && !/^\s*```\s*$/.test(lines[j])) body.push(lines[j++])
      if (j < lines.length) {
        flushPara()
        push([{ t: 'pre', v: body.join('\n'), lang: fence[1] }])
        i = j
        continue
      }
    }
    if (line.startsWith('>')) {
      const q: string[] = []
      while (i < lines.length && lines[i].startsWith('>')) q.push(lines[i++].replace(/^> ?/, ''))
      i--
      flushPara()
      push([{ t: 'quote', c: parseInline(q.join('\n')) }])
      continue
    }
    para.push(line)
  }
  flushPara()
  return out
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escAttr = (s: string): string => esc(s).replace(/"/g, '&quot;')

const TAGS: Record<InlineTag, string> = { b: 'b', i: 'i', u: 'u', s: 's', spoiler: 'tg-spoiler' }

export function toHtml(nodes: MarkNode[]): string {
  return nodes
    .map((n) => {
      switch (n.t) {
        case 'text':
          return esc(n.v)
        case 'code':
          return `<code>${esc(n.v)}</code>`
        case 'pre':
          return n.lang
            ? `<pre><code class="language-${escAttr(n.lang)}">${esc(n.v)}</code></pre>`
            : `<pre>${esc(n.v)}</pre>`
        case 'link':
          return `<a href="${escAttr(n.href)}">${toHtml(n.c)}</a>`
        case 'quote':
          return `<blockquote>${toHtml(n.c)}</blockquote>`
        case 'emoji':
          return `<tg-emoji emoji-id="${n.id}">${esc(n.alt)}</tg-emoji>`
        default:
          return `<${TAGS[n.t]}>${toHtml(n.c)}</${TAGS[n.t]}>`
      }
    })
    .join('')
}

export function plainText(nodes: MarkNode[]): string {
  return nodes
    .map((n) => {
      if (n.t === 'text' || n.t === 'code' || n.t === 'pre') return n.v
      if (n.t === 'emoji') return n.alt
      return plainText(n.c)
    })
    .join('')
}

/** Comprimento como o Telegram conta (UTF-16, sem espaços nas pontas). */
export function telegramLength(src: string): number {
  return plainText(parse(src)).trim().length
}

export function sourceToHtml(src: string): string {
  return toHtml(parse(src))
}

/** Resumo de uma linha para listas e cartões. */
export function snippet(src: string, max = 140): string {
  const t = plainText(parse(src)).replace(/\s+/g, ' ').trim()
  return t.length > max ? t.slice(0, max - 1) + '…' : t
}
