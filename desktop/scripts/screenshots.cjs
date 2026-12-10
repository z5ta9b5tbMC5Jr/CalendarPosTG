/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Captura as telas do app em modo demonstração (dados fictícios) para o README.
 *
 *   1) npm run dev:ui                      (em outro terminal)
 *   2) npx electron scripts/screenshots.cjs scripts/screenshots.json <pasta-saida>
 *   3) python ../scripts/readme_assets.py <pasta-saida>
 *
 * Cada item do roteiro: { name, query, storage?, steps?: [{ js, wait }], width?, height?, settle?, after? }
 * Helpers disponíveis nos passos: __click(seletor, texto?), __type(seletor, valor, indice?)
 * Passos também aceitam teclado real: { text: "digitado" } e { key: "Enter", mods?: ["control"] },
 * e { print: "expressão JS" } para registrar um valor no terminal.
 *
 * Desenvolvido por: Bypass-dev
 */
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const [script, outDir] = process.argv.slice(2)
if (!script || !outDir) {
  console.error('uso: electron scripts/screenshots.cjs <roteiro.json> <pasta-saida>')
  process.exit(1)
}
const BASE = process.env.UI_URL ?? 'http://localhost:5173/'
const shots = JSON.parse(fs.readFileSync(script, 'utf8'))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const HELPERS = `
window.__q = (sel, text) => [...document.querySelectorAll(sel)].find(e => !text || e.textContent.trim().includes(text));
window.__click = (sel, text) => { const e = __q(sel, text); if (!e) throw new Error('não achei ' + sel + ' ' + (text ?? '')); e.click(); return true };
window.__type = (sel, value, idx = 0) => { const e = [...document.querySelectorAll(sel)][idx]; if (!e) throw new Error('não achei ' + sel);
  const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(e, value); e.dispatchEvent(new Event('input', { bubbles: true })); return true };
`

app.on('window-all-closed', () => {})
app.whenReady().then(async () => {
  fs.mkdirSync(outDir, { recursive: true })
  // Aquece o servidor do Vite (a primeira carga otimiza dependências e recarrega)
  const warm = new BrowserWindow({ show: false })
  for (let i = 0; i < 10; i++) {
    try {
      await warm.loadURL(BASE)
      break
    } catch {
      await wait(1500)
    }
  }
  await wait(6000)
  warm.destroy()

  for (const s of shots) {
    // Renderização offscreen: janelas ocultas comuns não pintam de forma confiável
    const w = new BrowserWindow({
      width: s.width ?? 1340,
      height: s.height ?? 860,
      show: false,
      useContentSize: true,
      webPreferences: { offscreen: true }
    })
    w.webContents.on('console-message', (e) => {
      if (e.level === 'error') console.log('[console]', s.name, e.message.slice(0, 200))
    })
    await w.loadURL(BASE)
    const storage = Object.entries(s.storage ?? {})
      .map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(v))});`)
      .join('')
    await w.webContents.executeJavaScript(`localStorage.clear(); ${storage} true`)
    await w.loadURL(BASE + '?' + (s.query ?? ''))
    await wait(s.settle ?? 3000)
    for (const step of s.steps ?? []) {
      try {
        if (step.js) await w.webContents.executeJavaScript(HELPERS + step.js + '; true')
        if (step.text) await w.webContents.insertText(step.text)
        if (step.key) {
          const mods = step.mods ?? []
          w.webContents.sendInputEvent({ type: 'keyDown', keyCode: step.key, modifiers: mods })
          if ((step.key.length === 1 || step.key === 'Enter') && !mods.length)
            w.webContents.sendInputEvent({ type: 'char', keyCode: step.key === 'Enter' ? '\r' : step.key })
          w.webContents.sendInputEvent({ type: 'keyUp', keyCode: step.key, modifiers: mods })
        }
        if (step.print) console.log('[print]', s.name, await w.webContents.executeJavaScript(HELPERS + step.print))
      } catch (e) {
        console.log('[passo]', s.name, e.message)
      }
      await wait(step.wait ?? 700)
    }
    await wait(s.after ?? 1200)
    // Às vezes o offscreen entrega um quadro ainda vazio: tenta de novo
    let png = (await w.capturePage()).toPNG()
    for (let i = 0; i < 4 && png.length < 20_000; i++) {
      w.webContents.invalidate()
      await wait(1500)
      png = (await w.capturePage()).toPNG()
    }
    fs.writeFileSync(path.join(outDir, s.name + '.png'), png)
    console.log('ok', s.name)
    w.destroy()
  }
  app.quit()
})
