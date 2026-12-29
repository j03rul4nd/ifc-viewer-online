// The link of one thing: its address, who can open it now, and copying it with
// its name. Everything that copies a link in the workspace goes through here.

import { useCallback, useMemo } from 'react'
import { usePaidLive } from '../../../hooks/usePaidQuery'
import { linkTo, type LinkKind, type Thing } from '../../../lib/workspace/links/link'
import { switchesNow, whole } from '../../../lib/workspace/links/now'
import { reachOf, type Reach, type Sharing } from '../../../lib/workspace/links/reach'
import { richOf } from '../../../lib/workspace/links/rich'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useSharing } from '../../../lib/workspace/share/live'
import { copyRich } from './copy'
import { useL, type Lt } from './strings'

export const kindOf = (l: Lt, k: LinkKind): string => {
  switch (k) {
    case 'project': return l('Project'); case 'version': return l('Version'); case 'review': return l('Review of a version'); case 'compare': return l('Two versions compared'); case 'task': return l('Task'); case 'question': return l('Question'); case 'issue': return l('Problem'); case 'delivery': return l('Delivery')
    case 'document': return l('Document'); case 'photo': return l('Photo'); case 'plan': return l('Plan'); case 'day': return l('A day of the project'); case 'rules': return l('Rules'); case 'scene': return l('Saved scene'); case 'meeting': return l('Meeting'); case 'options': return l('Two solutions to choose from')
  }
}
export interface Linked {
  of: Thing
  /** As it is called on the screen: it goes in what is copied and never in the address. */
  name: string
  /** Its state and its day, in the words of the screen. */
  facts?: readonly (string | false | null | undefined)[]
  /** When it was last changed: what is a moment old has not gone up yet. */
  changed?: string
  /** It is kept only in this browser, whatever its project. */
  here?: boolean
  /** Who has it and who wrote it, by name: whom it is probably passed to. */
  has?: readonly string[]; wrote?: string
}

/** For who has many links to make: the summary of a meeting. */
export function useLinker(): { linkOf: (t: Thing, o?: Pick<Linked, 'changed' | 'here'>) => { url: string | null; reach: Reach }; live: boolean } {
  const live = usePaidLive(), s = useSharing(), projects = useProjects()
  const linkOf = useCallback((t: Thing, o: Pick<Linked, 'changed' | 'here'> = {}) => {
    const all: Sharing = { live, company: s.company, list: s.list, mine: s.mine, how: s.how }, reach = o.here ? 'loose' : reachOf(t, all, { example: !!projects.find((p) => p.id === t.project)?.example, changed: o.changed })
    // Whose it is goes in it only when they have it: otherwise it would shut the door to who can still be given it.
    const path = linkTo(t, live && (reach === 'company' || reach === 'soon' || reach === 'stuck') ? s.company : '', switchesNow())
    return { url: path && whole(path), reach }
  }, [live, s, projects])
  return { linkOf, live }
}

/** Null: it has no address that says no name, and then there is no button. */
export function useLink(x: Linked): { url: string; reach: Reach; live: boolean; copy: () => Promise<boolean> } | null {
  const l = useL(), { linkOf, live } = useLinker(), { of: t, changed, here } = x, { url, reach } = useMemo(() => linkOf(t, { changed, here }), [linkOf, t.kind, t.project, t.id, t.to, changed, here]) // eslint-disable-line react-hooks/exhaustive-deps
  const project = useProjects().find((p) => p.id === t.project)?.name
  if (!url) return null
  const facts = [kindOf(l, t.kind), t.kind !== 'project' && project !== x.name && project, ...(x.facts ?? [])].filter((f): f is string => !!f)
  return { url, reach, live, copy: () => copyRich(richOf({ name: x.name || kindOf(l, t.kind), facts, url })) }
}
