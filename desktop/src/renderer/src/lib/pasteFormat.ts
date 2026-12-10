/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Colar com formatação: converte o que veio do Telegram (tags do Telegram Desktop)
 * ou de HTML (Telegram Web, sites) para a sintaxe do editor (**negrito**, ||spoiler||…),
 * incluindo links, citações, blocos de código e emojis Premium.
 *
 * Desenvolvido por: Bypass-dev
 */

import type { ClipboardTag } from '@shared/types'
import { customEmojiMarkup, isSafeUrl } from './markup'

type Style = 'b' | 'i' | 'u' | 's' | 'sp'

const STYLE_IDS: Record<string, Style> = { '**': 'b', __: 'i', '^^': 'u', '~~': 's', '||': 'sp' }
const MARK: Record<Style, string> = { b: '**', i: '__', u: '++', s: '~~', sp: '||' }
const ORDER: Style[] = ['b', 'i', 'u', 's', 'sp']
const PAIR_CHARS = '*_+~|'
const ESCAPABLE = '*_+~|`[]()>\\'
const TAG_SEPARATOR = '\\'

interface CharAttr {
  styles: Set<Style>
  link: string | null
  code: boolean
  pre: string | null
  quote: boolean
  /** Índice da tag do emoji (dois emojis iguais vizinhos continuam separados) */
  emoji: number
  emojiId: string | null
}

function normalizeUrl(id: string): string | null {
  if (isSafeUrl(id)) return id
  const withScheme = `https://${id}`
  return /^[\w-]+(\.[\w-]+)+/.test(id) && isSafeUrl(withScheme) ? withScheme : null
}

function attrsFor(text: string, tags: ClipboardTag[]): CharAttr[] {
  const attrs: CharAttr[] = Array.from({ length: text.length }, () => ({
    styles: new Set<Style>(),
    link: null,
    code: false,
    pre: null,
    quote: false,
    emoji: -1,
    emojiId: null
  }))
  tags.forEach((tag, index) => {
    const end = Math.min(text.length, tag.offset + tag.length)
    for (const raw of tag.id.split(TAG_SEPARATOR)) {
      const id = raw.trim()
      if (!id) continue
      let apply: ((a: CharAttr) => void) | null = null
      if (STYLE_IDS[id]) {
        const st = STYLE_IDS[id]
        apply = (a) => a.styles.add(st)
      } else if (id === '`') apply = (a) => (a.code = true)
      else if (id.startsWith('```')) {
        const lang = id.slice(3).replace(/[^\w+-]/g, '').slice(0, 32)
        apply = (a) => (a.pre = lang)
      } else if (id === '>' || id === '>^') apply = (a) => (a.quote = true)
      else if (id.startsWith('custom-emoji://')) {
        const m = /^custom-emoji:\/\/(\d{1,20})/.exec(id)
        if (m) apply = (a) => ((a.emoji = index), (a.emojiId = m[1]))
      } else if (id.startsWith('mention://')) {
        apply = null // menção a usuário: fica como texto
      } else {
        const url = normalizeUrl(id)
        if (url) apply = (a) => (a.link = url)
      }
      if (apply) for (let i = tag.offset; i < end; i++) apply(attrs[i])
    }
  })
  return attrs
}

/** Escapa só o que o editor leria como marcação */
function escapeText(s: string, edges: boolean): string {
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    const atEdge = edges && (i === 0 || i === s.length - 1)
    if (c === '`' || c === '[') out += '\\' + c
    else if (c === '\\' && ESCAPABLE.includes(s[i + 1] ?? '')) out += '\\\\'
    else if (c === '>' && (i === 0 ? edges : s[i - 1] === '\n')) out += '\\>'
    else if (PAIR_CHARS.includes(c) && (s[i - 1] === c || s[i + 1] === c || atEdge)) out += '\\' + c
    else out += c
  }
  return out
}

const sameStyles = (a: Set<Style>, b: Set<Style>): boolean => a.size === b.size && [...a].every((x) => b.has(x))

function inline(text: string, attrs: CharAttr[], start: number, end: number): string {
  // Segmentos com os mesmos atributos
  type Seg = { a: CharAttr; text: string }
  const segs: Seg[] = []
  for (let i = start; i < end; i++) {
    const a = attrs[i]
    const last = segs[segs.length - 1]
    if (last && last.a.link === a.link && last.a.code === a.code && last.a.emoji === a.emoji && sameStyles(last.a.styles, a.styles)) last.text += text[i]
    else segs.push({ a, text: text[i] })
  }

  const emit = (seg: Seg): string => {
    if (seg.a.emojiId) {
      const alt = seg.text === '￼' || !/^[^\]\n]{1,16}$/.test(seg.text) ? '⭐' : seg.text
      return customEmojiMarkup(seg.a.emojiId, alt)
    }
    if (seg.a.code && !seg.text.includes('`')) return '`' + seg.text + '`'
    const styles = ORDER.filter((s) => seg.a.styles.has(s))
    if (!styles.length || !seg.text.trim()) return escapeText(seg.text, false)
    // Espaços das pontas ficam fora dos marcadores (como o Telegram faz)
    const lead = seg.text.length - seg.text.trimStart().length
    const trail = seg.text.length - seg.text.trimEnd().length
    const core = seg.text.slice(lead, seg.text.length - trail)
    const open = styles.map((s) => MARK[s]).join('')
    const close = [...styles].reverse().map((s) => MARK[s]).join('')
    return seg.text.slice(0, lead) + open + escapeText(core, true) + close + seg.text.slice(seg.text.length - trail)
  }

  let out = ''
  for (let i = 0; i < segs.length; ) {
    const link = segs[i].a.link
    if (!link) {
      out += emit(segs[i++])
      continue
    }
    let inner = ''
    let plain = ''
    while (i < segs.length && segs[i].a.link === link) {
      inner += emit(segs[i])
      plain += segs[i].text
      i++
    }
    // A sintaxe [texto](url) não aceita "]" nem quebra de linha no texto
    out += /[\]\n]/.test(inner) || /[)\s]/.test(link) || !plain.trim() ? inner : `[${inner}](${link})`
  }
  return out
}

/** Converte texto + tags do Telegram Desktop para a sintaxe do editor */
export function tagsToSource(text: string, tags: ClipboardTag[]): string {
  text = text.replace(/\r\n?/g, '\n')
  const attrs = attrsFor(text, tags)
  let out = ''
  const lineStart = (): void => {
    if (out && !out.endsWith('\n')) out += '\n'
  }
  let i = 0
  while (i < text.length) {
    const a = attrs[i]
    const kind = a.pre !== null ? `pre:${a.pre}` : a.quote ? 'quote' : 'text'
    let j = i
    while (j < text.length && (attrs[j].pre !== null ? `pre:${attrs[j].pre}` : attrs[j].quote ? 'quote' : 'text') === kind) j++
    if (kind === 'text') out += inline(text, attrs, i, j)
    else if (kind === 'quote') {
      lineStart()
      const body = inline(text, attrs, i, j).replace(/^\n+|\n+$/g, '')
      out += body
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n')
      if (j < text.length && text[j] !== '\n') out += '\n'
    } else {
      lineStart()
      const body = text.slice(i, j).replace(/^\n+|\n+$/g, '')
      out += '```' + (a.pre ?? '') + '\n' + body + '\n```'
      if (j < text.length && text[j] !== '\n') out += '\n'
    }
    i = j
  }
  return out
}

// ------------------------------------------------------------------ HTML

const BLOCK = /^(P|DIV|LI|H[1-6]|TR|UL|OL|TABLE|SECTION|ARTICLE|HEADER|FOOTER)$/
const SKIP = /^(STYLE|SCRIPT|META|HEAD|TITLE|NOSCRIPT|TEMPLATE)$/

/** HTML colado (Telegram Web, sites, documentos) → texto + tags no formato do Telegram */
export function htmlToTagged(html: string): { text: string; tags: ClipboardTag[] } | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let text = ''
  const tags: ClipboardTag[] = []
  const newline = (): void => {
    if (text && !text.endsWith('\n')) text += '\n'
  }

  const tagIdsOf = (el: HTMLElement): string[] => {
    const ids: string[] = []
    const t = el.tagName
    const st = el.style
    if (t === 'B' || t === 'STRONG' || /^(bold|[6-9]00)$/.test(st.fontWeight)) ids.push('**')
    if (t === 'I' || t === 'EM' || st.fontStyle === 'italic') ids.push('__')
    if (t === 'U' || t === 'INS' || st.textDecoration.includes('underline') || st.textDecorationLine.includes('underline')) ids.push('^^')
    if (t === 'S' || t === 'STRIKE' || t === 'DEL' || st.textDecoration.includes('line-through') || st.textDecorationLine.includes('line-through')) ids.push('~~')
    if (t === 'TG-SPOILER' || /spoiler/i.test(el.className)) ids.push('||')
    if (t === 'BLOCKQUOTE') ids.push('>')
    if (t === 'A') {
      const href = el.getAttribute('href') ?? ''
      if (isSafeUrl(href)) ids.push(href)
    }
    return ids
  }

  const walk = (node: Node, inPre: boolean): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const v = (node as Text).data
      text += inPre ? v : v.replace(/[ \t\r\n\f]+/g, ' ')
      return
    }
    if (!(node instanceof HTMLElement)) return
    const t = node.tagName
    if (SKIP.test(t)) return
    if (t === 'BR') {
      text += '\n'
      return
    }
    if (t === 'TG-EMOJI' || node.hasAttribute('data-document-id') || node.hasAttribute('emoji-id')) {
      const id = node.getAttribute('emoji-id') ?? node.getAttribute('data-document-id') ?? ''
      const alt = node.textContent || node.querySelector('img')?.alt || '⭐'
      if (/^\d{1,20}$/.test(id)) {
        tags.push({ offset: text.length, length: alt.length, id: `custom-emoji://${id}` })
        text += alt
        return
      }
    }
    if (t === 'IMG') {
      // Emojis desenhados como imagem (ex.: Telegram Web)
      const alt = node.getAttribute('alt') ?? ''
      if (alt && alt.length <= 16) text += alt
      return
    }
    const block = BLOCK.test(t) || t === 'BLOCKQUOTE' || t === 'PRE'
    if (block) newline()
    const start = text.length
    if (t === 'PRE') {
      const lang = (node.querySelector('code')?.className.match(/language-([\w+-]+)/) ?? [])[1] ?? ''
      text += node.textContent ?? ''
      if (text.length > start) tags.push({ offset: start, length: text.length - start, id: '```' + lang })
      newline()
      return
    }
    if (t === 'CODE') {
      text += node.textContent ?? ''
      if (text.length > start) tags.push({ offset: start, length: text.length - start, id: '`' })
      return
    }
    node.childNodes.forEach((c) => walk(c, inPre))
    const ids = tagIdsOf(node)
    if (ids.length && text.length > start) tags.push({ offset: start, length: text.length - start, id: ids.join(TAG_SEPARATOR) })
    if (block) newline()
  }

  walk(doc.body, false)
  // Tira quebras/espaços sobrando nas pontas sem desalinhar as tags
  const lead = text.length - text.replace(/^[\s]+/, '').length
  const trimmed = text.slice(lead).replace(/\s+$/, '')
  const fixed = tags
    .map((tg) => {
      const s = Math.max(0, tg.offset - lead)
      const e = Math.min(trimmed.length, tg.offset + tg.length - lead)
      return { ...tg, offset: s, length: e - s }
    })
    .filter((tg) => tg.length > 0)
  return trimmed ? { text: trimmed, tags: fixed } : null
}

/**
 * Decide o que colar: formatação do Telegram Desktop > HTML com formatação > texto puro.
 * Texto puro entra como está (é também o que o próprio editor copia, já com a marcação).
 */
export async function pastedSource(plain: string, html: string, fromTelegram: () => Promise<{ text: string; tags: ClipboardTag[] } | null>): Promise<string> {
  try {
    const tg = await fromTelegram()
    if (tg && tg.tags.length) return tagsToSource(tg.text, tg.tags)
  } catch {
    /* sem acesso à área de transferência do sistema: segue com o que o navegador deu */
  }
  if (html) {
    const parsed = htmlToTagged(html)
    if (parsed && parsed.tags.length) return tagsToSource(parsed.text, parsed.tags)
  }
  return plain.replace(/\r\n?/g, '\n')
}
