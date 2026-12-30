// What is known of several versions at each moment: model by model, as it comes.

import { useEffect, useMemo, useState } from 'react'
import { comparePart, type Column, type PartMany, type PartOf } from '../../../../lib/compare/any/many-run'

export interface GotMany { parts: PartMany[]; /** The ones that are still being read or compared. */ waiting: PartOf[]; pct: number; ready: boolean }
export function useMany(cols: readonly Column[], parts: readonly PartOf[]): GotMany {
  const key = JSON.stringify([cols.map((c) => parts.map((p) => c.of[p.stream]?.key ?? '-')), parts.map((p) => p.stream)])
  const [got, setGot] = useState<{ key: string; by: ReadonlyMap<string, PartMany> }>({ key: '', by: new Map() }), [pcts, setPcts] = useState<Readonly<Record<string, number>>>({})
  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      setGot({ key, by: new Map() })
      for (const p of parts) {
        const r = await comparePart(cols, p, { signal: stop.signal, onPct: (k, n) => { if (!stop.signal.aborted) setPcts((x) => (x[k] === n ? x : { ...x, [k]: n })) } })
        if (stop.signal.aborted) return
        if (r) setGot((g) => ({ key, by: new Map(g.by).set(p.stream, r) }))
      }
    })()
    return () => stop.abort()
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const by = got.key === key ? got.by : new Map<string, PartMany>(), waiting = parts.filter((p) => !by.has(p.stream))
    const files = [...new Set(waiting.flatMap((p) => cols.flatMap((c) => c.of[p.stream]?.key ?? [])))]
    return { parts: parts.flatMap((p) => { const x = by.get(p.stream); return x ? [{ ...x, name: p.name }] : [] }), waiting: [...waiting], pct: files.length ? Math.round(files.reduce((s, k) => s + (pcts[k] ?? 0), 0) / files.length) : 100, ready: !waiting.length }
  }, [got, key, parts, cols, pcts])
}
