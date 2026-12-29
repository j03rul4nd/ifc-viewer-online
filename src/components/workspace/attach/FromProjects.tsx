// In Files, under the list: the papers and the photos are kept in their
// project, and whoever looks for one here is told where it is.

import { useEffect, useMemo, useState } from 'react'
import { Paperclip } from 'lucide-react'
import { newestOf } from '../../../lib/evidence/spots'
import { evidenceOf } from '../../../lib/evidence/store'
import { useProjects } from '../../../lib/workspace/projects/store'
import { wsLocale } from '../i18n'
import { paperItems } from '../search/papers'
import type { SearchItem } from '../search/items'
import { openWorkspace } from '../sections/MyChecklist'
import { sitePath } from '../sections/site/path'
import { fmtInt } from '../ui'
import { finder } from './find'
import { useF } from './strings'

const link = 'min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const MOST = 5
/** `files`: the ones that are in the folder that is open. Null: at the top, where all the projects are. */
export default function FromProjects({ files, search }: { files: ReadonlySet<string> | null; search: string }) {
  const f = useF(), lang = wsLocale(), projects = useProjects(), [got, setGot] = useState<{ docs: Map<string, number>; photos: Map<string, number>; items: SearchItem[] } | null>(null)
  const of = useMemo(() => projects.filter((p) => !p.archived && (!files || p.deliveries.some((d) => d.fileId && files.has(d.fileId)))), [projects, files])
  useEffect(() => {
    let live = true
    void (async () => {
      const docs = new Map<string, number>(), photos = new Map<string, number>()
      for (const p of of) { const e = await evidenceOf(p.id); docs.set(p.id, e.papers.filter((x) => !newestOf(e.papers, x.id)).length); photos.set(p.id, e.proofs.length) }
      const items = await paperItems(of, [], lang); if (live) setGot({ docs, photos, items })
    })().catch(() => undefined)
    return () => { live = false }
  }, [of, lang])
  if (!got) return null
  const typed = search.trim(), has = finder(typed), found = typed ? got.items.filter((x) => has(x.label, ...(x.keywords ?? []))) : [], there = of.filter((p) => got.docs.get(p.id) || got.photos.get(p.id))
  if (typed ? !found.length : !there.length) return null
  return (
    <section data-testid="files-papers" aria-label={f('In the projects')} className="text-[13.5px]">
      <h2 className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-dim)]"><Paperclip aria-hidden size={13} />{typed ? f('Found in the documents of the projects') : f('The papers and the photos are in their project')}</h2>
      <ul className="mt-1 m-0 p-0 list-none">{typed ? found.slice(0, MOST).map((x) => <li key={x.key}><button type="button" className={link} onClick={() => { if (x.target.type === 'path') openWorkspace(x.target.path) }}>{x.label}</button> <span className="text-[var(--text-dim)]">{x.hint}</span></li>)
        : there.slice(0, MOST).map((p) => <li key={p.id} className="flex flex-wrap items-baseline gap-x-3"><span className="[overflow-wrap:anywhere]">{p.name}</span>
          {!!got.docs.get(p.id) && <button type="button" className={link} onClick={() => openWorkspace(`projects/${p.id}?tab=documents`)}>{f('Documents: {{n}}', { n: fmtInt(got.docs.get(p.id)!) })}</button>}
          {!!got.photos.get(p.id) && <button type="button" className={link} onClick={() => openWorkspace(sitePath(p.id))}>{f('Photos: {{n}}', { n: fmtInt(got.photos.get(p.id)!) })}</button>}</li>)}</ul>
      {(typed ? found : there).length > MOST && <p className="text-[12.5px] text-[var(--text-dim)]">{f('And {{n}} more', { n: fmtInt((typed ? found : there).length - MOST) })}</p>}
    </section>
  )
}
