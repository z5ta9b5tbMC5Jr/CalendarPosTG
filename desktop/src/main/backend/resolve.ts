/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

export interface BackendCommand {
  command: string
  args: string[]
  cwd: string
}

/**
 * Produção: executável empacotado com PyInstaller em resources/backend.
 * Desenvolvimento: `python -m calendarpos` usando o venv de ../backend
 * (ou o interpretador definido em CALENDARPOS_PYTHON).
 */
export function resolveBackend(dataDir: string): BackendCommand {
  const dataArgs = ['--data-dir', dataDir]

  if (app.isPackaged) {
    const exe = process.platform === 'win32' ? 'calendarpos-backend.exe' : 'calendarpos-backend'
    const dir = join(process.resourcesPath, 'backend')
    return { command: join(dir, exe), args: dataArgs, cwd: dir }
  }

  const backendDir = resolve(app.getAppPath(), '..', 'backend')
  const venvPython =
    process.platform === 'win32'
      ? join(backendDir, '.venv', 'Scripts', 'python.exe')
      : join(backendDir, '.venv', 'bin', 'python')
  const python =
    process.env.CALENDARPOS_PYTHON ||
    (existsSync(venvPython) ? venvPython : process.platform === 'win32' ? 'python' : 'python3')

  // -E: ignora variáveis PYTHON*; -s: ignora site-packages do usuário; -u: sem buffer.
  // (o pacote é resolvido a partir do cwd = pasta backend)
  return { command: python, args: ['-E', '-s', '-u', '-m', 'calendarpos', ...dataArgs], cwd: backendDir }
}
