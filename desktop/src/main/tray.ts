/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/** Ícone na bandeja do sistema: mantém o agendador rodando com a janela fechada. Desenvolvido por: Bypass-dev */
import { Menu, Tray, nativeImage } from 'electron'
import { t } from '@shared/i18n'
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
  applyTrayTexts(tray, actions)
  tray.on('click', actions.show)
  return tray
}

/** Textos da bandeja no idioma atual (refeito quando o idioma muda) */
export function applyTrayTexts(tray: Tray, actions: TrayActions): void {
  tray.setToolTip(`CalendarPosTG — ${t('agendador ativo')}\n${t(CREDITS)}`)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: t('Abrir CalendarPosTG'), click: actions.show },
      { label: t('Novo post'), click: actions.newPost },
      { label: t('Verificar atualizações'), click: actions.checkUpdates },
      { type: 'separator' },
      { label: t(CREDITS), enabled: false },
      { type: 'separator' },
      { label: t('Sair (pausa o agendador)'), click: actions.quit }
    ])
  )
}
