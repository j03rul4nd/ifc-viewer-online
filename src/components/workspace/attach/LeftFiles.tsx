// The files of a task or an issue that was given to another project: they do not
// move with it. Where they are is said, and they can be put here too.

import { useEffect, useState } from 'react'
import { attachedTo } from '../../../lib/evidence/spots'
import { evidenceOf } from '../../../lib/evidence/store'
import type { Proof } from '../../../lib/evidence/types'
import { openWorkspace } from '../sections/MyChecklist'
import { bring } from './bring'
import { fileKept } from './open'
import { useF } from './strings'

const link = 'text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] min-h-[44px] sm:min-h-[28px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
interface Left { id: string; name: string; files: Proof[] }

export default function LeftFiles({ to, id, name, projectId, projects }: { to: 'task' | 'issue'; id: string; name: string; projectId: string; projects: ReadonlyArray<{ id: string; name: string }> }) {
  const f = useF(), [left, setLeft] = useState<Left[]>([]), [gone, setGone] = useState(0), [busy, setBusy] = useState(false)
  const others = projects.filter((p) => p.id !== projectId).map((p) => p.id).join('|'), here = projects.some((p) => p.id === projectId)
  useEffect(() => {
    let live = true; setLeft([]); setGone(0)
    void (async () => {
      // What is here already was brought before: it is not offered again.
      const e = here ? await evidenceOf(projectId) : null, have = new Set(e ? attachedTo([...e.papers, ...e.proofs], to, id).map((p) => `${p.name}|${p.bytes}`) : [])
      const l = await Promise.all(projects.filter((p) => p.id !== projectId).map(async (p) => { const x = await evidenceOf(p.id); return { id: p.id, name: p.name, files: attachedTo([...x.papers, ...x.proofs], to, id).filter((y) => !have.has(`${y.name}|${y.bytes}`)) } }))
      if (live) setLeft(l.filter((x) => x.files.length))
    })()
    return () => { live = false }
  }, [others, projectId, to, id]) // eslint-disable-line react-hooks/exhaustive-deps -- the names do not change where they are
  const take = async (x: Left): Promise<void> => {
    setBusy(true)
    const l = await Promise.all(x.files.map(async (p) => { const b = await fileKept(p).catch(() => null); return b && new File([b], p.name, { type: b.type || p.type }) })), got = l.filter((y): y is File => !!y)
    setBusy(false); setGone(l.length - got.length); if (!got.length) return
    bring(projectId, { to, id, name }, got); setLeft((was) => was.filter((y) => y.id !== x.id))
  }
  return <>
    {left.map((x) => <p key={x.id} data-testid="left-files" className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[13px]">
      <button type="button" className={link} onClick={() => openWorkspace(`projects/${x.id}`)}>{x.files.length === 1 ? f('1 file of this stayed in {{project}}.', { project: x.name }) : f('{{n}} files of this stayed in {{project}}.', { n: x.files.length, project: x.name })}</button>
      {here && <button type="button" disabled={busy} className={`${link} font-medium`} onClick={() => void take(x)}>{f('Put a copy here')}</button>}
    </p>)}
    {gone > 0 && <p role="alert" className="mt-1.5 text-[13px] text-[var(--danger)]">{f('Files that are not in this browser, and were not copied: {{n}}.', { n: gone })}</p>}
  </>
}
