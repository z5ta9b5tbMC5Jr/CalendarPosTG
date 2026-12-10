/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { Activity, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ActivityEntry } from '@shared/types'
import { ActivityItem } from '@/components/posts/ActivityItem'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Controls'
import { Card, EmptyState, PageHeader } from '@/components/ui/Misc'
import { getLang, t } from '@shared/i18n'
import { fmt } from '@/lib/format'
import { errorMessage } from '@/lib/rpc'
import { useActivity } from '@/store/activity'
import { useApp } from '@/store/app'
import { confirm } from '@/store/confirm'
import { toast } from '@/store/toasts'

type Level = 'all' | 'success' | 'warning' | 'error'

export function ActivityPage() {
  const { items, loaded, hasMore, load, loadMore, clear } = useActivity()
  const navigate = useApp((s) => s.navigate)
  const [level, setLevel] = useState<Level>('all')

  useEffect(() => {
    void load()
  }, [load])

  const filtered = items.filter((i) => level === 'all' || i.level === level)
  const groups = useMemo(() => {
    const out: { day: string; items: ActivityEntry[] }[] = []
    for (const it of filtered) {
      const d = fmt(it.ts, getLang() === 'en' ? 'EEEE, MMMM d' : "EEEE, d 'de' MMMM")
      const last = out.at(-1)
      if (last?.day === d) last.items.push(it)
      else out.push({ day: d, items: [it] })
    }
    return out
  }, [filtered])

  const onClear = async (): Promise<void> => {
    const ok = await confirm({
      title: t('Limpar histórico?'),
      description: t('Todo o registro de atividades será apagado. Os posts não são afetados.'),
      confirmLabel: t('Limpar'),
      danger: true,
      level: 'single'
    })
    if (!ok) return
    try {
      await clear()
      toast.success(t('Histórico limpo'))
    } catch (err) {
      toast.error(t('Falha'), errorMessage(err))
    }
  }

  return (
    <div className="page">
      <PageHeader
        icon={<Activity size={22} />}
        title={t('Atividade')}
        subtitle={t('Tudo o que o agendador fez: envios, exclusões, falhas e alterações.')}
        actions={
          items.length > 0 && (
            <Button variant="ghost" icon={<Trash2 size={15} />} onClick={() => void onClear()}>
              {t('Limpar histórico')}
            </Button>
          )
        }
      />
      <div className="toolbar">
        <Segmented
          layoutId="act-level"
          value={level}
          onChange={setLevel}
          options={[
            { value: 'all', label: t('Tudo') },
            { value: 'success', label: t('Sucesso') },
            { value: 'warning', label: t('Avisos') },
            { value: 'error', label: t('Erros') }
          ]}
        />
      </div>
      {loaded && filtered.length === 0 ? (
        <EmptyState icon={<Activity size={26} />} title={t('Sem registros')} description={t('As ações do agendador aparecem aqui em tempo real.')} />
      ) : (
        <div className="col" style={{ gap: 18 }}>
          {groups.map((g) => (
            <section key={g.day}>
              <h4 className="day-group__title">
                <span>{g.day}</span>
              </h4>
              <Card className="activity-list activity-list--card">
                {g.items.map((a) => (
                  <ActivityItem key={a.id} item={a} onOpen={(id) => navigate('queue', { focusPostId: id })} />
                ))}
              </Card>
            </section>
          ))}
          {hasMore && level === 'all' && (
            <Button variant="ghost" onClick={() => void loadMore()}>
              {t('Carregar mais')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
