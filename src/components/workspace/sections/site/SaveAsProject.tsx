// The models that are open, as a project: their files, where each one was put,
// and how they looked. Only with the workspace on (lib/workspace/together-url).

import { useState } from 'react'
import { captureViewLook } from '../../../../lib/federation-restore'
import { manifestFromSession } from '../../../../lib/federation-session'
import { disciplineOf, useFederationStore } from '../../../../stores/federationStore'
import { isRigid, measureOf, placingIn, viewsIn, type Drawn } from '../../../../lib/evidence/together'
import { modelRegistry } from '../../../../lib/model-registry'
import type { ViewerAPI } from '../../../../lib/viewer'
import { bring } from '../../../../lib/workspace/from-viewer'
import type { SceneModel } from '../../../../types'
import { useS } from './strings'

const ZERO = { x: 0, y: 0, z: 0 }

export default function SaveAsProject({ models, api, chipClass }: { models: SceneModel[]; api: () => ViewerAPI | null; chipClass: string }) {
  const { t, many } = useS(), [busy, setBusy] = useState(false)
  // A model that came back from an old cache may not have its file.
  const whole = models.filter((m) => (modelRegistry.get(m.id)?.ifcBuffer.byteLength ?? 0) > 0), left = models.length - whole.length
  const save = async (): Promise<void> => {
    const v = api(); if (!v || busy) return
    setBusy(true)
    const drawn = whole.map((m): Drawn => ({ id: m.id, c: v.getModelCoordination(m.id) ?? ZERO, t: v.getModelTransform(m.id), bytes: modelRegistry.get(m.id)!.ifcBuffer.byteLength })), ref = measureOf(drawn)
    const fed = useFederationStore.getState(), look = captureViewLook(), order = ref ? [...whole].sort((a, b) => Number(b.id === ref.id) - Number(a.id === ref.id)) : whole, seen = { id: 'as-it-was', name: t('As it was when it was saved'), createdAt: Date.now(), colorByDiscipline: fed.colorByDiscipline, visible: Object.fromEntries(order.map((m) => [m.fileName, m.visible])), opacity: Object.fromEntries(order.map((m) => [m.fileName, fed.opacityById[m.id] ?? 1])), ...look }
    const m = manifestFromSession({ id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name: t('From the viewer'), models: order, parked: [], opacityById: fed.opacityById, disciplineById: Object.fromEntries(order.map((x) => [x.id, disciplineOf(x, fed.disciplineById)])), colorByDiscipline: fed.colorByDiscipline, views: [seen, ...fed.views.filter((x) => !/(^|:)as-it-was(-\d+)?$/.test(x.id))] })
    m.presentation.activeViewId = seen.id
    if (ref) m.presentation.views = viewsIn(ref, m.presentation.views)
    const refs = new Map(order.map((x, i) => [x.id, m.models[i].refId]))
    bring({
      name: m.name, manifest: m, measure: ref ? refs.get(ref.id)! : null, odd: drawn.filter((d) => !isRigid(d)).map((d) => refs.get(d.id)!),
      places: new Map(ref ? drawn.flatMap((d) => { const p = placingIn(ref, d); return p ? [[refs.get(d.id)!, p] as const] : [] }) : []),
      files: order.map((x) => ({ ref: refs.get(x.id)!, file: new File([modelRegistry.get(x.id)!.ifcBuffer], x.fileName) })),
    })
    const { openWorkspace } = await import('../MyChecklist')
    setBusy(false); openWorkspace('projects')
  }
  if (whole.length < 2) return null
  return (
    <div className="space-y-1">
      <button type="button" data-testid="save-as-project" className={`${chipClass} font-medium`} disabled={busy} onClick={() => void save()} title={t('The files stay in this browser, each one where you put it.')}>{t('Save as a project')}</button>
      {left > 0 && <p className="text-[11px] text-[var(--text-dim)]">{many('{{n}} model does not go: its file is not here any more./{{n}} models do not go: their files are not here any more.', left)}</p>}
    </div>
  )
}
