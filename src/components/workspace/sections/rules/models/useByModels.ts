// The rules of a set on several models of a project: which rules, which models,
// what is already known of them, and asking what is not.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { EirRule } from '../../../../../lib/eir/eir-types'
import { parseIds } from '../../../../../lib/ids/ids-parser'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { useOwnProjects } from '../../../../../lib/workspace/projects/store'
import { wholeOf, type Answer, type Whole } from '../../../../../lib/workspace/rules/many'
import { askModels, type Asked } from '../../../../../lib/workspace/rules/many-run'
import { inForce } from '../../../../../lib/workspace/rules/store'
import { useProjectModels, type ProjectModel } from '../../../groups/useProjectModels'
import { replaceWorkspace } from '../../MyChecklist'
import { latest, type RuleSet } from '../rules-lib'
import { specOf, wholeRule } from '../whole-rule'

/** `file`: the ones that the project is checked with, of an IDS that is in no set. Nobody can say of those that they are of the set. */
export interface Rules { id: string; name: string; version: number | null; draft: boolean; rules: EirRule[]; file: boolean }
export interface Line { rule: EirRule; whole: Whole | null; answers: ReadonlyMap<string, Answer | null> }
const FILE = 'file'

export function rulesFor(p: Project | undefined, library: readonly RuleSet[]): Rules[] {
  const c = p?.check.kind === 'ids' ? p.check : null, own = c?.set ? library.find((s) => s.id === c.set!.id) : undefined
  const of = (s: RuleSet): Rules => {
    // The ones the project is checked with are the ones of its own version, not the ones that came after.
    const v = (s === own && s.versions.find((x) => x.version === c!.set!.version)) || inForce(s) || latest(s)
    return { id: s.id, name: s.name, version: v.version, draft: v.status !== 'approved', rules: v.rules.filter((r) => r.severity !== 'ignored' && specOf(r)), file: false }
  }
  const l = library.filter((s) => s === own || !s.withdrawn).map(of).filter((x) => x.rules.length)
  if (c && !own) { try { l.unshift({ id: FILE, name: c.name, version: null, draft: false, file: true, rules: parseIds(c.xml).specifications.map((s, i) => wholeRule(`f${i}`, s)) }) } catch { /* it was read when it was chosen; if it cannot be now, the sets are still here */ } }
  return own ? [...l.filter((x) => x.id === own.id), ...l.filter((x) => x.id !== own.id)] : l
}

export function useByModels(library: readonly RuleSet[]) {
  const all = useOwnProjects().filter((p) => !p.archived && p.deliveries.length), first = useRef(new URLSearchParams(location.search)).current
  const [pid, setPid] = useState(first.get('project') ?? ''), project = all.find((p) => p.id === pid) ?? [...all].sort((a, b) => (b.deliveries[b.deliveries.length - 1]?.at ?? '').localeCompare(a.deliveries[a.deliveries.length - 1]?.at ?? ''))[0]
  const models = useProjectModels(project), sets = useMemo(() => rulesFor(project, library), [project, library]), [sid, setSid] = useState(first.get('set') ?? ''), set = sets.find((s) => s.id === sid) ?? sets[0]
  const [said, setSaid] = useState<ReadonlySet<string> | null>(() => (first.has('of') ? new Set(first.get('of')!.split(',')) : null))
  const about = useMemo(() => { const l = said ? models.filter((m) => said.has(m.stream)) : []; return l.length ? l : models }, [models, said])
  const asked = useMemo<Asked[]>(() => (set?.rules ?? []).map((r) => ({ id: r.id, spec: specOf(r)! })), [set])

  // By delivery: what it answered. Whatever is not of these rules is not looked at.
  const [got, setGot] = useState<ReadonlyMap<string, ReadonlyMap<string, Answer>>>(new Map()), [ready, setReady] = useState(false), [busy, setBusy] = useState<{ d: string; pct: number } | null>(null), job = useRef<AbortController | null>(null)
  const all1 = models.map((m) => m.d.id).join()
  const run = useCallback(async (list: readonly ProjectModel[], known: boolean): Promise<void> => {
    job.current?.abort(); const c = new AbortController(); job.current = c
    if (!known) setBusy({ d: '', pct: 0 })
    await askModels(list.map((m) => m.d), asked, { signal: c.signal, known, tell: (d, a) => setGot((g) => new Map(g).set(d.id, a)), pct: (d, pct) => setBusy({ d: d.id, pct: Math.round(pct) }) }).catch(() => undefined)
    if (job.current === c) { job.current = null; setBusy(null); setReady(true) }
  }, [asked])
  // The ones that are known are known for all the models: choosing others does not begin again.
  useEffect(() => { setGot(new Map()); setReady(false); if (asked.length && models.length) void run(models, true); else setReady(true); return () => { job.current?.abort(); job.current = null; setBusy(null) } }, [run, all1]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!project || !/\/rules\/models$/.test(location.pathname)) return
    const q = new URLSearchParams({ project: project.id, ...(set ? { set: set.id } : {}), ...(about.length < models.length ? { of: about.map((m) => m.stream).join() } : {}) })
    replaceWorkspace(`rules/models?${q}`)
  }, [project?.id, set?.id, about, models.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const lines = useMemo<Line[]>(() => (set?.rules ?? []).map((rule) => { const answers = new Map(about.map((m) => [m.stream, got.get(m.d.id)?.get(rule.id) ?? null] as const)); return { rule, answers, whole: wholeOf(rule, answers) } }), [set, about, got])
  // One whose file was not here is asked again by who presses: it may be by now.
  const left = about.filter((m) => { const a = got.get(m.d.id); return !a || a.size < asked.length || [...a.values()].some((x) => x.is === 'cannot' && !['rule', 'part', 'version'].includes(x.why)) }), waiting = about.filter((m) => !got.has(m.d.id))
  return {
    projects: all, project, setProject: (id: string) => { setPid(id); setSaid(null); setSid('') }, sets, set, setSet: setSid, models, about, setAbout: setSaid, lines, ready, busy, left, waiting,
    ask: () => void run(left.length ? left : about, false), stop: () => { job.current?.abort(); job.current = null; setBusy(null) },
  }
}
