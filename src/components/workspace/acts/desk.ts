// The acts over what this browser has (lib/workspace/acts/types, `Desk`): the
// same list as the page Work, and the same functions as its buttons.

import { link } from '../../../lib/evidence/attach'
import { evidenceOf, unsay } from '../../../lib/evidence/store'
import type { Desk, May, World } from '../../../lib/workspace/acts/types'
import { erase } from '../../../lib/workspace/work/erase'
import { make, settle } from '../../../lib/workspace/work/make'
import { loadWork } from '../../../lib/workspace/work/store'
import { comment } from '../../../lib/workspace/work/talk'
import { issueIn, workIn } from '../../../lib/workspace/work/work-all'
import type { All } from '../sections/all-work/data'

export const worldOf = (all: Pick<All, 'entries' | 'by' | 'projects' | 'people' | 'name'>): World => ({ entries: all.entries, by: all.by, projects: all.projects, people: all.people, name: all.name })
export function deskOf(all: All, may: (x: May) => boolean, agent: string | null = null): Desk {
  const hands = { me: all.me, commit: all.work.commit, work: () => loadWork() ?? [] }
  return {
    me: all.me, today: all.today, agent, may, tab: true,
    read: async () => worldOf(all.now.current ?? all),
    write: async (w, given) => { const did = await settle(w.entries, given, hands, all.today); return did && { undo: did.undo, also: did.list.slice(given.length).map(([e]) => e.key) } },
    make: (d) => make({ me: all.me, work: { commit: all.work.commit } }, d),
    say: (e, text) => comment(e, text, hands, all.nameAt),
    attach: async (e, papers) => {
      const i = issueIn(e), w = workIn(e), spot = i ? { to: 'issue' as const, id: i.guid, name: i.title } : w ? { to: 'task' as const, id: w.created, name: w.title } : null; if (!spot || !e.projectId) return null
      const said = await link(e.projectId, all.me, papers, spot); return said === null ? null : async () => !said || unsay(e.projectId, said)
    },
    papers: async (id) => (await evidenceOf(id)).papers.map((p) => ({ id: p.id, name: p.name })),
    erase: (l) => erase(l, hands),
  }
}
