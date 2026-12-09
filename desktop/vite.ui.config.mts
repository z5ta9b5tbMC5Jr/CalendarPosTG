/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

/**
 * Servidor só da interface, no navegador, com a API simulada (src/renderer/src/dev/mockApi.ts).
 * Não abre o Electron nem o backend: ideal para trabalhar no visual e gerar as capturas do README.
 *
 *   npm run dev:ui  →  http://localhost:5173/?page=dashboard
 *
 * Desenvolvido por: Bypass-dev
 */
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: resolve(import.meta.dirname, 'src/renderer'),
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src/renderer/src'),
      '@shared': resolve(import.meta.dirname, 'src/shared')
    }
  },
  plugins: [react()],
  server: { port: 5173, strictPort: true } // só localhost: não expõe na rede
})
