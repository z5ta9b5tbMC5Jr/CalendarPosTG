/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import {
  Bold,
  Code,
  Crown,
  EyeOff,
  HelpCircle,
  Italic,
  Link2,
  Quote,
  Smile,
  SquareCode,
  Strikethrough,
  Underline
} from 'lucide-react'
import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Kbd } from '@/components/ui/Misc'
import { Popover } from '@/components/ui/Popover'
import { countCustomEmoji, isSafeUrl, telegramLength } from '@/lib/markup'
import { useApp } from '@/store/app'
import { intlLocale, t, tk, tn } from '@shared/i18n'
import { EmojiPicker } from './EmojiPicker'
import { SourceInput, type SourceInputHandle } from './SourceInput'

type Wrap = { kind: 'wrap'; marker: string } | { kind: 'block' } | { kind: 'quote' }

interface Tool {
  id: string
  label: string
  shortcut: string
  icon: ReactNode
  action: Wrap
}

const TOOLS: Tool[] = [
  { id: 'b', label: tk('Negrito'), shortcut: 'Ctrl+B', icon: <Bold size={16} />, action: { kind: 'wrap', marker: '**' } },
  { id: 'i', label: tk('Itálico'), shortcut: 'Ctrl+I', icon: <Italic size={16} />, action: { kind: 'wrap', marker: '__' } },
  { id: 'u', label: tk('Sublinhado'), shortcut: 'Ctrl+U', icon: <Underline size={16} />, action: { kind: 'wrap', marker: '++' } },
  { id: 's', label: tk('Tachado'), shortcut: 'Ctrl+Shift+X', icon: <Strikethrough size={16} />, action: { kind: 'wrap', marker: '~~' } },
  { id: 'spoiler', label: tk('Spoiler'), shortcut: 'Ctrl+Shift+P', icon: <EyeOff size={16} />, action: { kind: 'wrap', marker: '||' } },
  { id: 'code', label: tk('Código'), shortcut: 'Ctrl+Shift+M', icon: <Code size={16} />, action: { kind: 'wrap', marker: '`' } },
  { id: 'pre', label: tk('Bloco de código'), shortcut: '', icon: <SquareCode size={16} />, action: { kind: 'block' } },
  { id: 'quote', label: tk('Citação'), shortcut: 'Ctrl+Shift+.', icon: <Quote size={16} />, action: { kind: 'quote' } }
]

/** Troca um trecho do texto (entra no desfazer do editor). */
function insertText(el: SourceInputHandle, start: number, end: number, text: string): void {
  el.replace(start, end, text)
}

export function Editor({
  value,
  onChange,
  limit,
  placeholder,
  onPasteImages
}: {
  value: string
  onChange: (v: string) => void
  limit: number
  placeholder?: string
  onPasteImages?: (files: File[] | null) => void
}) {
  const ta = useRef<SourceInputHandle>(null)
  const emojiBtn = useRef<HTMLButtonElement>(null)
  const linkBtn = useRef<HTMLButtonElement>(null)
  const helpBtn = useRef<HTMLButtonElement>(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [link, setLink] = useState<{ open: boolean; text: string; url: string; start: number; end: number }>({
    open: false,
    text: '',
    url: '',
    start: 0,
    end: 0
  })

  const length = telegramLength(value)
  const customCount = countCustomEmoji(value)
  const premium = useApp((st) => !!st.telegram?.user?.premium)
  const pct = Math.min(1, length / limit)
  const over = length > limit

  const apply = useCallback((action: Wrap) => {
    const el = ta.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e, value: v } = el
    const sel = v.slice(s, e)

    if (action.kind === 'wrap') {
      const m = action.marker
      // Alterna: se já estiver envolvido pelo marcador, remove
      if (v.slice(s - m.length, s) === m && v.slice(e, e + m.length) === m) {
        insertText(el, s - m.length, e + m.length, sel)
        el.setSelectionRange(s - m.length, e - m.length)
        return
      }
      if (sel.startsWith(m) && sel.endsWith(m) && sel.length >= m.length * 2) {
        const inner = sel.slice(m.length, sel.length - m.length)
        insertText(el, s, e, inner)
        el.setSelectionRange(s, s + inner.length)
        return
      }
      // Não envolve espaços das pontas (como o Telegram)
      const lead = sel.length - sel.trimStart().length
      const trail = sel.length - sel.trimEnd().length
      const core = sel.trim()
      insertText(el, s + lead, e - trail, `${m}${core}${m}`)
      const cs = s + lead + m.length
      el.setSelectionRange(cs, cs + core.length)
      return
    }
    if (action.kind === 'block') {
      const before = s > 0 && v[s - 1] !== '\n' ? '\n' : ''
      const after = e < v.length && v[e] !== '\n' ? '\n' : ''
      insertText(el, s, e, `${before}\`\`\`\n${sel}\n\`\`\`${after}`)
      const cs = s + before.length + 4
      el.setSelectionRange(cs, cs + sel.length)
      return
    }
    // citação: prefixa cada linha selecionada
    const lineStart = v.lastIndexOf('\n', s - 1) + 1
    const lineEndIdx = v.indexOf('\n', e)
    const lineEnd = lineEndIdx === -1 ? v.length : lineEndIdx
    const block = v.slice(lineStart, lineEnd)
    const lines = block.split('\n')
    const allQuoted = lines.every((l) => l.startsWith('>'))
    const next = lines.map((l) => (allQuoted ? l.replace(/^> ?/, '') : `> ${l}`)).join('\n')
    insertText(el, lineStart, lineEnd, next)
    el.setSelectionRange(lineStart, lineStart + next.length)
  }, [])

  const openLink = (): void => {
    const el = ta.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e, value: v } = el
    setLink({ open: true, text: v.slice(s, e), url: '', start: s, end: e })
  }

  const confirmLink = (): void => {
    const el = ta.current
    if (!el) return
    const url = link.url.trim()
    if (!isSafeUrl(url)) return
    const text = (link.text.trim() || url).replace(/[[\]]/g, '')
    insertText(el, link.start, link.end, `[${text}](${url})`)
    setLink((l) => ({ ...l, open: false }))
  }

  const insertEmoji = (emoji: string): void => {
    const el = ta.current
    if (!el) return
    insertText(el, el.selectionStart, el.selectionEnd, emoji)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (!(e.ctrlKey || e.metaKey)) return
    const k = e.key.toLowerCase()
    const map: Record<string, Wrap | 'link'> = e.shiftKey
      ? { x: { kind: 'wrap', marker: '~~' }, p: { kind: 'wrap', marker: '||' }, m: { kind: 'wrap', marker: '`' }, '>': { kind: 'quote' }, '.': { kind: 'quote' } }
      : { b: { kind: 'wrap', marker: '**' }, i: { kind: 'wrap', marker: '__' }, u: { kind: 'wrap', marker: '++' }, k: 'link' }
    const action = map[k]
    if (!action) return
    e.preventDefault()
    if (action === 'link') openLink()
    else apply(action)
  }

  const w = t('texto')
  const urlValid = link.url.trim() === '' || isSafeUrl(link.url.trim())

  return (
    <div className={clsx('editor', over && 'is-over')}>
      <div className="editor__toolbar">
        {TOOLS.map((tool, i) => (
          <span key={tool.id} className="row" style={{ gap: 0 }}>
            {(i === 5 || i === 7) && <span className="editor__sep" />}
            <button
              type="button"
              className="editor__tool"
              title={`${t(tool.label)}${tool.shortcut ? ` (${tool.shortcut})` : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => apply(tool.action)}
            >
              {tool.icon}
            </button>
          </span>
        ))}
        <span className="editor__sep" />
        <button
          ref={linkBtn}
          type="button"
          className="editor__tool"
          title={t('Link (Ctrl+K)')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={openLink}
        >
          <Link2 size={16} />
        </button>
        <button
          ref={emojiBtn}
          type="button"
          className={clsx('editor__tool', emojiOpen && 'is-active')}
          title={t('Emojis')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setEmojiOpen((o) => !o)}
        >
          <Smile size={16} />
        </button>
        <div className="grow" />
        <button ref={helpBtn} type="button" className="editor__tool" title={t('Guia de formatação')} onClick={() => setHelpOpen((o) => !o)}>
          <HelpCircle size={16} />
        </button>
      </div>

      <SourceInput ref={ta} value={value} onChange={onChange} onKeyDown={onKeyDown} onPasteImages={onPasteImages} placeholder={placeholder} />

      <div className="editor__footer">
        {customCount > 0 && !premium ? (
          <span className="editor__warn" title={t('Sem Premium o Telegram mostra o emoji comum no lugar')}>
            <Crown size={13} />{' '}
            {tn(customCount, '{n} emoji Premium: sua conta não é Premium, ele sairá como emoji comum.', '{n} emojis Premium: sua conta não é Premium, eles sairão como emoji comum.')}
          </span>
        ) : (
          <span className="subtle">
            {t('Dica: selecione um trecho e use')} <Kbd>Ctrl</Kbd>+<Kbd>B</Kbd>, <Kbd>I</Kbd>, <Kbd>U</Kbd>…
          </span>
        )}
        <div className="grow" />
        <span className={clsx('counter', over && 'is-over', pct > 0.9 && !over && 'is-near')}>
          <svg width="18" height="18" viewBox="0 0 20 20">
            <circle cx="10" cy="10" r="8" fill="none" stroke="var(--surface-3)" strokeWidth="2.5" />
            <circle
              cx="10"
              cy="10"
              r="8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray={`${pct * 50.27} 50.27`}
              strokeLinecap="round"
              transform="rotate(-90 10 10)"
              style={{ transition: 'stroke-dasharray 200ms' }}
            />
          </svg>
          {length.toLocaleString(intlLocale())} / {limit.toLocaleString(intlLocale())}
        </span>
      </div>

      <Popover anchor={emojiBtn} open={emojiOpen} onClose={() => setEmojiOpen(false)} placement="bottom-start">
        <EmojiPicker onPick={insertEmoji} />
      </Popover>

      <Popover anchor={linkBtn} open={link.open} onClose={() => setLink((l) => ({ ...l, open: false }))} className="link-popover">
        <form
          className="col"
          style={{ gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault()
            confirmLink()
          }}
        >
          <Field label={t('Texto')} value={link.text} onChange={(e) => setLink((l) => ({ ...l, text: e.target.value }))} placeholder={t('Texto do link')} />
          <Field
            label={t('Endereço')}
            value={link.url}
            autoFocus
            onChange={(e) => setLink((l) => ({ ...l, url: e.target.value }))}
            placeholder="https://"
            error={urlValid ? null : t('Use http(s)://, tg:// ou mailto:')}
          />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button size="sm" variant="ghost" type="button" onClick={() => setLink((l) => ({ ...l, open: false }))}>
              {t('Cancelar')}
            </Button>
            <Button size="sm" variant="primary" type="submit" disabled={!link.url.trim() || !urlValid}>
              {t('Inserir link')}
            </Button>
          </div>
        </form>
      </Popover>

      <Popover anchor={helpBtn} open={helpOpen} onClose={() => setHelpOpen(false)} placement="bottom-end" className="help-popover">
        <h4>{t('Formatação suportada')}</h4>
        <table>
          <tbody>
            <tr><td><code>**{w}**</code></td><td><b>{t('negrito')}</b></td></tr>
            <tr><td><code>__{w}__</code></td><td><i>{t('itálico')}</i></td></tr>
            <tr><td><code>++{w}++</code></td><td><u>{t('sublinhado')}</u></td></tr>
            <tr><td><code>~~{w}~~</code></td><td><s>{t('tachado')}</s></td></tr>
            <tr><td><code>||{w}||</code></td><td>{t('spoiler')}</td></tr>
            <tr><td><code>`{t('código')}`</code></td><td><code>{t('monoespaçado')}</code></td></tr>
            <tr><td><code>```{t('bloco')}```</code></td><td>{t('bloco de código')}</td></tr>
            <tr><td><code>[{w}](url)</code></td><td>{t('link')}</td></tr>
            <tr><td><code>&gt; {w}</code></td><td>{t('citação')}</td></tr>
            <tr><td><code>\*</code></td><td>{t('escapa um marcador')}</td></tr>
          </tbody>
        </table>
      </Popover>
    </div>
  )
}
