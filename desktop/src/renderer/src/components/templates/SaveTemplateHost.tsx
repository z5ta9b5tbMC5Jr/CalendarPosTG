/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import { ImageIcon, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { t, tn } from '@shared/i18n'
import { Button } from '@/components/ui/Button'
import { Segmented, Switch } from '@/components/ui/Controls'
import { Field } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { snippet } from '@/lib/markup'
import { errorMessage } from '@/lib/rpc'
import { useTemplates } from '@/store/templates'
import { toast } from '@/store/toasts'

/** Janela "Salvar como modelo" (aberta de qualquer lugar via useTemplates.ask) */
export function SaveTemplateHost() {
  const request = useTemplates((s) => s.request)
  const close = useTemplates((s) => s.closeAsk)
  const templates = useTemplates((s) => s.list)
  const save = useTemplates((s) => s.save)
  const [mode, setMode] = useState<'new' | 'replace'>('new')
  const [name, setName] = useState('')
  const [replaceId, setReplaceId] = useState<number | null>(null)
  const [withTargets, setWithTargets] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!request) return
    setMode('new')
    setName(request.suggestedName)
    setReplaceId(templates[0]?.id ?? null)
    setWithTargets(request.targets.length > 0)
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request])

  if (!request) return null
  const replacing = mode === 'replace' ? templates.find((x) => x.id === replaceId) : undefined

  const submit = async (): Promise<void> => {
    const finalName = replacing ? replacing.name : name.trim()
    if (!finalName) {
      setError(t('Dê um nome para o modelo.'))
      return
    }
    setBusy(true)
    try {
      const saved = await save({
        id: replacing?.id,
        name: finalName,
        source: request.source,
        options: request.options,
        note: request.note,
        targets: withTargets ? request.targets : [],
        topics: withTargets ? request.topics : [],
        mediaIds: request.mediaIds
      })
      toast.success(replacing ? t('Modelo atualizado') : t('Modelo salvo'), t('"{name}" está em Postagens › Modelos.', { name: saved.name }))
      close()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const text = snippet(request.source, 220)
  return (
    <Modal open onClose={close} width={540} className="confirm template-save">
      <div className="confirm__head">
        <div className="confirm__icon template-save__icon">
          <Star size={22} />
        </div>
        <div className="grow">
          <h2>{t('Salvar como modelo')}</h2>
          <p className="muted">{t('Reutilize este post quantas vezes quiser e mude só o que for diferente. As imagens são guardadas junto com o modelo.')}</p>
        </div>
      </div>
      <div className="confirm__body col" style={{ gap: 14 }}>
        <div className="template-save__preview">
          <p className={text ? '' : 'subtle'}>{text || t('Somente imagem')}</p>
          {request.mediaIds.length > 0 && (
            <span className="chip-mini">
              <ImageIcon size={11} /> {tn(request.mediaIds.length, '{n} imagem', '{n} imagens')}
            </span>
          )}
        </div>
        {templates.length > 0 && (
          <Segmented
            layoutId="tpl-save"
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'new', label: t('Novo modelo') },
              { value: 'replace', label: t('Atualizar um existente') }
            ]}
          />
        )}
        {mode === 'new' ? (
          <Field
            label={t('Nome do modelo')}
            placeholder={t('Ex.: Anúncio curso de inglês')}
            maxLength={60}
            value={name}
            autoFocus
            error={error ?? undefined}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && void submit()}
          />
        ) : (
          <div className="col" style={{ gap: 6 }}>
            <span className="field__label" style={{ margin: 0 }}>
              {t('Substituir o conteúdo de')}
            </span>
            <select className="select" value={replaceId ?? ''} onChange={(e) => setReplaceId(Number(e.target.value))}>
              {templates.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            {error && <p className="field__error">{error}</p>}
          </div>
        )}
        <Switch
          checked={withTargets}
          disabled={!request.targets.length}
          onChange={setWithTargets}
          label={t('Guardar também os destinos')}
          description={
            request.targets.length
              ? tn(
                  request.targets.length,
                  '{n} canal/grupo já vem marcado ao usar o modelo',
                  '{n} canais/grupos já vêm marcados ao usar o modelo'
                )
              : t('Este conteúdo ainda não tem destinos')
          }
        />
      </div>
      <div className="confirm__foot">
        <div className="grow" />
        <Button variant="ghost" onClick={close}>
          {t('Cancelar')}
        </Button>
        <Button variant="primary" icon={<Star size={15} />} loading={busy} onClick={() => void submit()}>
          {replacing ? t('Atualizar modelo') : t('Salvar modelo')}
        </Button>
      </div>
    </Modal>
  )
}
