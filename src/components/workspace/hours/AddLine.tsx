// One more line in the week: the project, and if they want one thing of it.

import { useState } from 'react'
import { NO_PROJECT } from '../../../lib/workspace/work/extra'
import { isBare, isOpen, type Entry } from '../../../lib/workspace/work/work-all'
import type { All } from '../sections/all-work/data'
import { Field, inputClass, Quiet } from '../ui'
import type { Hours } from './data'
import { mayChange } from '../../../lib/workspace/live/together'
import { useH } from './strings'

/** Of what is finished, the last ones: nobody books what ended a year ago. */
const LAST = 20
export default function AddLine({ all, hours, has, mine, onAdd }: { all: All; hours: Hours; has: (project: string, thing: string) => boolean; mine: (e: Entry) => boolean; onAdd: (project: string, thing: string) => void }) {
  const h = useH(), [open, setOpen] = useState(false), [project, setProject] = useState(''), [thing, setThing] = useState('')
  if (!open) return <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => setOpen(true)}>{h('Another project or task')}</Quiet>
  const own = [...all.by.values()].filter((e) => (e.projectId || NO_PROJECT) === project && !isBare(e) && !has(project, e.key)), text = (a: Entry, b: Entry): number => a.title.localeCompare(b.title)
  const groups = [{ name: h('With them now'), list: own.filter((e) => isOpen(e) && mine(e)).sort(text) }, { name: h('Of others, or of nobody'), list: own.filter((e) => isOpen(e) && !mine(e)).sort(text) }, { name: h('Finished'), list: own.filter((e) => !isOpen(e)).sort((a, b) => (a.ended < b.ended ? 1 : -1)).slice(0, LAST) }].filter((g) => g.list.length)
  return (
    <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (!project) return; onAdd(project, thing); setOpen(false); setProject(''); setThing('') }}>
      <Field label={h('Project')} className="w-full sm:w-[220px]"><select autoFocus className={inputClass} value={project} onChange={(e) => { setProject(e.target.value); setThing('') }}><option value="">{h('Choose…')}</option>{hours.projects.filter((p) => mayChange(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value={NO_PROJECT}>{h('Of no project')}</option></select></Field>
      <Field label={h('Task, if you want')} className="w-full sm:w-[280px]"><select className={inputClass} value={thing} disabled={!project} onChange={(e) => setThing(e.target.value)}><option value="">{h('Without a task')}</option>{groups.map((g) => <optgroup key={g.name} label={g.name}>{g.list.map((e) => <option key={e.key} value={e.key}>{e.title}</option>)}</optgroup>)}</select></Field>
      <Quiet type="submit" disabled={!project} className="!h-[44px] sm:!h-[34px]">{h('Add')}</Quiet>
    </form>
  )
}
