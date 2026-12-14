/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { useEffect } from 'react'
import { useActivity } from '@/store/activity'
import { useApp } from '@/store/app'
import { useChats } from '@/store/chats'
import { useFolders } from '@/store/folders'
import { usePosts } from '@/store/posts'

/** Assina os eventos do backend e mantém os stores sincronizados em tempo real. */
export function useBackendEvents(): void {
  useEffect(() => {
    const api = window.calendarpos
    const app = useApp.getState()
    const offs = [
      api.backend.onState((s) => {
        useApp.getState().setBackend(s)
        if (s === 'ready') {
          void useApp.getState().loadTelegram().catch(() => undefined)
          void useApp.getState().loadSettings().catch(() => undefined)
        }
      }),
      api.on('telegram.state', (st) => {
        const prev = useApp.getState().telegram
        useApp.getState().setTelegram(st)
        if (st.state === 'ready' && prev?.state !== 'ready') {
          void useChats.getState().load().catch(() => undefined)
          void usePosts.getState().load().catch(() => undefined)
        }
      }),
      api.on('post.updated', (p) => usePosts.getState().upsert(p)),
      api.on('post.removed', ({ id }) => usePosts.getState().remove(id)),
      api.on('activity.added', (e) => useActivity.getState().add(e)),
      api.on('settings.changed', (s) => useApp.getState().setSettings(s)),
      api.on('folders.changed', () => void useFolders.getState().load()),
      api.on('ui.navigate', ({ page, postId }) => {
        const valid = ['dashboard', 'composer', 'queue', 'calendar', 'channels', 'activity', 'settings'] as const
        const target = valid.find((v) => v === page)
        if (target) useApp.getState().navigate(target, postId ? { focusPostId: postId } : {})
      })
    ]
    void api.backend.state().then((s) => {
      if (s) app.setBackend(s)
      if (s === 'ready') {
        void useApp.getState().loadTelegram().catch(() => undefined)
        void useApp.getState().loadSettings().catch(() => undefined)
      }
    })
    return () => offs.forEach((off) => off())
  }, [])
}
