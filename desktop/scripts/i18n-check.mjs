/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Confere as traduções: todo texto marcado com t('…'), tn(n, '…', '…') ou tk('…')
 * precisa ter versão em inglês em src/shared/i18n/en/. Também lista textos com acento
 * que parecem ter ficado fora do t() (só um alerta: revise à mão).
 *
 * Uso: node scripts/i18n-check.mjs [--strict]   (--strict: falha também nos alertas)
 * Desenvolvido por: Bypass-dev
 */
import { build } from 'rolldown'
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL, fileURLToPath } from 'node:url'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const src = join(root, 'src')
const strict = process.argv.includes('--strict')

// Carrega o catálogo em inglês (TypeScript) compilando-o na hora
const dir = mkdtempSync(join(tmpdir(), 'i18n-'))
const out = join(dir, 'en.mjs')
await build({ input: join(src, 'shared/i18n/en/index.ts'), platform: 'node', logLevel: 'silent', output: { file: out, format: 'esm' } })
const { EN } = await import(pathToFileURL(out).href)
rmSync(dir, { recursive: true, force: true })

const files = []
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) {
      if (f === 'i18n' || f === 'dev') continue
      walk(p)
    } else if (/\.(ts|tsx)$/.test(f) && !f.endsWith('.d.ts')) files.push(p)
  }
}
walk(src)

// Literal entre aspas simples ou duplas (com escapes)
const LIT = String.raw`'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"`
const reT = new RegExp(String.raw`\b(?:t|tk)\(\s*(?:${LIT})`, 'g')
const reN = new RegExp(String.raw`\btn\([^,]+,\s*(?:${LIT})\s*,\s*(?:${LIT})`, 'g')
const unescape = (s) => s.replace(/\\(.)/g, '$1')

const missing = new Map()
const used = new Set()
const warns = []
for (const f of files) {
  const code = readFileSync(f, 'utf8')
  const rel = relative(root, f)
  const add = (k) => {
    if (k == null) return
    k = unescape(k)
    used.add(k)
    if (!(k in EN)) missing.set(k, rel)
  }
  for (const m of code.matchAll(reT)) add(m[1] ?? m[2])
  for (const m of code.matchAll(reN)) {
    add(m[1] ?? m[2])
    add(m[3] ?? m[4])
  }
  // Alerta: texto com acento fora de t()/tn()/tk() e fora de comentários
  code.split('\n').forEach((line, i) => {
    const l = line.trim()
    if (l.startsWith('//') || l.startsWith('*') || l.startsWith('/*')) return
    if (/console\.|log\.|aria-hidden/.test(l)) return
    const noT = l.replace(new RegExp(String.raw`\b(?:t|tk|tn)\((?:[^()'"]|${LIT})*\)`, 'g'), '')
    if (/[ãõçáéíóúâêôà]/i.test(noT.replace(/\/\/.*$/, '')) && /['"`>]/.test(noT)) warns.push(`${rel}:${i + 1}  ${l.slice(0, 110)}`)
  })
}

console.log(`Textos marcados: ${used.size} · traduzidos: ${used.size - missing.size} · faltando: ${missing.size}`)
if (missing.size) {
  console.log('\nSem tradução em inglês:')
  for (const [k, f] of missing) console.log(`  ${JSON.stringify(k)}   (${f})`)
}
if (warns.length) {
  console.log(`\nPossíveis textos fora do t() (${warns.length}):`)
  for (const w of warns) console.log('  ' + w)
}
process.exit(missing.size || (strict && warns.length) ? 1 : 0)
