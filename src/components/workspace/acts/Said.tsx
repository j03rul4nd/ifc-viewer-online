// Reads what is written in the search as something to do. It shows nothing: it
// gives the box its rows, and the box has one way of moving among all of them.
// Read only when somebody writes (search/CommandPalette).

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { read } from '../../../lib/workspace/acts/read'
import { run } from '../../../lib/workspace/acts/run'
import { projectIdFromPath } from '../search/useQuickAccess'
import type { SearchItem } from '../search/items'
import { useAll } from '../sections/all-work/data'
import { useA } from '../sections/all-work/strings'
import { openWorkspace } from '../sections/MyChecklist'
import { useAccess } from '../roles'
import { deskOf, worldOf } from './desk'
import { doIt } from './do'
import { goLine, lineOf, told, underLine, type Told, type Words } from './line'
import { menuOf } from './menu'
import { useY } from './strings'

export interface SaidNow { /** The text that this answers. */ q: string; told: Told | null; /** What is looked for, when it is not all that was written: "open the minutes of…". */ rest?: string; /** Only a thing to look for, or only a new one without saying so. */ bare?: boolean; /** Answers what is asked. */ pick: (id: string) => void }
export default function Said({ query, of, onSaid }: { query: string; /** The result whose menu is open. */ of: SearchItem | null; onSaid: (s: SaidNow) => void }) {
  const y = useY(), a = useA(), { i18n } = useTranslation(), lang = i18n.language || 'en', { can } = useAccess(), all = useAll(), [picked, setPicked] = useState<{ q: string; ids: ReadonlySet<string> }>({ q: '', ids: NONE })
  const q = query.trim(), picks = picked.q === q ? picked.ids : NONE, w = useMemo(() => worldOf(all), [all.entries, all.by, all.projects, all.people, all.name]) // eslint-disable-line react-hooks/exhaustive-deps
  // Each draw has another `all`: what was read depends on what is in it, or it would be read without end.
  const here = useRef({ all, can }); here.current = { all, can }; const edits = can('issue.edit'), makes = can('issue.create'), talks = can('comment'), { ready, today, me } = all
  const now = useMemo<Omit<SaidNow, 'pick'> | null>(() => {
    if (!ready) return null
    const x: Words = { y, a, lang }
    if (of) return { q, told: menuOf(of, w, x) }
    const r = read(q, { world: w, lang, today, projectId: projectIdFromPath(location.pathname) ?? undefined, picks })
    if (!r) return { q, told: null }
    if (r.is === 'find') return { q, told: null, rest: r.rest }
    if (r.is === 'go') return { q, told: { title: '', items: [{ key: 'act:go', kind: 'act', label: goLine(r, w, x), target: { type: 'do', run: () => { void run(r.act, r.input, deskOf(here.current.all, here.current.can), w).then((d) => { if (d.ok && d.path) openWorkspace(d.path) }) } } }] } }
    if (r.is !== 'do') return { q, told: told(r, w, x), ...(r.is === 'ask' && r.bare ? { bare: true } : {}) }
    if (!(r.act === 'comment' ? talks : r.act === 'make' ? makes : edits)) return r.bare ? { q, told: null } : { q, told: { title: '', note: y('You can look at this, but not change it.'), items: [] } }
    if (r.act === 'comment' && !me) return { q, told: { title: '', note: y('To write in a conversation, first say who you are.'), items: told({ is: 'no', why: 'words', things: r.things }, w, x)!.items } }
    const hint = underLine(r, w, x)
    return { q, bare: r.bare, told: { title: y('Press Return and it is done'), items: [{ key: 'act:do', kind: 'act', label: lineOf(r, w, x), ...(hint ? { hint } : {}), target: { type: 'do', run: () => { void doIt(r, w, here.current.all, here.current.can, x) } } }], ...(r.weak ? { after: true as const } : {}) } }
  }, [q, of, w, ready, today, me, y, a, lang, edits, makes, talks, picks])
  const pick = (id: string): void => setPicked({ q, ids: new Set([...picks, id]) })
  useLayoutEffect(() => { if (now) onSaid({ ...now, pick }) }, [now]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
const NONE: ReadonlySet<string> = new Set()
