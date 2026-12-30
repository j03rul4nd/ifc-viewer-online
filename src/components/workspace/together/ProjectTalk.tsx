// What is said of the whole project, at the top of its activity. Of one thing,
// it is said in that thing.
import { useMemo, useState } from 'react'
import { usePlaces } from '../../../lib/evidence/rows'
import { nameOf, useTogether } from '../../../lib/workspace/live/together'
import { sayTalk, TALK, talkOf } from '../../../lib/workspace/live/talk'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import type { Message } from '../../../lib/workspace/threads/model'
import { Threads } from '../Threads'
import { SectionLabel } from '../ui'
import { useBeing, Writing } from './Here'
import { useG } from './strings'

export default function ProjectTalk({ project }: { project: string }) {
  const g = useG(), { on, people, me } = useTogether(), places = usePlaces(project), l = useMemo(() => (places === 'loading' ? [] : talkOf(places.rows)), [places]), [bad, setBad] = useState(false), mine = loadPerson()
  useBeing({ kind: 'project', project, id: TALK })
  // Alone there is nobody to talk to; what was said stays where it is.
  if (places === 'loading' || !mine || (!l.length && (!on || people.length < 2))) return null
  const change = async (to: Message[]): Promise<boolean> => { const had = new Set(l.map((m) => m.id)), ok = await sayTalk(project, to.filter((m) => !had.has(m.id))); setBad(!ok); return ok }
  return (
    <section className="mb-7 max-w-[720px]" data-testid="project-talk">
      <SectionLabel>{g('Conversation of the project')}</SectionLabel>
      <Threads messages={l} me={mine} people={people.filter((p) => p.id !== me).map((p) => nameOf(p.id, people)).filter(Boolean)} onChange={change} draftOf={`talk|${project}`} />
      <Writing id={TALK} />
      {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{g('It was not saved: this browser has no room left.')}</p>}
    </section>
  )
}
