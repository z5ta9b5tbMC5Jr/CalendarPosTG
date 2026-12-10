/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { Fragment, useState, type ReactNode } from 'react'
import { CustomEmoji } from '@/components/emoji/CustomEmoji'
import type { MarkNode } from '@/lib/markup'
import { t } from '@shared/i18n'

const URL_RE = /\b(https?:\/\/[^\s<>()]+[^\s<>().,!?;:'"])|(@[A-Za-z][A-Za-z0-9_]{3,31})|(#[\p{L}\p{N}_]{2,})/gu

/** Destaca URLs, @menções e #hashtags como o cliente do Telegram faz. */
function autolink(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(URL_RE)) {
    const i = m.index ?? 0
    if (i > last) out.push(text.slice(last, i))
    out.push(
      <span key={`${keyBase}-l${i}`} className="tg-link">
        {m[0]}
      </span>
    )
    last = i + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function textWithBreaks(v: string, key: string, linkify: boolean): ReactNode {
  const parts = v.split('\n')
  return parts.map((p, i) => (
    <Fragment key={`${key}-${i}`}>
      {i > 0 && <br />}
      {linkify ? autolink(p, `${key}-${i}`) : p}
    </Fragment>
  ))
}

function Spoiler({ children }: { children: ReactNode }) {
  const [revealed, setRevealed] = useState(false)
  return (
    <span
      className={clsx('tg-spoiler', revealed && 'is-revealed')}
      onClick={() => setRevealed(true)}
      title={revealed ? undefined : t('Clique para revelar')}
    >
      {children}
    </span>
  )
}

export function RichText({ nodes, linkify = true }: { nodes: MarkNode[]; linkify?: boolean }) {
  const render = (list: MarkNode[], path: string, inLink = false): ReactNode =>
    list.map((n, i) => {
      const key = `${path}.${i}`
      switch (n.t) {
        case 'text':
          return <Fragment key={key}>{textWithBreaks(n.v, key, linkify && !inLink)}</Fragment>
        case 'b':
          return <strong key={key}>{render(n.c, key, inLink)}</strong>
        case 'i':
          return <em key={key}>{render(n.c, key, inLink)}</em>
        case 'u':
          return <u key={key}>{render(n.c, key, inLink)}</u>
        case 's':
          return <s key={key}>{render(n.c, key, inLink)}</s>
        case 'spoiler':
          return <Spoiler key={key}>{render(n.c, key, inLink)}</Spoiler>
        case 'code':
          return (
            <code key={key} className="tg-code">
              {n.v}
            </code>
          )
        case 'pre':
          return (
            <pre key={key} className="tg-pre">
              {n.lang && <span className="tg-pre__lang">{n.lang}</span>}
              <code>{n.v}</code>
            </pre>
          )
        case 'link':
          return (
            <span key={key} className="tg-link" title={n.href}>
              {render(n.c, key, true)}
            </span>
          )
        case 'quote':
          return (
            <blockquote key={key} className="tg-quote">
              {render(n.c, key, inLink)}
            </blockquote>
          )
        case 'emoji':
          return <CustomEmoji key={key} id={n.id} alt={n.alt} className="tg-custom-emoji" />
        default:
          return null
      }
    })
  return <>{render(nodes, 'r')}</>
}
