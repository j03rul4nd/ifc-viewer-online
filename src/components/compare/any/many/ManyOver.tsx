// Two to four versions at once, over the page: one sentence, what is not the
// same with its versions beside, and the 3D. docs/SEVERAL_AT_ONCE.md, A.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ChevronDown, Download } from 'lucide-react'
import { takeKeys } from '../../../../lib/compare/any/gate'
import { MOST_AT_ONCE, type Against } from '../../../../lib/compare/any/many'
import { rowsOf, wholeOf, type Row } from '../../../../lib/compare/any/many-run'
import { askWhat, closeCompare, showCompared, type Shown } from '../../../../lib/compare/any/open'
import { isHeavy, stopReading } from '../../../../lib/compare/any/read'
import { ofFile, type Version } from '../../../../lib/compare/any/version'
import { colourTokens } from '../../../../lib/compare/revision-view'
import { replaceWorkspace } from '../../../workspace/sections/MyChecklist'
import { compareFromPath, severalPath } from '../../../workspace/sections/round/history/place'
import About from '../../../workspace/groups/About'
import { Tick } from '../../../workspace/kit/Bits'
import Track, { part } from '../../../workspace/kit/Track'
import { Pop } from '../../../workspace/Pop'
import { useRevisionText } from '../../useRevisionText'
import { themeOf, useBeside } from '../look'
import { wayText } from '../said'
import { useA } from '../strings'
import Facts, { deliveriesOf } from './Facts'
import Heads from './Heads'
import { HoldsDialog, useHolds } from './Holds'
import Rows, { cellText, useWays, type Alike } from './Rows'
import Said, { NotCompared } from './Said'
import { useM } from './strings'
import Three, { type Picked } from './Three'
import { useMany } from './useMany'
import { useSet } from './useSet'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export const bar = `inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] bg-[var(--soft)] text-[13px] whitespace-nowrap hover:bg-[var(--soft-2)] disabled:opacity-50 ${ring}`
type Way = 'table' | 'grid' | 'one'

export default function ManyOver({ shown, under = false }: { shown: Shown; under?: boolean }) {
  const m = useM(), { t } = m, a = useA(), dir = useCallback((d: string) => wayText(a, d), [a]), text = useRevisionText(dir), [extra, setExtra] = useState<Version[]>([]), theme = useMemo(themeOf, [])
  const set = useSet(m, shown, extra), { cols, project: p } = set, got = useMany(cols, set.parts), n = cols.length, names = useMemo(() => cols.map((c) => c.label), [cols])
  const [way, setWay] = useState<Way>('table'), [against, setAgainst] = useState<Against>('first'), [chosen, setChosen] = useState<Alike | null>(null), [open, setOpen] = useState<ReadonlySet<string>>(new Set()), [frame, setFrame] = useState(false), [note, setNote] = useState('')
  const beside = useBeside(), wide = way === 'table' && beside, layer = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null)
  const against1: Against = typeof against === 'number' && against >= n ? 'first' : against

  // ── The page below ─────────────────────────────────────────────────────────
  const back = useCallback(() => { stopReading(); closeCompare() }, [])
  useEffect(() => {
    const root = document.getElementById('root'), had = root?.inert ?? false
    shown.viewer?.setPaused(true); if (root) root.inert = true
    title.current?.focus({ preventScroll: true })
    return () => { if (root) root.inert = had; shown.viewer?.setPaused(false) }
  }, [shown.viewer])
  useEffect(() => { const at = location.pathname, gone = (): void => { if (location.pathname !== at) back() }; addEventListener('popstate', gone); return () => removeEventListener('popstate', gone) }, [back])
  // Its address brings back the same versions, for who it is sent to.
  const said = JSON.stringify(set.said)
  useEffect(() => { if (p && compareFromPath(location.pathname) && n) replaceWorkspace(severalPath(p.id, JSON.parse(said))) }, [p, said, n])
  useEffect(() => { setChosen(null); setNote('') }, [cols])

  // ── What is not the same ───────────────────────────────────────────────────
  const rows = useMemo(() => rowsOf(got.parts, n), [got.parts, n]), pieces = useMemo(() => rows.filter((r) => r.piece), [rows]), others = useMemo(() => rows.filter((r) => !r.piece), [rows])
  const say = useCallback((r: Row, c: number) => cellText(m, a, text, r, c, against1).text, [m, a, text, against1])
  const ways = useWays(pieces, against1, say, n), rest = useWays(others, against1, say, n), several = set.parts.length > 1
  // Few: they are all seen at once.
  useEffect(() => { if (got.ready && ways.length) setOpen(pieces.length <= 12 ? new Set(ways.map((w) => w.key)) : new Set()) }, [got.ready, cols]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (k: string): void => setOpen((s) => { const l = new Set(s); if (l.has(k)) l.delete(k); else l.add(k); return l })
  const seen = useMemo(() => chosen?.list ?? null, [chosen])
  const pick = useCallback((x: Picked): void => {
    const q = got.parts.find((y) => y.stream === x.stream), v = q?.cols.indexOf(x.col) ?? -1, r = q?.many && v >= 0 && x.guid ? q.many.row(v, x.guid) : null
    if (!q || !r) { setChosen(null); setNote(t('It is not known which piece this is.')); return }
    const row: Row = { ...r, part: q, whole: wholeOf(q, r, n) }, w = [...ways, ...rest].find((y) => y.rows.some((z) => z.key === r.key && z.part.stream === q.stream)), al = w?.alike.find((y) => y.list.some((z) => z.key === r.key && z.part.stream === q.stream)), name = r.el.n || text.className(r.el.c)
    const id = al ? (al.list.length > 1 ? `${al.id}/${r.key}` : al.id) : `?${q.stream}|${r.key}`
    setChosen({ id, list: [al?.list.find((z) => z.key === r.key) ?? row] })
    if (w) { setNote(''); if (!r.piece) setFrame(true); setOpen((s) => new Set(s).add(w.key)); requestAnimationFrame(() => layer.current?.querySelector(`[data-row="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' })) }
    else setNote([...q.many!.left.shapeless, ...q.many!.left.unknown].some((z) => z.key === r.key) ? t('{{name}}: it could not be measured, so nobody knows if it is the same.', { name }) : t('{{name}} is the same in all of them.', { name }))
  }, [got.parts, ways, rest, n, t, text])

  // ── The keyboard ───────────────────────────────────────────────────────────
  const [hold, setHold] = useState<string | null>(null), [undo, setUndo] = useState<(() => void) | null>(null), keys = useRef<(e: KeyboardEvent) => boolean | void>(() => {})
  keys.current = (e) => {
    if (layer.current?.querySelector('[role="dialog"]')) return true
    const at = e.target as HTMLElement | null
    if (e.key === 'Escape') { e.preventDefault(); if (chosen) { setChosen(null); setNote('') } else back(); return }
    if (e.key === 'Tab') { trap(e, layer.current, title.current); return }
    if (at?.closest('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const l = [...(layer.current?.querySelectorAll<HTMLElement>('[data-line]') ?? [])], i = l.indexOf(document.activeElement as HTMLElement), next = l[Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]
      if (next) { e.preventDefault(); next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' }) }
    }
  }
  useEffect(() => takeKeys((e) => keys.current(e)), [])
  useEffect(() => { if (layer.current) layer.current.inert = under }, [under])

  const holds = useHolds(p, set.parts.length === 1 ? set.parts[0].stream : null), asked = hold ? p?.deliveries.find((d) => d.id === hold) : undefined
  const heavy = isHeavy(Math.max(0, ...cols.map((c) => Object.values(c.of).reduce((s, v) => s + (v?.size ?? 0), 0))))
  const add = (files: File[]): void => { const l = files.filter((f) => /\.ifc$/i.test(f.name)).map(ofFile); if (l.length) setExtra((x) => [...x, ...l]) }
  const [saving, setSaving] = useState(false), [badSave, setBadSave] = useState(false)
  const save = async (): Promise<void> => {
    setSaving(true); setBadSave(false)
    try { await (await import('./sheet')).saveSheet({ m, a, text, cols, names, parts: got.parts, rows: pieces, others, against: against1, project: p }) } catch { setBadSave(true) } finally { setSaving(false) }
  }
  const list: Version[] = cols.flatMap((c) => Object.values(c.of).flatMap((v) => v ?? []))
  const props = { names, against: against1, text, wide, chosen: chosen?.id ?? null, onChoose: (x: Alike | null) => { setChosen(x); setNote('') }, several, open, onOpen: toggle }
  const table = (
    <>
      <Said m={m} a={a} text={text} title={title} cols={cols} parts={got.parts} set={set} got={got} ways={ways} names={names} />
      {n > 1 && got.parts.some((x) => x.many) && <>
        {rows.length > 0 && <div className="px-4 pt-4 pb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]"><label className="flex flex-wrap items-center gap-2"><span className="text-[var(--text-dim)]">{t('Each one compared with')}</span>
          <select data-testid="many-against" className="h-[44px] sm:h-[34px] rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2 text-[13px]" value={String(against1)} onChange={(e) => { const v = e.target.value; setAgainst(v === 'first' || v === 'before' ? v : Number(v)) }}>
            <option value="first">{t('the first, {{v}}', { v: names[0] })}</option><option value="before">{t('the one before')}</option>{names.slice(1).map((x, i) => <option key={i} value={i + 1}>{x}</option>)}
          </select></label></div>}
        <Heads cols={cols} project={p} set={set} wide={wide} onHold={setHold} holds={holds} />
        <Rows {...props} rows={pieces} ways={ways} />
        {others.length > 0 && <div className="border-t border-[var(--hair)]">
          <button type="button" data-line aria-expanded={frame} onClick={() => setFrame((x) => !x)} className={`w-full min-h-[44px] px-4 flex items-center gap-2 text-left text-[13px] text-[var(--text-dim)] hover:bg-[var(--point)] ${ring}`}><ChevronDown aria-hidden size={14} className={`shrink-0 motion-safe:transition-transform ${frame ? '' : '-rotate-90'}`} />{t('Storeys, rooms and the rest that is not built: {{n}}', { n: text.num(others.length) })}</button>
          {frame && <Rows {...props} rows={others} ways={rest} />}
        </div>}
        <NotCompared m={m} a={a} text={text} parts={got.parts} several={several} names={names} />
        <Facts cols={cols} parts={got.parts} project={p} text={text} wide={wide} />
        <div className="h-10" />
      </>}
    </>
  )
  return createPortal(
    <div data-theme={theme.data} className={theme.cls}>
      <div ref={layer} data-kit="" data-over data-testid="many-over" role="dialog" aria-modal="true" aria-labelledby="many-title" style={colourTokens() as React.CSSProperties} className="fixed inset-0 z-[120] flex flex-col bg-[var(--bg)] text-[var(--text)] text-[13px]"
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); add([...e.dataTransfer.files]) }}>
        <header className="shrink-0 flex flex-wrap items-center gap-2 px-2 sm:px-3 py-2 border-b border-[var(--hair)] bg-[var(--surface)]">
          <button type="button" data-testid="many-back" onClick={back} title="Esc" className={`${bar} !bg-transparent hover:!bg-[var(--soft)]`}><ArrowLeft aria-hidden size={16} />{t('Back')}</button>
          {p && set.models.length > 1 && <About projectId={p.id} models={set.models} value={set.about} onChange={(s) => { if (s.size) set.setAbout(s) }} why={(s) => { const c = p.deliveries.filter((d) => (d.stream ?? '') === s).length; return c ? t('Versions: {{n}}', { n: c }) : null }} />}
          <Pop label={t('Which versions')} width={340} button={({ open: is, toggle: flip, ref }) => <button ref={ref} type="button" data-testid="many-which" aria-haspopup="dialog" aria-expanded={is} disabled={set.options.length < 2} onClick={flip} className={`${bar} max-w-[min(100%,340px)]`}><span className="truncate">{names.join(', ') || t('Which versions')}</span><ChevronDown aria-hidden size={14} className="shrink-0" /></button>}>
            {() => <div className="px-4 py-2">
              <p className="pb-1 text-[12px] text-[var(--text-dim)]">{set.by === 'turns' ? t('They all came on the same day, so they go by turn: the first of each model, the second… Up to four at once.') : set.by === 'days' ? t('What each model was on that day. Up to four at once.') : t('Up to four at once.')}</p>
              <div className="max-h-[50vh] overflow-y-auto">{[...set.options].reverse().map((o) => { const on = set.on.includes(o.key); return <Tick key={o.key} checked={on} disabled={on ? set.on.length <= 2 : set.on.length >= MOST_AT_ONCE} why={o.note} onChange={(x) => set.setOn(set.options.flatMap((y) => ((y.key === o.key ? x : set.on.includes(y.key)) ? [y.key] : [])))}>{o.label}</Tick> })}</div>
              {!p && <button type="button" className={`${bar} my-2`} onClick={() => askWhat({ bases: shown.bases, viewer: shown.viewer, classic: shown.classic, projectId: shown.projectId, keep: list })}>{t('Another version')}</button>}
            </div>}
          </Pop>
          <Track role="group" aria-label={t('How to see them')} className="max-sm:order-last max-sm:w-full">
            {(['table', 'grid', 'one'] as const).map((w) => <button key={w} type="button" data-testid={`many-way-${w}`} data-on={way === w} aria-pressed={way === w} disabled={n < 2} onClick={() => setWay(w)} className={part(way === w)}>{w === 'table' ? t('Table') : w === 'grid' ? t('Side by side') : t('One scene')}</button>)}
          </Track>
          <span className="flex-1" />
          {!several && list.length > 1 && <button type="button" data-testid="many-pairs" onClick={() => showCompared({ ...shown, several: undefined, pairs: true, bases: [list[list.length - 1]] }, list, shown.from)} className={bar}>{t('Two by two')}</button>}
          <button type="button" data-testid="many-save" disabled={!got.ready || !got.parts.some((x) => x.many) || saving} aria-busy={saving} aria-label={t('Download the table')} title={t('Download the table')} onClick={() => void save()} className={`${bar} max-sm:!px-2.5`}><Download aria-hidden size={15} /><span className="max-sm:hidden">{t('Download the table')}</span></button>
        </header>
        {badSave && <p role="alert" className="px-4 py-2 text-[var(--danger)]">{t('The table could not be made. Try again.')}</p>}
        <div className={`flex-1 min-h-0 flex ${way === 'table' ? '' : beside ? 'flex-row' : 'flex-col-reverse'}`}>
          <section data-testid="many-list" className={`overflow-y-auto overscroll-contain bg-[var(--surface)] ${way === 'table' ? 'flex-1' : beside ? 'w-[min(400px,42vw)] shrink-0 border-r border-[var(--hair)]' : 'flex-1 min-h-0 border-t border-[var(--hair)]'}`}><div className={way === 'table' ? 'mx-auto max-w-[1320px]' : ''}>{table}</div></section>
          {way !== 'table' && <div className={`relative min-w-0 ${beside ? 'flex-1' : 'flex-none h-[46dvh]'}`}>
            {got.ready && n > 1 && got.parts.some((x) => x.many) ? <Three key={way} way={way} cols={cols} parts={got.parts} rows={rows} names={names} chosen={seen} heavy={heavy} onPick={pick} num={text.num} /> : <div className="h-full" aria-busy={!got.ready || undefined} />}
            {note && <p role="status" data-testid="many-note" className="absolute left-3 right-3 top-12 mx-auto w-fit max-w-[440px] rounded-[8px] bg-[var(--surface)] px-3 py-2 shadow-[var(--float)] [overflow-wrap:anywhere]">{note}</p>}
          </div>}
        </div>
        {undo && <p role="status" className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-[8px] bg-[var(--surface)] px-3 py-2 shadow-[var(--float)]">{t('It is written down.')}<button type="button" className={bar} onClick={() => { undo(); setUndo(null) }}>{t('Undo')}</button></p>}
        {asked && p && <HoldsDialog project={p} d={asked} among={cols.flatMap((c) => deliveriesOf(p, c).map((d) => d.label))} onClose={() => setHold(null)} onSaid={(f) => { setUndo(() => f); setTimeout(() => setUndo((x) => (x === f ? null : x)), 9000) }} />}
      </div>
    </div>, document.body)
}

function trap(e: KeyboardEvent, box: HTMLElement | null, title: HTMLElement | null): void {
  const f = [...(box?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select,summary,[tabindex="0"]') ?? [])].filter((x) => x.offsetParent !== null), at = document.activeElement
  if (!f.length || !box) return
  const inside = box.contains(at)
  if (e.shiftKey ? !inside || at === f[0] || at === title : !inside || at === f[f.length - 1]) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus() }
}
