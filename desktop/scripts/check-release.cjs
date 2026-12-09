/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Confere, antes de publicar, que a versão é a mesma em todo o projeto (e na tag do Git, no CI).
 * Uma versão inconsistente faria o atualizador oferecer a mesma atualização para sempre.
 *
 * Desenvolvido por: Bypass-dev
 */
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..', '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')

const versions = {
  'desktop/package.json': JSON.parse(read('desktop/package.json')).version,
  'backend/pyproject.toml': (read('backend/pyproject.toml').match(/^version = "([^"]+)"/m) || [])[1],
  'backend/calendarpos/__init__.py': (read('backend/calendarpos/__init__.py').match(/__version__ = "([^"]+)"/) || [])[1]
}
const tag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : null
if (tag) versions[`tag ${tag}`] = tag.replace(/^v/, '')

const unique = new Set(Object.values(versions))
for (const [where, v] of Object.entries(versions)) console.log(`${String(v).padEnd(10)} ${where}`)

// Os créditos fazem parte da licença: a release não sai sem eles
const credits = 'Desenvolvido por: Bypass-dev'
const mustHaveCredits = ['LICENSE', 'README.md', 'desktop/src/shared/meta.ts', 'backend/calendarpos/__init__.py']
const missing = mustHaveCredits.filter((p) => !read(p).includes(credits) && !read(p).includes('Bypass-dev'))

if (unique.size !== 1 || [...unique][0] === undefined) {
  console.error('\n✖ Versões diferentes. Use: python scripts/set_version.py X.Y.Z')
  process.exit(1)
}
if (missing.length) {
  console.error(`\n✖ Créditos ausentes em: ${missing.join(', ')}`)
  process.exit(1)
}
console.log(`\n✔ Tudo pronto para a versão ${[...unique][0]}`)
