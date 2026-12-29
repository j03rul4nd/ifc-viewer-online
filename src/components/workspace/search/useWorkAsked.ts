// The work that somebody asks for in the search. Read only when it is asked for.

import { useEffect, useMemo, useState } from 'react'
import type { Issue } from '../../../lib/workspace/issues/model'
import type { Project } from '../../../lib/workspace/projects/model'
import type { SearchItem } from './items'

type Mod = typeof import('./work-asked') & { entries: (issues: readonly Issue[], projects: readonly Project[]) => { list: import('../../../lib/workspace/work/work-all').Entry[]; name: (id: string) => string; people: Array<{ id: string; name: string }>; today: string } }
let kept: Promise<Mod> | null = null
const load = (): Promise<Mod> => (kept ??= Promise.all([import('./work-asked'), import('./work-entries')]).then(([a, b]) => ({ ...a, entries: b.entries })))

export function useWorkAsked(asked: string, issues: readonly Issue[] | undefined, projects: readonly Project[] | null, lang: string, on: boolean): { title: string; items: SearchItem[] } | null {
  const [mod, setMod] = useState<Mod | null>(null), writes = on && asked.length > 2
  useEffect(() => { if (!writes) return; let live = true; void load().then((m) => { if (live) setMod(() => m) }).catch(() => { kept = null /* the rest is found the same */ }); return () => { live = false } }, [writes])
  const all = useMemo(() => (mod && writes ? mod.entries(issues ?? [], projects ?? []) : null), [mod, writes, issues, projects])
  return useMemo(() => { if (!mod || !all) return null; const a = mod.workAsked(asked, lang, all.people); return a && mod.workAnswer(a, all.list, lang, all.today, all.name) }, [mod, all, asked, lang])
}
