// Rules and issues that came in a heap are not applied by themselves: they
// change how the project is checked, or fill its list. Here is the one press,
// with the way that each of them has.

import { Suspense, useState } from 'react'
import type { Row } from '../../../../lib/workspace/heap/work'
import { updateProject, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects } from '../../../../lib/workspace/projects/store'
import { page } from '../../page'
import { change, heapOf, type Heap } from './state'
import { useH } from './strings'

const ImportBcf = page(() => import('../../sections/issues/BcfDialogs').then((m) => ({ default: m.ImportBcf })), true)

const mark = (projectId: string, id: number, on: boolean): void => { const u = heapOf(projectId)?.used ?? []; change(projectId, { used: on ? [...new Set([...u, id])] : u.filter((x) => x !== id) }) }

export default function Use({ project, heap, link }: { project: Project; heap: Heap; link: string }) {
  const { t } = useH(), [file, setFile] = useState<{ row: number; f: File } | null>(null), [bad, setBad] = useState(false)
  const here = heap.rows.filter((r) => r.put?.fresh && r.place === 'document' && r.thing), rules = here.filter((r) => r.kind === 'rules' && !r.wrong), issues = here.filter((r) => r.kind === 'issues' && !heap.used?.includes(r.id)), now = heap.rules
  const check = async (r: Row): Promise<void> => {
    setBad(false)
    try {
      const { openIds } = await import('../../../../lib/ids/ids-open'), read = openIds(new Uint8Array(await (await r.thing!.open()).arrayBuffer()))
      if (!read.ok || !changeProjects((l) => updateProject(l, project.id, { check: { kind: 'ids', name: r.name, xml: read.xml } }))) { setBad(true); return }
      const h = heapOf(project.id); if (h?.rules) mark(project.id, h.rules.row, false)
      mark(project.id, r.id, true); change(project.id, { rules: { row: r.id, name: r.name, was: h?.rules?.was ?? project.check } })
    } catch { setBad(true) }
  }
  const back = (): void => { if (now && changeProjects((l) => updateProject(l, project.id, { check: now.was }))) { mark(project.id, now.row, false); change(project.id, { rules: undefined }) } else setBad(true) }
  return (
    <>
      {rules.filter((r) => r.id !== now?.row).map((r) => <button key={r.id} type="button" className={link} onClick={() => void check(r)}>{rules.length === 1 ? t('Use these rules from now on') : t('Use {{name}} from now on', { name: r.name })}</button>)}
      {issues.map((r) => <button key={r.id} type="button" className={link} onClick={() => { setBad(false); r.thing!.open().then((f) => setFile({ row: r.id, f }), () => setBad(true)) }}>{issues.length === 1 ? t('Read the issues') : t('Read {{name}}', { name: r.name })}</button>)}
      {now && <span className="basis-full text-[13px] [overflow-wrap:anywhere]">{t('The next versions are checked with {{name}}.', { name: now.name })} <button type="button" className={link} onClick={back}>{t('Go back to the rules of before')}</button></span>}
      {bad && <span role="alert" className="basis-full text-[13px] text-[var(--danger)]">{t('It could not be saved. Try again.')}</span>}
      {file && <Suspense fallback={null}><ImportBcf projects={[project]} start={file.f} onClose={() => setFile(null)} onDone={() => { mark(project.id, file.row, true); setFile(null) }} /></Suspense>}
    </>
  )
}
