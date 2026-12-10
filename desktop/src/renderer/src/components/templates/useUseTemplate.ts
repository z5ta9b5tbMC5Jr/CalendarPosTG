/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { errorMessage } from '@/lib/rpc'
import { useApp } from '@/store/app'
import { useTemplates } from '@/store/templates'
import { toast } from '@/store/toasts'

/** Abre o compositor já preenchido com o modelo (imagens copiadas, destinos marcados) */
export function useUseTemplate(): (id: number) => Promise<void> {
  const navigate = useApp((s) => s.navigate)
  const prepare = useTemplates((s) => s.prepare)
  const templates = useTemplates((s) => s.list)
  return async (id) => {
    try {
      const post = await prepare(id)
      const name = templates.find((t) => t.id === id)?.name ?? 'Modelo'
      navigate('composer', { composer: { template: post, templateName: name } })
      toast.info(`Modelo “${name}” aplicado`, 'Ajuste o que quiser, escolha a data e agende.')
    } catch (err) {
      toast.error('Não foi possível usar o modelo', errorMessage(err))
    }
  }
}
