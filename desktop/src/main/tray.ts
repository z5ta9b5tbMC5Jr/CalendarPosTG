/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Ícone na bandeja do sistema: mantém o agendador rodando com a janela fechada. Desenvolvido por: Bypass-dev */
import { Menu, Tray, nativeImage } from 'electron'
import { CREDITS } from '@shared/meta'
import { appIconPath } from './window'

export interface TrayActions {
  show: () => void
  newPost: () => void
  checkUpdates: () => void
  quit: () => void
}

export function createTray(actions: TrayActions): Tray {
  const icon = nativeImage.createFromPath(appIconPath()).resize({ width: 16, height: 16 })
  const tray = new Tray(icon)
  tray.setToolTip(`CalendarPosTG — agendador ativo\n${CREDITS}`)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir CalendarPosTG', click: actions.show },
      { label: 'Novo post', click: actions.newPost },
      { label: 'Verificar atualizações', click: actions.checkUpdates },
      { type: 'separator' },
      { label: CREDITS, enabled: false },
      { type: 'separator' },
      { label: 'Sair (pausa o agendador)', click: actions.quit }
    ])
  )
  tray.on('click', actions.show)
  return tray
}
