/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Idiomas do app (pt-BR e inglês). O texto em português é a própria chave:
 *
 *   t('Novo post')                       → "New post" em inglês
 *   t('Post #{id} publicado', { id })    → "Post #12 published"
 *   tn(n, '{n} destino', '{n} destinos') → singular/plural já traduzido
 *   tk('Canal')                          → marca um texto fixo (fora de componentes) para tradução;
 *                                          traduza na hora de mostrar: t(KIND_LABEL[kind])
 *
 * Sem tradução, o texto original aparece (nunca uma chave crua). O idioma vem do
 * sistema operacional e pode ser trocado nas Configurações.
 *
 * Desenvolvido por: Bypass-dev
 */
import { EN } from './en'

export type Lang = 'pt-BR' | 'en'
export type LangPref = 'system' | Lang
export const LANGS: Lang[] = ['pt-BR', 'en']

/** Português para quem usa o sistema em português; qualquer outro idioma recebe inglês. */
export function resolveLang(pref: LangPref | null | undefined, systemLocales: readonly string[]): Lang {
  if (pref === 'pt-BR' || pref === 'en') return pref
  const first = systemLocales.find(Boolean) ?? ''
  return first.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
}

let current: Lang = 'pt-BR'
const listeners = new Set<(l: Lang) => void>()

export function setLang(lang: Lang): void {
  if (lang === current) return
  current = lang
  for (const fn of listeners) fn(lang)
}

export function getLang(): Lang {
  return current
}

export function onLangChange(fn: (l: Lang) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

type Vars = Record<string, string | number | null | undefined>

function fill(text: string, vars?: Vars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k])))
}

/** Traduz um texto escrito em português (com {variáveis} opcionais). */
export function t(pt: string, vars?: Vars): string {
  const text = current === 'en' ? (EN[pt] ?? pt) : pt
  return fill(text, vars)
}

/** Singular/plural: escolhe a forma pela quantidade e traduz. {n} recebe a quantidade. */
export function tn(n: number, one: string, many: string, vars?: Vars): string {
  return t(n === 1 ? one : many, { n, ...vars })
}

/** Marca um texto para tradução sem traduzir agora (constantes fora de componentes). */
export function tk<T extends string>(pt: T): T {
  return pt
}

/** Formatação de números e datas no idioma atual */
export function intlLocale(): string {
  return current === 'en' ? 'en-US' : 'pt-BR'
}
