/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Define o idioma ANTES de qualquer tela ser carregada (é o primeiro import do main.tsx).
 * A preferência fica nas Configurações (serviço interno); aqui usamos a última conhecida,
 * guardada localmente, para a abertura já sair no idioma certo.
 *
 * Desenvolvido por: Bypass-dev
 */
import { resolveLang, setLang, type LangPref } from '@shared/i18n'

const KEY = 'calendarpos.lang'

export function systemLocales(): readonly string[] {
  return navigator.languages?.length ? navigator.languages : [navigator.language]
}

function storedPref(): LangPref {
  const v = localStorage.getItem(KEY)
  return v === 'pt-BR' || v === 'en' ? v : 'system'
}

setLang(resolveLang(storedPref(), systemLocales()))
document.documentElement.lang = resolveLang(storedPref(), systemLocales())

/**
 * Aplica a preferência vinda das Configurações. Se mudar o idioma, recarrega a
 * interface para todos os textos saírem no idioma novo.
 */
export function applyLangPref(pref: LangPref | undefined): void {
  const next = pref ?? 'system'
  const before = resolveLang(storedPref(), systemLocales())
  if (next === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, next)
  if (resolveLang(next, systemLocales()) !== before) location.reload()
}
