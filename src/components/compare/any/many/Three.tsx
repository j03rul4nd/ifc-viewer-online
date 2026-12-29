// The 3D of several versions: one beside the other with one camera, or all in one
// scene. It is drawn as each one comes, and the list does not wait for it.

import { useEffect, useMemo, useRef, useState } from 'react'
import { shapesOf } from '../../../../lib/compare/any/read'
import { CLAY, COUNT_HEX, ManyStage, shapesOfRow } from '../../../../lib/compare/any/many-stage'
import type { Column, PartMany, Row } from '../../../../lib/compare/any/many-run'
import { useM } from './strings'

export interface Picked { col: number; stream: string; guid: string | null }
const quiet = 'inline-flex items-center justify-center min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] bg-[var(--soft)] text-[13px] hover:bg-[var(--soft-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export default function Three({ way, cols, parts, rows, names, chosen, heavy, onPick, num }: {
  way: 'grid' | 'one'; cols: readonly Column[]; parts: readonly PartMany[]; rows: readonly Row[]; names: readonly string[]; chosen: readonly Row[] | null
  /** They are big: they wait for a button. */ heavy: boolean; onPick: (p: Picked) => void; num: (n: number) => string
}) {
  const { t } = useM(), n = cols.length, boxes = useRef<Array<HTMLDivElement | null>>([]), stage = useRef<ManyStage | null>(null), [asked, setAsked] = useState(false), go = !heavy || asked
  const [here, setHere] = useState(0), [bad, setBad] = useState<ReadonlySet<number>>(new Set()), [pct, setPct] = useState(0), pick = useRef(onPick); pick.current = onPick
  // Whoever pressed it in the 3D is already there.
  const pressed = useRef(false)
  const files = useMemo(() => cols.flatMap((c, i) => parts.flatMap((p) => { const v = c.of[p.stream], at = p.cols.indexOf(i); return v && at >= 0 ? [{ i, p, v, s: p.models[at] }] : [] })), [cols, parts])
  const key = files.map((f) => `${f.i}|${f.v.key}`).join()
  useEffect(() => {
    if (!go || !files.length) return
    let on = true
    const s = new ManyStage(way); stage.current = s; setHere(0); setBad(new Set())
    s.onPick = (col, stream, guid) => { if (on) { pressed.current = true; pick.current({ col, stream, guid }) } }
    void (async () => {
      await s.mount(boxes.current.slice(0, way === 'grid' ? n : 1).filter((x): x is HTMLDivElement => !!x))
      // The last one first: it is the one that people know.
      for (const f of [...files].sort((a, b) => b.i - a.i)) {
        if (!on) return
        const at = new Map(f.s.elements.flatMap((e) => (e.globalId ? [[e.globalId, e.expressId] as const] : [])))
        const ok = await s.load(f.i, f.p.stream, f.v.fileName, () => shapesOf(f.v, (x) => { if (on) setPct(x) }), at).catch(() => false)
        if (!on) return
        if (ok) setHere((x) => x + 1); else setBad((b) => new Set(b).add(f.i))
      }
    })()
    return () => { on = false; s.dispose(); stage.current = null }
  }, [way, go, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (here) void stage.current?.paint(rows, chosen) }, [here, rows, chosen])
  useEffect(() => { if (here && chosen && !pressed.current) void stage.current?.go(chosen); pressed.current = false }, [here, chosen])

  const counts = useMemo(() => { const c = new Array<number>(n).fill(0); let data = 0; for (const r of rows) { const l = shapesOfRow(r), of = r.part.cols.length; if (l.length === 1 && l[0].cols.length === of) { data++; continue } for (const s of l) if (s.cols.length < of) c[s.cols.length]++ } return { c, data } }, [rows, n])
  if (!go) return <div className="grid h-full place-content-center justify-items-center gap-3 p-6 text-center"><p className="max-w-[420px] text-[13px] text-[var(--text-dim)]">{t('They are big: drawing them takes a while and a good part of the memory. The table does not need it.')}</p><button type="button" className={quiet} onClick={() => setAsked(true)}>{t('Draw them')}</button></div>
  const label = (i: number, i18n: string): React.ReactNode => <span className="absolute left-2 top-2 z-[1] max-w-[calc(100%-16px)] truncate rounded-[6px] bg-[var(--surface)] px-2 py-1 text-[12px] font-medium shadow-[var(--float-near,0_1px_3px_rgb(0_0_0/.2))]">{names[i]}{i18n && <span className="font-normal text-[var(--text-dim)]"> · {i18n}</span>}</span>
  const wait = files.length > here + bad.size
  return (
    <div className="relative h-full" data-testid={`many-${way}`} data-here={here}>
      <div className={`grid h-full gap-[2px] bg-[var(--hair)] ${way === 'one' ? '' : n === 2 ? 'grid-cols-1 sm:grid-cols-2 max-sm:grid-rows-2' : 'grid-cols-2 grid-rows-2'}`}>
        {(way === 'grid' ? cols : cols.slice(0, 1)).map((c, i) => (
          <div key={`${way}${c.key}`} className="relative min-w-0 min-h-0 bg-[var(--bg)]">
            <div className="absolute inset-0 overflow-hidden"><div ref={(el) => { boxes.current[i] = el }} className="h-full w-full" /></div>
            {way === 'grid' && label(i, bad.has(i) ? t('it could not be drawn') : !files.some((f) => f.i === i) ? t('nothing to draw') : '')}
          </div>
        ))}
        {way === 'grid' && n === 3 && <div className="bg-[var(--bg)]" />}
      </div>
      {way === 'one' && here > 0 && (
        <div data-testid="many-legend" className="absolute left-3 bottom-3 max-w-[calc(100%-24px)] rounded-[8px] bg-[var(--surface)] px-3 py-2 text-[12px] shadow-[var(--float-near,0_1px_4px_rgb(0_0_0/.25))]">
          <p className="font-medium">{t('In how many versions each piece is as it is drawn')}</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <li className="flex items-center gap-1.5"><i aria-hidden className="h-[10px] w-[10px] rounded-full" style={{ background: CLAY }} />{t('in all')}</li>
            {Array.from({ length: n - 1 }, (_, k) => n - 1 - k).filter((k) => counts.c[k]).map((k) => <li key={k} className="flex items-center gap-1.5 tabular-nums"><i aria-hidden className="h-[10px] w-[10px] rounded-full" style={{ background: COUNT_HEX[Math.min(2, k - 1)] }} />{k === 1 ? t('only in one: {{n}}', { n: num(counts.c[k]) }) : t('in {{k}}: {{n}}', { k, n: num(counts.c[k]) })}</li>)}
          </ul>
          {counts.data > 0 && <p className="mt-1 text-[var(--text-dim)]">{t('{{n}} more only change their data, and look the same.', { n: num(counts.data) })}</p>}
        </div>
      )}
      {wait && <p role="status" className="pointer-events-none absolute inset-x-0 top-1/2 text-center text-[13px] text-[var(--text-dim)]"><span className="rounded-[6px] bg-[var(--surface)] px-2 py-1">{t('Drawing {{n}} of {{m}}…', { n: here + bad.size + 1, m: files.length })}{pct > 0 && pct < 100 ? ` ${pct} %` : ''}</span></p>}
    </div>
  )
}
