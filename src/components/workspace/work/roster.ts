// Who there is to assign work to. The sample studio has its six; somebody with
// work of their own has themselves and whoever already appears in it (tasks,
// files, issues). A new person is just a name typed where they are assigned, so
// there is no list to keep and nobody made up in it.

import type { Person, WorkItem } from '../../../lib/workspace/work/model'
import { loadPerson, personAt } from '../../../lib/workspace/projects/gate'
import { ME, MEMBERS } from '../sections/team/sample'

export const PEOPLE: Person[] = MEMBERS.map((m) => ({ id: m.id, name: m.name, initials: m.initials, title: m.title, guest: m.role === 'guest' }))

/** How to call the user while they have not said their name; null with the sample studio. */
let own: string | null = null
let third = ''
/** Set by the workspace before its sections draw. */
export const setOwnPeople = (me: string | null, inSentence = me ?? ''): void => { own = me; third = inSentence }
export const ownPeople = (): boolean => own !== null

export function initials(name: string): string {
  const w = name.split('@')[0].split(/[\s._-]+/).filter(Boolean)
  return ((w[0]?.[0] ?? '?') + (w.length > 1 ? w[w.length - 1][0] : w[0]?.[1] ?? '')).toUpperCase()
}

/** `at`: when it was done. On one computer "me" has been more than one person. */
export function personOf(id: string, at?: string): Person {
  if (own !== null && id === ME) { const name = (at ? personAt(at) : loadPerson()) || own; return { id, name, initials: initials(name) } }
  // A task given to somebody of the sample before having work of their own keeps saying who it was.
  return PEOPLE.find((p) => p.id === id) ?? { id, name: id, initials: initials(id) }
}

/** The name as the subject of a sentence: "Me created it" is not one. */
export const actorName = (id: string, at?: string): string => (own !== null && id === ME && !loadPerson() ? third : personOf(id, at).name)

export function rosterOf(sample: boolean, items: readonly WorkItem[], names: readonly string[]): Person[] {
  if (sample) return PEOPLE
  const me = personOf(ME), seen = new Set([me.name.toLowerCase()]), out: Person[] = []
  for (const id of [...items.flatMap((i) => [...i.assignees, ...i.reviewers.map((r) => r.who)]), ...names]) {
    const p = personOf(id), key = p.name.trim().toLowerCase()
    if (id === ME || !key || seen.has(key)) continue
    seen.add(key); out.push(p)
  }
  return [me, ...out.sort((a, b) => a.name.localeCompare(b.name))]
}
