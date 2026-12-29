// The pieces that do not meet a rule, in the model it was tried on: in 3D when it
// is a version of a project, and always by their name.

import { useMemo, useState } from 'react'
import { checkSpec } from '../../../../lib/ids/ids-engine'
import { acrossVersions } from '../../../../lib/ids/ids-other-version'
import type { IdsSpecification } from '../../../../lib/ids/ids-types'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { Dialog, fmtInt } from '../../ui'
import { useNames } from '../../what/names'
import { useQ } from '../../what/strings'
import { useFiles } from '../round/review/files'
import ReviewViewer from '../round/viewer/ReviewViewer'
import type { ModelElements } from './model-elements'
import { useR } from './rules-i18n'

interface Piece { g: string; n: string; c: string; storey: string }
const PAGE = 50

export default function Pieces({ title, specs, model, onClose }: { title: string; specs: readonly IdsSpecification[]; model: ModelElements; onClose: () => void }) {
  const r = useR(), { elementName, kindName } = useNames(), [n, setN] = useState(PAGE), [one, setOne] = useState<string | null>(null)
  // The check keeps the first 200 of each; how many there are is known all the same.
  const { list, all } = useMemo(() => {
    const out = new Map<string, Piece>(); let total = 0, kept = 0
    for (const s of specs) { const x = checkSpec(acrossVersions(s), model.elements); total += x.failedCount; kept += x.failures.length; for (const f of x.failures) if (f.expressId >= 0) out.set(f.globalId || String(f.expressId), { g: f.globalId ?? '', n: f.name, c: f.ifcClass, storey: f.storey ?? '' }) }
    return { list: [...out.values()], all: total > kept ? total : out.size }
  }, [specs, model.elements])
  const project = useProjects().find((p) => p.id === model.from?.projectId), d = project?.deliveries.find((x) => x.id === model.from?.deliveryId), ids = useMemo(() => (one ? [one] : list.flatMap((x) => x.g || [])), [one, list])
  return (
    <Dialog title={title} size="xl" onClose={onClose}>
      <p className="mb-3 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{model.name} · {all > list.length ? r('The first {{a}} of {{b}}', { a: fmtInt(list.length), b: fmtInt(all) }) : fmtInt(list.length)}</p>
      {project && d && ids.length > 0 && <Shape project={project} d={d} ids={ids} />}
      <ul data-testid="pieces" className="divide-y divide-[var(--border)]">
        {list.slice(0, n).map((x, k) => { const row = <><span className="text-[13.5px] [overflow-wrap:anywhere]">{elementName(x)}</span><span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[kindName(x.c), x.storey].filter(Boolean).join(' · ')}{x.g && <span className="ml-2 font-mono text-[12px] select-all">{x.g}</span>}</span></>; return (
          <li key={x.g || k}>{d && x.g ? <button type="button" aria-pressed={one === x.g} onClick={() => setOne(one === x.g ? null : x.g)} className={`block min-h-[44px] w-full rounded-[8px] px-2 py-2 text-left hover:bg-[var(--surface-2)] ${one === x.g ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}>{row}</button> : <div className="px-2 py-2">{row}</div>}</li>
        ) })}
      </ul>
      {list.length > n && <button type="button" onClick={() => setN(n + 100)} className="mt-2 min-h-[44px] rounded-[4px] text-[13px] underline underline-offset-2">{r('Show more ({{n}} left)', { n: list.length - n })}</button>}
    </Dialog>
  )
}

function Shape({ project, d, ids }: { project: Project; d: Delivery; ids: string[] }) {
  const q = useQ(), files = useFiles(project, [d.id]), [shown, setShown] = useState(true)
  if (files[d.id] === null) return null
  return <div className="mb-3">
    <div className="h-[44dvh] min-h-[240px]"><ReviewViewer className="h-full" scene={{ key: `${d.id}|${ids.length}|${ids[0]}`, parts: [{ d: d.id, ids }], show: [d.id] }} next={null} files={files} name={() => d.fileName} onShown={(_, ok) => setShown(ok)} /></div>
    {!shown && <p role="status" className="mt-2 text-[13px] text-[var(--text-dim)]">{q('It could not be found in the drawing of the model: the file may have no shape for it.')}</p>}
  </div>
}
