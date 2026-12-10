/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { AnimatePresence, motion } from 'motion/react'
import { WifiOff } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { Sidebar, useGuardedNavigate } from '@/components/layout/Sidebar'
import { TitleBar } from '@/components/layout/TitleBar'
import { ConfirmHost } from '@/components/ui/ConfirmHost'
import { Toaster } from '@/components/ui/Toaster'
import { useBackendEvents } from '@/hooks/useBackendEvents'
import { useTheme } from '@/hooks/useTheme'
import { ActivityPage } from '@/pages/ActivityPage'
import { CalendarPage } from '@/pages/CalendarPage'
import { ChannelsPage } from '@/pages/Channels'
import { ComposerPage } from '@/pages/Composer'
import { Dashboard } from '@/pages/Dashboard'
import { Onboarding } from '@/pages/Onboarding'
import { QueuePage } from '@/pages/Queue'
import { SettingsPage } from '@/pages/SettingsPage'
import { Splash, SPLASH_MIN_MS } from '@/pages/Splash'
import { useApp, type Page } from '@/store/app'
import { useChats } from '@/store/chats'
import { useFolders } from '@/store/folders'
import { useDrafts } from '@/store/drafts'
import { useUpdate } from '@/store/update'
import { UpdatePrompt } from '@/components/settings/UpdatePrompt'
import { SaveTemplateHost } from '@/components/templates/SaveTemplateHost'
import { PostStatsHost } from '@/components/analytics/PostStatsHost'
import { AccountSwitchOverlay } from '@/components/accounts/AccountSwitcher'
import { useTemplates } from '@/store/templates'
import { useCustomEmoji } from '@/store/customEmoji'
import { usePosts } from '@/store/posts'
import { t } from '@shared/i18n'

const PAGES: Record<Page, () => ReactElement | null> = {
  dashboard: Dashboard,
  composer: ComposerPage,
  queue: QueuePage,
  calendar: CalendarPage,
  channels: ChannelsPage,
  activity: ActivityPage,
  settings: SettingsPage
}

function Shell() {
  const page = useApp((s) => s.page)
  const navKey = useApp((s) => s.navKey)
  const tgState = useApp((s) => s.telegram?.state)
  const go = useGuardedNavigate()
  const loadPosts = usePosts((s) => s.load)
  const loadChats = useChats((s) => s.load)
  const Current = PAGES[page]

  useEffect(() => useUpdate.getState().init(), [])

  useEffect(() => {
    void loadPosts().catch(() => undefined)
    void useDrafts.getState().load().catch(() => undefined)
    void loadChats().catch(() => undefined)
    void useFolders.getState().load().catch(() => undefined)
    void useTemplates.getState().load().catch(() => undefined)
  }, [loadPosts, loadChats])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && !e.shiftKey) {
        e.preventDefault()
        void go('composer')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  return (
    <div className="shell">
      <UpdatePrompt />
      <SaveTemplateHost />
      <PostStatsHost />
      <Sidebar />
      <div className="shell__main">
        <TitleBar />
        <AnimatePresence>
          {tgState === 'offline' && (
            <motion.div className="banner banner--warning" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
              <WifiOff size={15} /> {t('Sem conexão com o Telegram. Tentaremos reconectar automaticamente — posts vencidos serão enviados ao reconectar.')}
            </motion.div>
          )}
        </AnimatePresence>
        <main className="shell__content">
          <AnimatePresence mode="wait">
            <motion.div
              key={page === 'composer' ? `composer-${navKey}` : page}
              className="page-wrap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Current />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

export function App() {
  useBackendEvents()
  useTheme()
  const backend = useApp((s) => s.backend)
  const telegram = useApp((s) => s.telegram)
  const settings = useApp((s) => s.settings)
  // Mantém o onboarding visível até o usuário clicar em "Ir para o painel"
  const [onboarding, setOnboarding] = useState(false)

  const needsLogin = !!telegram && !telegram.authorized && telegram.state !== 'connecting'
  // Trocou/saiu da conta: os pacotes de emoji Premium eram da conta anterior
  const userId = telegram?.user?.id ?? null
  useEffect(() => {
    useCustomEmoji.getState().reset()
  }, [userId])
  useEffect(() => {
    if (needsLogin) setOnboarding(true)
  }, [needsLogin])

  // A abertura roda inteira mesmo quando o serviço fica pronto antes
  const [introDone, setIntroDone] = useState(false)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setTimeout(() => setIntroDone(true), reduced ? 0 : SPLASH_MIN_MS)
    return () => clearTimeout(id)
  }, [])
  // Só no modo demonstração (?splash): mantém a abertura na tela para revisar a animação
  const holdSplash = import.meta.env.DEV && new URLSearchParams(window.location.search).has('splash')
  const loading = holdSplash || !introDone || backend !== 'ready' || !telegram || !settings || (telegram.state === 'connecting' && !telegram.user)

  return (
    <>
      <AnimatePresence mode="wait">
        {loading && !onboarding ? (
          <motion.div
            key="splash"
            className="fill"
            exit={{ opacity: 0, scale: 1.12, filter: 'blur(14px)' }}
            transition={{ duration: 0.55, ease: [0.7, 0, 0.84, 0] }}
          >
            <Splash state={backend} />
          </motion.div>
        ) : onboarding || needsLogin ? (
          <motion.div key="onboarding" className="fill" exit={{ opacity: 0, scale: 1.02 }}>
            <Onboarding onFinish={() => setOnboarding(false)} />
          </motion.div>
        ) : (
          <motion.div
            key="shell"
            className="fill"
            initial={{ opacity: 0, scale: 0.97, filter: 'blur(6px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none', transform: 'none' } }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <Shell />
          </motion.div>
        )}
      </AnimatePresence>
      <ConfirmHost />
      <AccountSwitchOverlay />
      <Toaster />
    </>
  )
}
