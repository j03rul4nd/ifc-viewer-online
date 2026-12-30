// ─── The library of the company, with several people on it ───────────────────
// Every change is sent at once, one request at a time for each set: two quick
// changes of the same person are never taken for two people. When somebody saved
// before, both are joined; only a rule that both changed is asked about.
// What the server refuses is not left as if it had been done: the set goes back
// to the one of the company, and what had been written goes to a copy of its own.

import { useCallback, useEffect, useRef, useState } from 'react'
import { getPaidToken, paidApi, type PaidError } from '../../../../lib/cloud/paid-client'
import { onHeard } from '../../../../lib/workspace/live/socket'
import { copySet, joinSets, wroteIn, type Clash } from '../../../../lib/workspace/rules/team'
import { loadLibrary, saveSet, type Synced } from './library-sync'
import { latest, type RuleSet } from './rules-lib'
import { companyOf, keepUnsent, readUnsent } from './unsent'

export interface Doubt { mine: RuleSet; theirs: RuleSet; base?: RuleSet; clashes: Clash[]; notDone: boolean }
export type Told = { kind: 'saved' } | { kind: 'joined'; name: string } | { kind: 'error'; code: string } | /** The company said no, and it is as it was. `copy`: what had been written is there. */ { kind: 'refused'; code: string; name: string; copy: string | null }
/** Not a matter of asking again. */
const NO: ReadonlySet<string> = new Set(['forbidden', 'upgrade_required', 'plan_required', 'invalid_payload', 'quota_exceeded', 'not_allowed_for_role'])

interface Kept { /** As the server has it. */ base: RuleSet; at: Synced }

export function useTeamLibrary({ live, may = true, copyName = (n) => n, onOff, tell, onLoadError }: {
  live: boolean; /** This person may write the rules of the company, as far as is known here. */ may?: boolean; copyName?: (name: string) => string; /** The server keeps no rules: here is what was written meanwhile. */ onOff: (early: RuleSet[]) => void; tell: (t: Told) => void; onLoadError: (e: PaidError) => void
}): { sets: RuleSet[]; change: (f: (l: RuleSet[]) => RuleSet[]) => void; doubt: Doubt | null; /** As the company has it. Null: it does not have it. */ there: (id: string) => RuleSet | null; /** The company's rules could not be read: what there is, nobody knows. */ failed: boolean; again: () => void; settle: (pick: ReadonlyMap<string, 'mine' | 'theirs'> | null) => void } {
  const [sets, setSets] = useState<RuleSet[]>([]), now = useRef(sets), kept = useRef(new Map<string, Kept>()), busy = useRef(new Set<string>()), ready = useRef(false), [failed, setFailed] = useState(false), company = useRef('')
  const [doubts, setDoubts] = useState<Doubt[]>([]), asking = useRef(new Set<string>()), can = useRef(may), refused = useRef(new Set<string>()), [, turned] = useState(0)
  can.current = may
  const said = useRef({ onOff, tell, onLoadError, copyName }); said.current = { onOff, tell, onLoadError, copyName }
  const show = useCallback((l: RuleSet[]): void => { now.current = l; setSets(l) }, [])
  /** What the server does not have yet stays in this browser until it has it. */
  const note = useCallback((): void => {
    keepUnsent(company.current, now.current.flatMap((s) => { const k = kept.current.get(s.id); return k?.base === s ? [] : [{ set: s, ...(k ? { base: k.base, at: k.at } : {}) }] }))
  }, [])
  /** It is as the company has it, and nobody's words are lost for it. */
  const back = useCallback((s: RuleSet, k: Kept, code: string): void => {
    const copy = wroteIn(k.base, s) ? { ...copySet(s, latest(s), said.current.copyName(s.name), latest(s).author, latest(s).date, latest(s).note), ...(s.talk?.length ? { talk: s.talk } : {}) } : null
    if (copy) refused.current.add(copy.id)
    show(now.current.flatMap((x) => (x.id === s.id ? [k.base, ...(copy ? [copy] : [])] : [x])))
    said.current.tell({ kind: 'refused', code, name: k.base.name, copy: copy?.name ?? null })
  }, [show])
  const swap = useCallback((s: RuleSet): void => show(now.current.map((x) => (x.id === s.id ? s : x))), [show])

  const send = useCallback(async (id: string): Promise<void> => {
    if (busy.current.has(id) || asking.current.has(id)) return
    busy.current.add(id)
    try {
      // While one goes, others may come: the last one is what counts.
      for (;;) {
        const s = now.current.find((x) => x.id === id), k = kept.current.get(id)
        if (!s || s === k?.base) return
        // A new one of whoever may not write them is theirs, on this computer: the company is not asked for a no.
        if (!k && (!can.current || refused.current.has(id))) return
        const res = await saveSet(s, k?.at)
        if (res.ok) { kept.current.set(id, { base: s, at: res.synced }); if (now.current.find((x) => x.id === id) === s) said.current.tell({ kind: 'saved' }); continue }
        if (!('conflict' in res) && NO.has(res.error.code)) { if (k) back(now.current.find((x) => x.id === id) ?? s, k, res.error.code); else { refused.current.add(id); said.current.tell({ kind: 'refused', code: res.error.code, name: s.name, copy: s.name }) } return }
        if (!('conflict' in res)) { said.current.tell({ kind: 'error', code: res.error.code }); return }
        const mine = now.current.find((x) => x.id === id)
        if (!mine) return
        const j = joinSets(k?.base, mine, res.conflict)
        kept.current.set(id, { base: res.conflict, at: res.synced })
        if (j.clashes.length || j.notDone) { asking.current.add(id); setDoubts((l) => [...l, { mine, theirs: res.conflict, ...(k ? { base: k.base } : {}), clashes: j.clashes, notDone: !!j.notDone }]); return }
        swap(j.set); said.current.tell({ kind: 'joined', name: j.set.name })
      }
    } finally { busy.current.delete(id); note(); turned((n) => n + 1) }
  }, [swap, note, back])

  /** Deleted in the server too. If it could not be, it comes back: it would have come back anyway, later and without a word. */
  const drop = useCallback(async (s: RuleSet): Promise<void> => {
    const k = kept.current.get(s.id)
    if (!k) return
    const res = await paidApi.deleteRuleset(k.at.serverId)
    if (res.ok || res.error.code === 'not_found') { kept.current.delete(s.id); return }
    if (!now.current.some((x) => x.id === s.id)) show([...now.current, s])
    said.current.tell({ kind: 'error', code: res.error.code })
  }, [show])

  /** `null`: what the others have stays, and mine is dropped. */
  const settle = useCallback((pick: ReadonlyMap<string, 'mine' | 'theirs'> | null): void => {
    const d = doubts[0]
    if (!d) return
    const id = d.mine.id, mine = now.current.find((x) => x.id === id) ?? d.mine
    asking.current.delete(id); setDoubts((l) => l.slice(1))
    swap(pick ? joinSets(d.base, mine, d.theirs, pick).set : d.theirs)
    void send(id)
  }, [doubts, send, swap])

  const change = useCallback((f: (l: RuleSet[]) => RuleSet[]): void => {
    const before = now.current, next = f(before)
    show(next); note()
    if (!ready.current) return
    for (const s of next) if (!before.includes(s)) void send(s.id)
    for (const s of before) if (!next.some((x) => x.id === s.id)) void drop(s)
  }, [send, show, drop, note])

  const load = useCallback(async (first: boolean): Promise<void> => {
    const res = await loadLibrary()
    if (!res.ok) {
      if (!first && ready.current) return
      if (res.error.code === 'service_disabled' || res.error.code === 'cloud_disabled') { setFailed(false); keepUnsent(company.current, []); said.current.onOff(now.current) } else { setFailed(true); if (first) said.current.onLoadError(res.error) }
      return
    }
    // What this person is changing is not replaced under their hands: it is joined when it is saved.
    const mine = now.current, fresh = res.sets.map((s): RuleSet => {
      const here = mine.find((x) => x.id === s.id), k = kept.current.get(s.id)
      if (here && (busy.current.has(s.id) || asking.current.has(s.id) || (k && here !== k.base))) return here
      if (here && k?.at.updatedAt === res.sync[s.id].updatedAt) return here
      kept.current.set(s.id, { base: s, at: res.sync[s.id] })
      return s
    })
    // Not in the server: just written here, or deleted by somebody while this person was changing it. Neither is lost.
    const early = mine.filter((x) => !fresh.some((s) => s.id === x.id) && kept.current.get(x.id)?.base !== x)
    for (const x of early) kept.current.delete(x.id)
    ready.current = true; setFailed(false)
    show([...fresh, ...early])
    // And what was changed in one the server has, before the page was closed.
    for (const s of [...early, ...fresh]) if (kept.current.get(s.id)?.base !== s) void send(s.id)
  }, [send, show])

  // They may now, and did not a moment ago: what was only here goes.
  useEffect(() => { if (live && may && ready.current) { refused.current.clear(); void load(false) } }, [live, may, load])

  useEffect(() => {
    if (!live) return
    let on = true
    void getPaidToken().catch(() => null).then((t) => {
      if (!on) return
      company.current = companyOf(t)
      const left = readUnsent(company.current).filter((x) => !now.current.some((y) => y.id === x.set.id))
      for (const x of left) if (x.base && x.at) kept.current.set(x.set.id, { base: x.base, at: x.at })
      if (left.length) show([...now.current, ...left.map((x) => x.set)])
      void load(true)
    })
    // Back on this page: what the others did meanwhile.
    const seen = (): void => { if (document.visibilityState === 'visible') void load(false) }
    document.addEventListener('visibilitychange', seen); addEventListener('online', seen)
    // Somebody of the company saved one: it is read now, with the page open. And what was missed while nothing was heard.
    let soon: ReturnType<typeof setTimeout> | undefined
    const off = onHeard((m) => { if ((m.t === 'rev' && m.project === 'rules') || (m.t === 'open' && m.open && ready.current)) { clearTimeout(soon); soon = setTimeout(() => { if (on) void load(false) }, 150) } })
    return () => { on = false; off(); clearTimeout(soon); document.removeEventListener('visibilitychange', seen); removeEventListener('online', seen) }
  }, [live, load, show])

  return { sets, change, doubt: doubts[0] ?? null, there: useCallback((id) => kept.current.get(id)?.base ?? null, []), failed, again: useCallback(() => void load(true), [load]), settle }
}
