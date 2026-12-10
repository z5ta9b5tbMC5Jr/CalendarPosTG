/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Campo de texto do editor que mostra os emojis Premium como imagem, no meio do texto.
 *
 * O valor continua sendo o texto-fonte (com **marcadores** e ![🔥](tg://emoji?id=…)),
 * então o resto do app não muda. Cada emoji vira um bloco atômico na tela; posições
 * de cursor/seleção são sempre convertidas para posições no texto-fonte.
 * Desfazer/refazer, colar, recortar e Enter são tratados aqui para manter os dois em sincronia.
 *
 * Desenvolvido por: Bypass-dev
 */

import clsx from 'clsx'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { CustomEmoji } from '@/components/emoji/CustomEmoji'
import { pastedSource } from '@/lib/pasteFormat'

/** O mesmo subconjunto da API do <textarea> que o editor usa */
export interface SourceInputHandle {
  readonly value: string
  readonly selectionStart: number
  readonly selectionEnd: number
  focus: () => void
  setSelectionRange: (start: number, end: number) => void
  /** Troca o trecho [start, end) por `text` e põe o cursor no fim (entra no desfazer) */
  replace: (start: number, end: number, text: string) => void
}

const EMOJI_RE = /!\[([^\]\n]{1,16})\]\(tg:\/\/emoji\?id=(\d{1,20})\)/g
const SENTINEL = 'ed-sentinel'
const MAX_HISTORY = 300
const COALESCE_MS = 900

type Seg = { t: 'text'; v: string } | { t: 'emoji'; src: string; id: string; alt: string }

function segments(src: string): Seg[] {
  const out: Seg[] = []
  let last = 0
  for (const m of src.matchAll(EMOJI_RE)) {
    const i = m.index ?? 0
    if (i > last) out.push({ t: 'text', v: src.slice(last, i) })
    out.push({ t: 'emoji', src: m[0], id: m[2], alt: m[1] })
    last = i + m[0].length
  }
  if (last < src.length) out.push({ t: 'text', v: src.slice(last) })
  return out
}

const isEmojiEl = (n: Node): n is HTMLElement => n instanceof HTMLElement && !!n.dataset.src
const isSentinel = (n: Node): boolean => n instanceof HTMLBRElement && n.classList.contains(SENTINEL)

type Point = { node: Node; offset: number }

/** Texto-fonte do conteúdo atual + posições (no fonte) dos pontos pedidos */
function serialize(root: HTMLElement, points: Point[] = []): { text: string; pos: number[] } {
  let out = ''
  const pos = points.map(() => -1)
  const markAt = (node: Node, offset: number): void => {
    points.forEach((p, i) => {
      if (pos[i] === -1 && p.node === node && p.offset === offset) pos[i] = out.length
    })
  }
  const walk = (node: Node): void => {
    const kids = node.childNodes
    for (let i = 0; i < kids.length; i++) {
      markAt(node, i)
      const c = kids[i]
      if (c.nodeType === Node.TEXT_NODE) {
        const data = (c as Text).data
        points.forEach((p, k) => {
          if (pos[k] === -1 && p.node === c) pos[k] = out.length + Math.min(p.offset, data.length)
        })
        out += data.replace(/ /g, ' ')
      } else if (isEmojiEl(c)) {
        points.forEach((p, k) => {
          if (pos[k] === -1 && c.contains(p.node)) pos[k] = out.length + c.dataset.src!.length
        })
        out += c.dataset.src
      } else if (c instanceof HTMLBRElement) {
        if (!isSentinel(c)) out += '\n'
      } else if (c instanceof HTMLElement) {
        const block = /^(DIV|P|LI|H\d)$/.test(c.tagName)
        if (block && out.length && !out.endsWith('\n')) out += '\n'
        walk(c)
      }
    }
    markAt(node, kids.length)
  }
  walk(root)
  return { text: out, pos: pos.map((p) => (p === -1 ? out.length : p)) }
}

/** O DOM está exatamente como `render(text)` o deixaria? */
function isCanonical(root: HTMLElement, text: string): boolean {
  const expected = segments(text)
  let k = 0
  let buf = ''
  const kids = [...root.childNodes]
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i]
    if (c.nodeType === Node.TEXT_NODE) {
      buf += (c as Text).data
      continue
    }
    if (buf) {
      const seg = expected[k++]
      if (!seg || seg.t !== 'text' || seg.v !== buf) return false
      buf = ''
    }
    if (isEmojiEl(c)) {
      const seg = expected[k++]
      if (!seg || seg.t !== 'emoji' || seg.src !== c.dataset.src) return false
    } else if (isSentinel(c)) {
      if (i !== kids.length - 1 || !text.endsWith('\n')) return false
    } else return false
  }
  if (buf) {
    const seg = expected[k++]
    if (!seg || seg.t !== 'text' || seg.v !== buf) return false
  }
  if (k !== expected.length) return false
  const hasSentinel = kids.length > 0 && isSentinel(kids[kids.length - 1])
  return hasSentinel === text.endsWith('\n')
}

/** Ponto do DOM correspondente a uma posição do texto-fonte */
function pointAt(root: HTMLElement, p: number): Point {
  let acc = 0
  const kids = [...root.childNodes]
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i]
    if (c.nodeType === Node.TEXT_NODE) {
      const len = (c as Text).data.length
      if (p <= acc + len) return { node: c, offset: p - acc }
      acc += len
    } else if (isEmojiEl(c)) {
      const len = c.dataset.src!.length
      if (p <= acc) return { node: root, offset: i }
      if (p < acc + len) return { node: root, offset: i + 1 }
      acc += len
    } else if (isSentinel(c)) {
      return { node: root, offset: i }
    }
  }
  return { node: root, offset: kids.length }
}

interface Entry {
  v: string
  s: number
  e: number
}

export const SourceInput = forwardRef<
  SourceInputHandle,
  {
    value: string
    onChange: (v: string) => void
    onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void
    /** Imagens coladas (Ctrl+V): arquivos com caminho, ou null para ler a imagem da área de transferência */
    onPasteImages?: (files: File[] | null) => void
    placeholder?: string
    className?: string
  }
>(function SourceInput({ value, onChange, onKeyDown, onPasteImages, placeholder, className }, ref) {
  const root = useRef<HTMLDivElement>(null)
  const current = useRef(value)
  const lastSel = useRef<[number, number]>([value.length, value.length])
  const history = useRef<{
    stack: Entry[]
    idx: number
    at: number
    typing: boolean
  }>({
    stack: [{ v: value, s: value.length, e: value.length }],
    idx: 0,
    at: 0,
    typing: false
  })
  const composing = useRef(false)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [emojiEls, setEmojiEls] = useState<HTMLElement[]>([])

  const refreshEmojiList = useCallback((): void => {
    const el = root.current
    if (!el) return
    const next = [...el.querySelectorAll<HTMLElement>('span[data-src]')]
    setEmojiEls((prev) => (prev.length === next.length && prev.every((x, i) => x === next[i]) ? prev : next))
  }, [])

  const render = useCallback(
    (text: string): void => {
      const el = root.current
      if (!el) return
      const nodes: Node[] = segments(text).map((seg) => {
        if (seg.t === 'text') return document.createTextNode(seg.v)
        const span = document.createElement('span')
        span.className = 'ed-emoji'
        span.contentEditable = 'false'
        span.dataset.src = seg.src
        span.dataset.id = seg.id
        span.dataset.alt = seg.alt
        span.setAttribute('aria-label', seg.alt)
        return span
      })
      if (text.endsWith('\n')) {
        const br = document.createElement('br')
        br.className = SENTINEL
        nodes.push(br)
      }
      el.replaceChildren(...nodes)
      refreshEmojiList()
    },
    [refreshEmojiList]
  )

  const readSel = useCallback((): [number, number] | null => {
    const el = root.current
    const sel = window.getSelection()
    if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode) || !el.contains(sel.focusNode)) return null
    const { pos } = serialize(el, [
      { node: sel.anchorNode, offset: sel.anchorOffset },
      { node: sel.focusNode!, offset: sel.focusOffset }
    ])
    return [Math.min(pos[0], pos[1]), Math.max(pos[0], pos[1])]
  }, [])

  const writeSel = useCallback((s: number, e: number): void => {
    const el = root.current
    if (!el) return
    lastSel.current = [s, e]
    if (document.activeElement !== el) return
    const a = pointAt(el, s)
    const b = pointAt(el, e)
    window.getSelection()?.setBaseAndExtent(a.node, a.offset, b.node, b.offset)
  }, [])

  const getSel = useCallback((): [number, number] => readSel() ?? lastSel.current, [readSel])

  const push = (entry: Entry, typing: boolean): void => {
    const h = history.current
    const now = Date.now()
    h.stack = h.stack.slice(0, h.idx + 1)
    if (typing && h.typing && now - h.at < COALESCE_MS && h.idx > 0) h.stack[h.idx] = entry
    else {
      h.stack.push(entry)
      if (h.stack.length > MAX_HISTORY) h.stack.shift()
      h.idx = h.stack.length - 1
    }
    h.at = now
    h.typing = typing
  }

  /** Aplica um valor novo (render + cursor + avisa o pai) */
  const commit = useCallback(
    (v: string, s: number, e: number): void => {
      current.current = v
      render(v)
      writeSel(s, e)
      onChangeRef.current(v)
    },
    [render, writeSel]
  )

  const replace = useCallback(
    (start: number, end: number, text: string): void => {
      root.current?.focus()
      const v = current.current
      const next = v.slice(0, start) + text + v.slice(end)
      const caret = start + text.length
      push({ v: next, s: caret, e: caret }, false)
      commit(next, caret, caret)
    },
    [commit]
  )

  const travel = (dir: -1 | 1): void => {
    const h = history.current
    const idx = h.idx + dir
    if (idx < 0 || idx >= h.stack.length) return
    h.idx = idx
    h.typing = false
    const entry = h.stack[idx]
    commit(entry.v, entry.s, entry.e)
  }

  useImperativeHandle(
    ref,
    () => ({
      get value() {
        return current.current
      },
      get selectionStart() {
        return getSel()[0]
      },
      get selectionEnd() {
        return getSel()[1]
      },
      focus: () => {
        root.current?.focus()
        writeSel(...lastSel.current)
      },
      setSelectionRange: (s, e) => {
        root.current?.focus()
        writeSel(s, e)
      },
      replace
    }),
    [getSel, writeSel, replace]
  )

  // Valor trocado de fora (abrir rascunho, usar modelo, descartar…)
  useLayoutEffect(() => {
    if (value === current.current && root.current?.childNodes.length) return
    if (value === current.current && !value) return
    current.current = value
    render(value)
    history.current = {
      stack: [{ v: value, s: value.length, e: value.length }],
      idx: 0,
      at: 0,
      typing: false
    }
    lastSel.current = [value.length, value.length]
  }, [value, render])

  // Guarda a última seleção (o seletor de emoji e o popover de link tiram o foco)
  useEffect(() => {
    const onSel = (): void => {
      const s = readSel()
      if (s) lastSel.current = s
    }
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [readSel])

  // Eventos que precisam ser interceptados antes do navegador alterar o DOM
  useEffect(() => {
    const el = root.current
    if (!el) return
    const onBeforeInput = (ev: InputEvent): void => {
      const t = ev.inputType
      if (t === 'historyUndo' || t === 'historyRedo') {
        ev.preventDefault()
        travel(t === 'historyUndo' ? -1 : 1)
      } else if (t === 'insertParagraph' || t === 'insertLineBreak') {
        ev.preventDefault()
        const [s, e] = getSel()
        replace(s, e, '\n')
      } else if (t === 'insertFromDrop' || t === 'insertFromPaste') {
        ev.preventDefault()
        const text = ev.dataTransfer?.getData('text/plain') ?? ''
        if (!text) return
        let [s, e] = getSel()
        const target = ev.getTargetRanges?.()[0]
        if (t === 'insertFromDrop' && target) {
          const { pos } = serialize(el, [
            { node: target.startContainer, offset: target.startOffset },
            { node: target.endContainer, offset: target.endOffset }
          ])
          ;[s, e] = pos
        }
        replace(s, e, text.replace(/\r\n?/g, '\n'))
      } else if (t.startsWith('format')) {
        ev.preventDefault()
      }
    }
    el.addEventListener('beforeinput', onBeforeInput)
    return () => el.removeEventListener('beforeinput', onBeforeInput)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getSel, replace])

  const onInput = (): void => {
    const el = root.current
    if (!el || composing.current) return
    const sel = window.getSelection()
    const points = sel?.anchorNode
      ? [
          { node: sel.anchorNode, offset: sel.anchorOffset },
          { node: sel.focusNode!, offset: sel.focusOffset }
        ]
      : []
    const { text, pos } = serialize(el, points)
    const s = pos.length ? Math.min(pos[0], pos[1]) : text.length
    const e = pos.length ? Math.max(pos[0], pos[1]) : text.length
    current.current = text
    if (!isCanonical(el, text)) {
      render(text)
      writeSel(s, e)
    } else refreshEmojiList()
    lastSel.current = [s, e]
    push({ v: text, s, e }, true)
    onChangeRef.current(text)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const mod = e.ctrlKey || e.metaKey
    const k = e.key.toLowerCase()
    if (mod && (k === 'z' || k === 'y')) {
      e.preventDefault()
      travel(k === 'y' || e.shiftKey ? 1 : -1)
      return
    }
    onKeyDown?.(e)
  }

  // Colar: mantém a formatação do Telegram (e de HTML) e manda imagens para o post
  const pasteSeq = useRef(0)
  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>): void => {
    e.preventDefault()
    const dt = e.clipboardData
    const plain = dt.getData('text/plain')
    const html = dt.getData('text/html')
    const files = [...dt.files].filter((f) => f.type.startsWith('image/'))
    const hasImage = files.length > 0 || [...dt.items].some((it) => it.kind === 'file' && it.type.startsWith('image/'))
    if (hasImage && onPasteImages) {
      const withPath = files.length ? window.calendarpos.media.pathsOf(files) : []
      onPasteImages(withPath.length ? files : null)
    }
    if (!plain && !html) return
    const [s, en] = getSel()
    const seq = ++pasteSeq.current
    void pastedSource(plain, html, () => window.calendarpos.clipboard.telegram()).then((text) => {
      if (seq !== pasteSeq.current || !text) return
      // Se o texto mudou enquanto líamos a área de transferência, cola no cursor atual
      const v = current.current
      const [cs, ce] = s <= v.length && en <= v.length ? [s, en] : getSel()
      replace(cs, ce, text)
    })
  }

  const onCopy = (e: React.ClipboardEvent<HTMLDivElement>, cut: boolean): void => {
    const [s, en] = getSel()
    if (s === en) return
    e.preventDefault()
    e.clipboardData.setData('text/plain', current.current.slice(s, en))
    if (cut) replace(s, en, '')
  }

  return (
    <>
      <div
        ref={root}
        className={clsx('editor__input', 'source-input', className)}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-placeholder={placeholder}
        data-placeholder={placeholder}
        spellCheck
        onInput={onInput}
        onKeyDown={onKey}
        onPaste={onPaste}
        onCopy={(e) => onCopy(e, false)}
        onCut={(e) => onCopy(e, true)}
        onDragStart={(e) => e.preventDefault()}
        onCompositionStart={() => {
          composing.current = true
        }}
        onCompositionEnd={() => {
          composing.current = false
          onInput()
        }}
      />
      {emojiEls.map((el) => createPortal(<CustomEmoji id={el.dataset.id!} alt={el.dataset.alt!} size={21} />, el, `${el.dataset.id}-${emojiKey(el)}`))}
    </>
  )
})

const keys = new WeakMap<HTMLElement, number>()
let keySeq = 0
function emojiKey(el: HTMLElement): number {
  let k = keys.get(el)
  if (k === undefined) {
    k = ++keySeq
    keys.set(el, k)
  }
  return k
}
