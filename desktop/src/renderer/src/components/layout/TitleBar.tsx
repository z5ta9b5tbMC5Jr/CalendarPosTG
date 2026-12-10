/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { Moon, Rocket, Sun, Wifi, WifiOff } from 'lucide-react'
import { useApp } from '@/store/app'
import { useUpdate } from '@/store/update'
import { t, tk } from '@shared/i18n'

const PAGE_TITLES: Record<string, string> = {
  dashboard: tk('Início'),
  composer: tk('Compositor'),
  queue: tk('Postagens'),
  calendar: tk('Calendário'),
  channels: tk('Canais e grupos'),
  activity: tk('Atividade'),
  settings: tk('Configurações')
}

export function TitleBar() {
  const page = useApp((s) => s.page)
  const tg = useApp((s) => s.telegram?.state)
  const theme = useApp((s) => s.settings?.theme)
  const updateSettings = useApp((s) => s.updateSettings)
  const isDark = document.documentElement.dataset.theme === 'dark'
  const update = useUpdate((s) => s.status)
  const navigate = useApp((s) => s.navigate)

  const conn =
    tg === 'ready'
      ? { label: t('Agendador ativo'), cls: 'is-online', icon: <Wifi size={13} /> }
      : tg === 'connecting'
        ? { label: t('Conectando…'), cls: 'is-connecting', icon: <Wifi size={13} /> }
        : { label: t('Telegram offline'), cls: 'is-offline', icon: <WifiOff size={13} /> }

  return (
    <header className="titlebar drag">
      <AnimatePresence mode="wait">
        <motion.span
          key={page}
          className="titlebar__title"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
        >
          {t(PAGE_TITLES[page])}
        </motion.span>
      </AnimatePresence>
      <div className="grow" />
      <AnimatePresence>
        {(update?.state === 'downloaded' || update?.state === 'available') && (
          <motion.button
            className="update-pill no-drag"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => navigate('settings')}
            title={update.state === 'downloaded' ? t('Uma nova versão foi baixada. Clique para instalar.') : t('Há uma versão mais nova. Clique para atualizar.')}
          >
            <Rocket size={13} /> {update.state === 'downloaded' ? t('Atualização {version} pronta', { version: update.version }) : t('Atualizar para {version}', { version: update.version })}
          </motion.button>
        )}
      </AnimatePresence>
      <div className={clsx('conn-pill no-drag', conn.cls)} title={conn.label}>
        <span className="conn-pill__dot" />
        {conn.icon}
        {conn.label}
      </div>
      <button
        className="icon-btn icon-btn--sm icon-btn--ghost no-drag"
        title={t('Alternar tema')}
        onClick={() => void updateSettings({ theme: isDark ? 'light' : 'dark' })}
        data-theme-setting={theme}
      >
        {isDark ? <Sun size={16} /> : <Moon size={16} />}
      </button>
      <div className="titlebar__controls-space" />
    </header>
  )
}
