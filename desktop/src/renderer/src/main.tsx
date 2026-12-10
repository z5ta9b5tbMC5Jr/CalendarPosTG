/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

// Primeiro de tudo: o idioma (as telas leem textos ao carregar)
import './lib/bootLang'
import '@fontsource-variable/inter'
import './styles/tokens.css'
import './styles/base.css'
import './styles/ui.css'
import './styles/layout.css'
import './styles/composer.css'
import './styles/preview.css'
import './styles/pages.css'
import './styles/splash.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

async function bootstrap(): Promise<void> {
  // Modo demonstração (somente dev, fora do Electron) — removido do build de produção
  if (import.meta.env.DEV && !('calendarpos' in window)) {
    const { installMockApi } = await import('./dev/mockApi')
    installMockApi()
  }
  document.documentElement.dataset.platform = window.calendarpos.app.platform
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

void bootstrap()
