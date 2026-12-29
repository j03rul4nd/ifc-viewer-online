// ─── What happens when somebody opens a link ─────────────────────────────────
// First whose it is, then where it is. Until the company is known nothing is
// said, and to somebody of another one nothing is ever said (docs/LINKS.md,
// D1–D8). Pure: ./Door in the components reads what there is here.

import type { Link, LinkKind } from './link'

export interface Here {
  /** `none`: there are no accounts here. `in` with '' as its company: the server has not said it yet. */
  session: { at: 'none' | 'loading' | 'out' } | { at: 'in'; company: string }
  /** Projects of this browser, with their versions. */
  projects: ReadonlyMap<string, { versions: ReadonlySet<string>; /** Its company, if it was shared from or to here. */ shared?: string }>
  /** The ones the company shares, with who touched it last. Null: not known yet. */
  company: ReadonlyMap<string, { by: string | null }> | null
  // What is of the project of the link. Null: it is being read.
  issues: ReadonlyMap<string, number> | null
  tasks: readonly string[] | null
  proofs: ReadonlySet<string> | null
  /** Floor of each plan that is laid. */
  plans: ReadonlyMap<string, string> | null
  rules: ReadonlySet<string> | null
  scenes: ReadonlySet<string>
  /** Nobody answered in a while. */
  late?: boolean
}
export type Answer =
  | { what: 'open'; path: string }
  | { what: 'wait' }
  /** Cut or changed. */
  | { what: 'broken' }
  | { what: 'sign-in' }
  /** Of another company. It says nothing else. */
  | { what: 'closed' }
  /** The server does not answer: whose it is cannot be known. */
  | { what: 'unchecked' }
  /** The company shares it and it is not in this browser yet. */
  | { what: 'bring'; project: string }
  /** Not here, and nobody shares it. */
  | { what: 'away' }
  /** The project is here, or the company is the same, and that is not there. */
  | { what: 'missing'; kind: LinkKind; project: string; by: string | null }
  /** Several of the same instant. */
  | { what: 'which'; keys: string[] }

const q = (o: Record<string, string>): string => new URLSearchParams(o).toString()

export function answer(l: Link | null, h: Here): Answer {
  if (!l) return { what: 'broken' }
  const own = h.projects.get(l.project)
  if (l.company && h.session.at !== 'none') {
    if (h.session.at === 'out') return { what: 'sign-in' }
    const mine = h.session.at === 'in' ? h.session.company : ''
    // With no network, what this browser already had of that company is still theirs.
    if (!mine) { if (!h.late) return { what: 'wait' }; if (own?.shared !== l.company) return { what: 'unchecked' } }
    else if (mine !== l.company) return { what: 'closed' }
  }
  if (l.project && !own) {
    if (h.company?.has(l.project)) return { what: 'bring', project: l.project }
    // Whoever has a session may still find it in the list of their company.
    if (h.session.at === 'in' && !h.company) return h.late ? { what: 'unchecked' } : { what: 'wait' }
    return h.session.at === 'loading' && !h.late ? { what: 'wait' } : { what: 'away' }
  }
  const by = h.company?.get(l.project)?.by ?? null, id = l.id ?? '', p = l.project
  // What has no project never leaves the browser it was made in: it is of another one.
  const none = (): Answer => (p || l.company ? { what: 'missing', kind: l.kind, project: p, by } : { what: 'away' }), go = (path: string): Answer => ({ what: 'open', path })
  const has = (ids: ReadonlySet<string> | ReadonlyMap<string, unknown> | null, path: () => string): Answer => (!ids ? { what: 'wait' } : ids.has(id) ? go(path()) : none())
  const version = (path: string): Answer => (own?.versions.has(id) && (!l.to || own.versions.has(l.to)) ? go(path) : none())
  switch (l.kind) {
    case 'project': return go(`projects/${p}`)
    case 'version': return version(`projects/${p}/round/${id}`)
    case 'review': return version(`round/${p}/${id}/review`)
    case 'compare': return version(`round/${p}/compare?${q({ from: id, to: l.to ?? '' })}`)
    case 'delivery': return version(`work?${q({ open: `d-${id}` })}`)
    case 'issue': return has(h.issues, () => `issues/${id}`)
    case 'task': case 'question': {
      if (!h.tasks) return { what: 'wait' }
      // Here it may have a mark that it did not have there, or the other way round.
      const at = id.slice(0, 26), all = h.tasks.filter((k) => k.slice(0, 26) === at), keys = all.includes(id) ? [id] : all
      return keys.length === 1 ? go(`work?${q({ open: keys[0] })}`) : keys.length ? { what: 'which', keys } : none()
    }
    case 'document': return has(h.proofs, () => `projects/${p}?${q({ tab: 'documents', doc: id })}`)
    case 'photo': return has(h.proofs, () => `projects/${p}/site?${q({ photo: id })}`)
    case 'plan': return has(h.plans, () => `projects/${p}/site?${q({ sheets: '1', floor: h.plans!.get(id) ?? '' })}`)
    case 'day': return go(`projects/${p}/day?${q({ on: id })}`)
    case 'rules': return has(h.rules, () => `rules/library?${q({ set: id })}`)
    // By one of its versions: the page finds the discipline it is of today.
    case 'options': return version(`projects/${p}/options/of/${id}`)
    case 'scene': return has(h.scenes, () => `scenes/${id}`)
    case 'meeting': return go(p ? `meeting?${q({ project: p })}` : 'meeting')
  }
}
