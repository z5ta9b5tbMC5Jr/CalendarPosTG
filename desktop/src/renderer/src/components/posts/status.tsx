/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  type LucideIcon,
  AlertTriangle,
  Trash2,
  XCircle,
  TimerOff
} from 'lucide-react'
import type { PostStatus } from '@shared/types'
import { Badge } from '@/components/ui/Misc'

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'

export const STATUS_META: Record<PostStatus, { label: string; tone: Tone; icon: LucideIcon; color: string }> = {
  scheduled: { label: 'Agendado', tone: 'accent', icon: Clock, color: 'var(--accent)' },
  sending: { label: 'Enviando', tone: 'info', icon: Loader2, color: 'var(--info)' },
  sent: { label: 'Publicado', tone: 'success', icon: CheckCircle2, color: 'var(--success)' },
  partial: { label: 'Parcial', tone: 'warning', icon: AlertTriangle, color: 'var(--warning)' },
  failed: { label: 'Falhou', tone: 'danger', icon: XCircle, color: 'var(--danger)' },
  cancelled: { label: 'Cancelado', tone: 'neutral', icon: Ban, color: 'var(--text-3)' },
  missed: { label: 'Perdido', tone: 'warning', icon: TimerOff, color: 'var(--warning)' },
  deleted: { label: 'Apagado', tone: 'neutral', icon: Trash2, color: 'var(--text-3)' }
}

export function StatusBadge({ status }: { status: PostStatus }) {
  const m = STATUS_META[status]
  const Icon = m.icon
  return (
    <Badge tone={m.tone} icon={<Icon size={12} className={status === 'sending' ? 'spin' : undefined} />}>
      {m.label}
    </Badge>
  )
}
