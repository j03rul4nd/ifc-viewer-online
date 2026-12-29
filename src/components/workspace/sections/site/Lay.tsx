// A sheet on the left, the floor on the right, and the same points pressed on
// both. From the second one it is already seen laid; from the third it is said
// how far off each point is. Nothing is kept until somebody says so.

import { useEffect, useMemo, useRef, useState } from 'react'
import { betterPlace, layPairs, oddOfThree, paperScale, TOO_NEAR, tune, type Better, type Pair } from '../../../../lib/evidence/place'
import { straightOf, type StraightPicture } from '../../../../lib/evidence/straight'
import { tiltOf } from '../../../../lib/evidence/tilt'
import { drawnPage } from '../../../../lib/evidence/drawn-page'
import { paperOf, type NoPaper, type Paper } from '../../../../lib/evidence/paper'
import { laidWalls, pairsOf, placeScan } from '../../../../lib/evidence/scan'
import type { ScanFit } from '../../../../lib/evidence/scan-fit'
import type { Plan } from '../../../../lib/evidence/plan'
import type { Over, PlanPoint } from '../../../../lib/evidence/types'
import { wsLocale } from '../../i18n'
import { inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { readHeight } from './LevelsDialog'
import PlanView, { type Sheet } from './PlanView'
import { useS } from './strings'
import { metres } from './words'

export interface Mate { name: string; proof: string; page: number; pairs: Pair[] }
const NO_MATES: readonly Mate[] = []
/** The sheet is a plan of these many units of width, so that it can be looked at from very near. */
const WIDE = 100, SCALE = '-scale-'
const NOBODY: ReadonlySet<string> = new Set(), nothing = (): void => undefined

/** With fewer numbers than these there is nothing to compare: a scan, or a level with nearly nothing drawn. The same as place.ts. */
const FEW = 40

export type Laying = Pick<Over, 'proof' | 'name' | 'page' | 'pairs' | 'tilt'> & { id: string | null; /** The page of the same file that is laid already. */ also?: number; /** It seems a new version of this one, and its lines did not say it: it is asked. */ doc?: string }

const picker = 'h-[44px] sm:h-[34px] max-w-[240px] px-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)]'

/** More than this is not a hand that shakes: it is another column. In metres. */
/** What has just come up takes the keyboard. */
const focusIt = (e: HTMLElement | null): void => e?.focus()
const WRONG_M = 0.5

export function noPaperText(t: ReturnType<typeof useS>['t'], why: NoPaper): string {
  return why === 'dwg' ? t('A DWG cannot be read here. Save it as DXF or PDF and try again.') : why === 'password' ? t('This PDF has a password. Save it without one and try again.') : why === 'broken' ? t('This file cannot be opened: it may be cut.')
    : why === 'no-room' ? t('There is no room left in this browser for this file.') : why === 'gone' ? t('Its file is not in this browser.') : why === 'no-net' ? t('There is no network, and it is needed the first time that a plan is opened. The file is fine: try again when it is back.') : why === 'reload' ? t('A part of the app did not arrive while there was no network. The file is fine: load the page again and drop it. What you have done is kept.') : why === 'no-floor' ? t('There is no flat floor with walls over it in this scan, so no plan can be cut from it. The viewer opens it in 3D.') : why === 'big-scan' ? t('A scan of more than 300 MB is not kept here. Export only the part you need, or fewer points.') : t('This is not a plan: use a PDF, a picture, an SVG or a DXF.')
}

/** A floor to press on. */
export interface Base { key: string; name: string; plan: Plan }
const NO_SHEETS: readonly Sheet[] = []
const NO_BASES: readonly Base[] = []
/** Two points of the sheet and what there is between them, when there is nothing to press on: it is not turned, and the first point is the zero. */
export function byDistance(a: PlanPoint, b: PlanPoint, d: number): Pair[] | null {
  const l = Math.hypot(b.x - a.x, b.y - a.y); if (!(l > TOO_NEAR.from) || !(d > TOO_NEAR.to)) return null
  const k = d / l; return [{ from: a, to: { x: 0, y: 0 } }, { from: b, to: { x: (b.x - a.x) * k, y: (b.y - a.y) * k } }]
}

export default function Lay({ laying, others = [], plan: own, under = NO_SHEETS, bases = NO_BASES, mates = NO_MATES, scans = NO_MATES, floors, floor, onFloor, onNewFloor, onKeep, onLeave }: { /** It is of a level that is not on the list. */ onNewFloor?: () => void;  /** Levels with something drawn, for when this one has nothing: a column goes through all of them. */ bases?: readonly Base[]; /** What is drawn on this level, when it is all there is to press on. */ under?: readonly Sheet[]; /** Sheets of other levels: one of the same drawing goes in the same place. */ mates?: readonly Mate[]; /** Scans that are laid on this level already, the last one first: another one of the same place goes where its walls are. */ scans?: ReadonlyArray<Mate & { doc?: string }>; floors?: ReadonlyArray<{ key: string; name: string }>; floor?: string; onFloor?: (key: string) => void;  laying: Laying; /** What is laid on this floor already: it may be a version of one. */ others?: ReadonlyArray<{ doc: string; name: string; pairs: Pair[] }>; plan: Plan; onKeep: (l: { page: number; pairs: Pair[]; tilt?: true; doc?: string; fit?: number }) => Promise<boolean>; onLeave: () => void }) {
  const has = own.lines.length > 0, [onto, setOnto] = useState(() => (has ? '' : bases[0]?.key ?? SCALE)), base = bases.find((b) => b.key === onto), scale = onto === SCALE, plan = base?.plan ?? own, [ends, setEnds] = useState<PlanPoint[]>([]), [long, setLong] = useState('')
  const { t, many } = useS(), [page, setPage] = useState(laying.page), [paper, setPaper] = useState<Paper | NoPaper | null>(null), [pressed, setPairs] = useState<Pair[]>(laying.pairs), [mine, setMine] = useState(false), [half, setHalf] = useState<PlanPoint | null>(null), [saving, setSaving] = useState(false), [doc, setDoc] = useState(laying.doc ?? '')
  useEffect(() => { let on = true; setPaper(null); void paperOf(laying.proof, laying.name, page).then((p) => { if (on) setPaper(p) }); return () => { on = false } }, [laying.proof, laying.name, page])
  const good = paper && typeof paper === 'object' ? paper : null, scan = good?.scan
  // Its first page may be a cover. Looked at once, the first time it is laid; the page that a person chooses, or presses on, stays.
  const chosen = useRef(!!laying.id || laying.page !== 1 || laying.pairs.length > 0), [jumped, setJumped] = useState(0), lines1 = good && !chosen.current ? good.lines.length / 4 : -1
  useEffect(() => { if (pressed.length || half) chosen.current = true }, [pressed, half])
  useEffect(() => { if (lines1 < 0 || !good || chosen.current) return; let on = true; void drawnPage(lines1, good.pages, async (n) => { if (!on || chosen.current) return null; const p = await paperOf(laying.proof, laying.name, n); return typeof p === 'object' ? p.lines.length / 4 : null }).then((n) => { if (!on || chosen.current) return; chosen.current = true; if (n > 1) { setJumped(n); setPage(n) } }, () => undefined); return () => { on = false } }, [lines1])
  const sheetPlan = useMemo((): Plan | null => {
    if (!good) return null
    const w = WIDE, h = -WIDE * good.tall, lines = new Float32Array(good.lines.length + 16)
    lines.set([0, 0, w, 0, w, 0, w, h, w, h, 0, h, 0, h, 0, 0]); for (let i = 0; i < good.lines.length; i++) lines[16 + i] = good.lines[i] * WIDE
    return { v: 1, storey: { key: '', name: '', z: 0 }, cut: null, origin: [0, 0], lines, of: new Uint16Array(lines.length / 4), elements: [{ g: '', n: '', c: '' }] }
  }, [good])
  const itself = useMemo((): Sheet[] => (good ? [{ id: 'itself', url: good.url, ink: good.ink, tall: good.tall, lines: good.lines, placement: { scale: WIDE, rotation: 0, x: 0, y: 0 }, opacity: 1 }] : []), [good])
  const tuned = useMemo(() => (good && pressed.length > 1 ? tune(pressed, good.lines, plan) : null), [good, pressed, plan]), pairs = tuned && !mine ? tuned.pairs : pressed
  // Three points on the wrong columns agree as well as on the right ones: the rest of the lines say it. After the hand rests, not with each press.
  const [better, setBetter] = useState<Better | null>(null), [unseen, setUnseen] = useState(false), [odd, setOdd] = useState<number | null>(null)
  useEffect(() => { setBetter(null); setUnseen(false); setOdd(null); if (!good || tuned || scale || pressed.length < 2) return; const h = setTimeout(() => { const b = betterPlace(pressed, good.lines, plan); setBetter(b); setOdd(pressed.length === 3 && Math.max(...(layPairs(pressed)?.off ?? [0])) > 0.3 ? oddOfThree(pressed, good.lines, plan) : null); setUnseen(!b && (good.lines.length < FEW || plan.lines.length < FEW)) }, 250); return () => clearTimeout(h) }, [good, tuned, scale, pressed, plan])
  // A photo of a plan: from four points on it can be seen as from above.
  const photo = !!good?.url && !good.ink, [leaning, setLeaning] = useState(!!laying.tilt), lean = photo && leaning && pairs.length > 3, tilt = useMemo(() => (lean ? tiltOf(pairs) : null), [lean, pairs]), [straight, setStraight] = useState<StraightPicture | null>(null)
  useEffect(() => { let on = true; if (!tilt) setStraight(null); else if (good?.url) void straightOf(laying.proof, good.url, good.tall, pairs).then((s) => { if (on) setStraight(s) }); return () => { on = false } }, [tilt, good, pairs, laying.proof])
  const laid = useMemo(() => layPairs(pairs), [pairs]), onIt = useMemo((): Sheet[] => (lean ? (straight ? [{ id: 'laid', url: straight.url, ink: false, tall: straight.tall, lines: new Float32Array(0), placement: straight.placement, opacity: 0.6 }] : []) : good && laid ? [{ id: 'laid', url: good.url, ink: good.ink, tall: good.tall, lines: good.lines, placement: laid.placement, opacity: scan ? 1 : 0.6 }] : []), [good, laid, lean, straight])
  /** What each point pressed here can be off: widths of the sheet, or metres of the floor. */
  const rough = useRef(new WeakMap<PlanPoint, number>())
  // Of the same drawing: the paper has the same size.
  const [alike, setAlike] = useState<Mate[]>([])
  useEffect(() => { let on = true; setAlike([]); if (good && !laying.id) void Promise.all(mates.map(async (m) => { const p = await paperOf(m.proof, m.name, m.page); return typeof p === 'object' && Math.abs(p.tall - good.tall) < 0.002 && (!p.mm || !good.mm || Math.abs(p.mm - good.mm) < 2) && !!p.mm === !!good.mm ? [m] : [] })).then((l) => { if (on) setAlike(l.flat()) }); return () => { on = false } }, [good, mates, laying.id])
  // A scan brings its metres: it is looked for where its walls fall on the plan. With nothing to look at, it is measured already.
  const [fitted, setFitted] = useState<{ pairs: Pair[]; share: number; /** Not by the plan: by the walls of this other scan. */ by?: string } | 'none' | null>(null), fresh = useRef(true); fresh.current = !laying.id && !laying.pairs.length && !pressed.length && !half
  useEffect(() => {
    if (!good || !scan || !fresh.current) return; let on = true; setFitted(null)
    if (scale) { const p = pairsOf({ turn: 0, x: -scan.x0, y: -scan.y1 }, scan, good.tall); setFitted({ pairs: p, share: 0 }); setPairs(p); return }
    const find = async (): Promise<void> => {
      const said = (r: ScanFit, by?: Mate & { doc?: string }): void => { if (!on || !fresh.current) return; const p = pairsOf(r, scan, good.tall); setFitted({ pairs: p, share: r.share, by: by?.name }); setPairs(p); if (by?.doc) setDoc((d) => d || by.doc!) }
      const r = await placeScan(scan.walls, plan); if (r) { said(r); return }
      for (const m of scans) { if (!on) return; const q = await paperOf(m.proof, m.name, m.page), at = typeof q === 'object' && q.scan ? laidWalls(q.scan, m.pairs) : null, f = at && await placeScan(scan.walls, at); if (f) { said(f, m); return } }
      if (on && fresh.current) setFitted('none')
    }
    void find().catch(() => { if (on) setFitted('none') })
    return () => { on = false }
  }, [good, scan, scale, plan]) // eslint-disable-line react-hooks/exhaustive-deps -- what is laid does not change while another one is
  const byItself = !!fitted && fitted !== 'none' && pressed === fitted.pairs ? fitted : null
  const metresLong = readHeight(long), measure = (p: PlanPoint[], d: string): void => { const m = readHeight(d); setEnds(p); setLong(d); setPairs((p.length === 2 && m !== null && byDistance(p[0], p[1], m)) || []) }
  const turnTo = (k: string): void => { setOnto(k); setHalf(null); setPairs([]); setEnds([]); setLong('') }
  const [ask, setAsk] = useState(false); useEffect(() => setAsk(false), [pairs])
  // Pressed from far away, a point says less than its number: three of them can agree and all be off.
  const far = laid && !lean && pairs === pressed ? Math.max(0, ...pairs.map((p) => (rough.current.get(p.from) ?? 0) * laid.placement.scale + (rough.current.get(p.to) ?? 0))) : 0
  const next = pairs.length + 1, lang = wsLocale(), cm = (m: number): string => (m < 0.01 ? `< ${(1).toLocaleString(lang)} cm` : m < 1 ? `${(m * 100).toLocaleString(lang, { maximumFractionDigits: m < 0.1 ? 1 : 0 })} cm` : metres(m, lang)), rough1 = (m: number): string => `${m.toLocaleString(lang, { maximumFractionDigits: 1 })} m`, exact = (m: number): string => `${m.toLocaleString(lang, { maximumFractionDigits: 2 })} m`
  useEffect(() => { const on = (e: KeyboardEvent): void => { if (e.key === 'Escape') { if (half) setHalf(null); else onLeave() } }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [half, onLeave])
  // The points are nowhere else until they are kept.
  const begun = !!half || (pressed !== laying.pairs && !byItself)
  useEffect(() => { if (!begun) return; const on = (e: BeforeUnloadEvent): void => e.preventDefault(); addEventListener('beforeunload', on); return () => removeEventListener('beforeunload', on) }, [begun])
  const drop = (i: number): void => { setHalf(null); setPairs((l) => l.filter((_, k) => k !== i)) }

  if (paper && !good) return <div role="alert" className="max-w-[60ch]"><p className="text-[15px]">{noPaperText(t, paper as NoPaper)}</p><div className="mt-3"><Quiet onClick={onLeave}>{t('Leave it')}</Quiet></div></div>
  if (!good || !sheetPlan) return <Skeleton rows={6} />
  const wrong = lean ? tilt?.bad : laid?.bad, most = Math.max(0, ...((lean ? tilt?.off : laid?.off) ?? []))
  const keep = (): void => { setAsk(false); setSaving(true); void onKeep({ page, pairs, ...(lean ? { tilt: true as const } : {}), ...(doc ? { doc } : {}), ...(byItself?.share && !byItself.by ? { fit: byItself.share } : {}) }).then((ok) => { if (!ok) setSaving(false) }) }
  const real = laid && (good.mm ? { a: t('It comes out at a scale of 1:{{n}}.', { n: paperScale(laid.placement, good.mm).toLocaleString(lang, { maximumSignificantDigits: 4 }) }) } : good.metres ? { a: t('Its drawing is {{a}} wide, and laid here it is {{b}}.', { a: exact(good.metres), b: exact(laid.placement.scale) }) } : null)
  return (
    <section data-testid="site-lay" aria-label={t('Lay a plan')}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 mb-4">
        <div className="min-w-0 max-w-[62ch]">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{laying.name}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!laying.id && others.length > 0 && <label className="text-[14px] inline-flex items-center gap-2">{t('It is a new version of')}<select data-testid="site-lay-of" value={doc} onChange={(e) => { const d = e.target.value, o = others.find((x) => x.doc === d); setDoc(d); if (o && !pressed.length) setPairs(o.pairs) }} className="h-[44px] sm:h-[34px] max-w-[200px] px-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)]"><option value="">{t('None')}</option>{others.map((o) => <option key={o.doc} value={o.doc}>{o.name}</option>)}</select></label>}
          {good.pages > 1 && <label className="text-[14px] inline-flex items-center gap-2">{t('Page')}<select value={page} onChange={(e) => { chosen.current = true; setJumped(0); setPage(Number(e.target.value)); setPairs([]); setHalf(null) }} className="h-[44px] sm:h-[34px] px-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)]">{Array.from({ length: good.pages }, (_, i) => <option key={i} value={i + 1}>{scan ? t('Floor at {{z}} m', { z: scan.floors[i].toLocaleString(lang, { maximumFractionDigits: 2 }) }) : i + 1}</option>)}</select></label>}
          <Quiet className="!h-[44px] sm:!h-[34px]" onClick={onLeave}>{t('Leave it')}</Quiet>
          <Primary className="!h-[44px] sm:!h-[34px]" disabled={(lean ? !tilt : !laid) || saving} onClick={() => (most > WRONG_M ? setAsk(true) : keep())}>{t('Keep it here')}</Primary>
        </div>
      </div>
      {ask && <div ref={focusIt} tabIndex={-1} role="alertdialog" data-testid="site-lay-sure" aria-label={t('Keep it here')} className="mb-4 max-w-[72ch] rounded-[10px] border border-[var(--border)] p-4 outline-none"><p className="text-[15px] leading-relaxed">{t('Its points do not agree: one is {{m}} off. What is put on this plan will be as far from its place.', { m: metres(most, lang) })}</p>
        <div className="mt-3 flex flex-wrap gap-2"><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => setAsk(false)}>{t('Look at the points')}</Primary><Quiet className="!h-[44px] sm:!h-[34px]" onClick={keep}>{t('Keep it anyway')}</Quiet></div></div>}
      {laying.also && <p role="status" data-testid="site-lay-also" className="-mt-2 mb-3 max-w-[72ch] text-[14.5px]">{t('This file is here already, with its page {{n}}. This is page {{m}}: if it was dropped again by mistake, leave it.', { n: laying.also, m: page })}</p>}
      {jumped > 0 && jumped === page && <p role="status" data-testid="site-lay-jumped" className="-mt-2 mb-3 max-w-[72ch] text-[14px] text-[var(--text-dim)]">{t('Hardly anything is drawn on page 1, so page {{n}} is open. If the plan is another one, choose it.', { n: jumped })}</p>}
      {/* In a line of its own: the sheets do not move under the hand when it changes. */}
      <p role="status" className="-mt-2 mb-4 max-w-[62ch] min-h-[2lh] sm:min-h-0 sm:max-w-none text-[15px]">{better?.alike && !lean && !half ? <span role="alert" data-testid="site-lay-alike">{t('The columns repeat: {{m}} from here it fits just as well. Check on both that they are the same ones, by something that is only once: a stair, a wall, a letter.', { m: exact(better.moved) })}</span> : better && !lean && !half ? <span role="alert" data-testid="site-lay-better">{better.turned ? t('It may be the other way round. Turned half a circle, {{there}} corners fall on the plan; as it is now, {{here}}.', { there: better.there, here: better.here }) : t('It may be on the wrong columns. {{m}} from here, {{there}} corners fall on the plan; as it is now, {{here}}.', { m: exact(better.moved), there: better.there, here: better.here })} <button type="button" onClick={() => { setHalf(null); setPairs(better.pairs) }} className="text-[var(--accent)] hover:underline min-h-[44px] sm:min-h-0">{better.turned ? t('Turn it round') : t('Move it there')}</button></span>
        : byItself ? <span data-testid="site-lay-fit">{byItself.by ? t('Put where its walls are in {{name}}: {{n}} % of what stands falls in the same place. Look at it before keeping it.', { name: byItself.by, n: Math.floor(byItself.share * 100) }) : byItself.share ? t('Put where its walls fall: {{n}} % of what stands in the scan is within 5 cm of a line of the plan. Look at it before keeping it.', { n: Math.floor(byItself.share * 100) }) : t('A scan brings its metres, so there is nothing to measure. It can be kept like this.')} {byItself.share > 0 && <button type="button" onClick={() => { setHalf(null); setPairs([]) }} className="text-[var(--accent)] hover:underline min-h-[44px] sm:min-h-0">{t('Press the points myself')}</button>}</span>
        : scan && !scale && !pressed.length && !half && fitted === null ? t('Looking for where its walls fall on the plan…')
        : scan && !scale && !pressed.length && !half && fitted === 'none' ? <span data-testid="site-lay-nofit">{t('Its walls do not fall clearly better in one place than in the others. Press the same two corners on both sides.')}</span> : scale ? (ends.length < 2 ? t('Press the two ends of something whose length you know: a dimension, a wall, the bar of the scale.') : t('Now write how long it is.')) : !half ? (next === 1 ? t('Press a point on the sheet that you also know on the floor: a corner is best.') : next === 2 ? t('Now another one, as far from the first as you can.') : t('One more point on the sheet, or keep it like this.')) : t('Now the same point on the floor.')}</p>
      {scan && <div data-testid="site-lay-scan" className="mb-3 max-w-[78ch] text-[14px] text-[var(--text-dim)] leading-relaxed">
        <p>{t('A cut of the scan between 0.9 and 1.7 m over its floor, in red. What is strong goes from bottom to top, like a wall; what is faint is something loose.')}</p>
        {scan.unit !== 'said' && <p>{scan.unit === 'mm' ? t('The file does not say its units. In millimetres it is {{a}} by {{b}}. Is it about right?', { a: rough1(scan.wide), b: rough1(scan.wide * good.tall) }) : t('The file does not say its units. In metres it is {{a}} by {{b}}. Is it about right?', { a: rough1(scan.wide), b: rough1(scan.wide * good.tall) })}</p>}
        {scan.some && <p>{t('Not all its points were read: {{n}} million were.', { n: (scan.points / 1e6).toLocaleString(lang, { maximumFractionDigits: 1 }) })}</p>}
      </div>}
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
        {floors && (floors.length > 1 || onNewFloor) && <label className="inline-flex items-center gap-2">{t('Which level is it?')}<select data-testid="site-lay-floor" value={floor} onChange={(e) => (e.target.value ? onFloor?.(e.target.value) : onNewFloor?.())} className={picker}>{[...floors].reverse().map((f) => <option key={f.key} value={f.key}>{f.name || f.key}</option>)}{onNewFloor && <option value="">{t('Another level…')}</option>}</select></label>}
        {(!has || bases.length > 0) && <label className="inline-flex items-center gap-2">{t('Place it with')}<select data-testid="site-lay-onto" value={onto} onChange={(e) => turnTo(e.target.value)} className={picker}>{has && <option value="">{t('The plan of this level')}</option>}{bases.map((b) => <option key={b.key} value={b.key}>{t('What goes through from {{name}}', { name: b.name })}</option>)}<option value={SCALE}>{t('Only its scale')}</option></select></label>}
      </div>
      {base && <p className="mb-3 max-w-[72ch] text-[14px] text-[var(--text-dim)]">{t('On the right is {{name}}. Press on both the same column, lift or stair, that goes through both levels.', { name: base.name })}</p>}
      {alike.length > 0 && !pressed.length && !half && !ends.length && <p data-testid="site-lay-alike" className="mb-3 max-w-[72ch] text-[14.5px]">{t('Its sheet is the same size as the one of {{name}}. If they come from the same drawing, it goes in the same place.', { name: alike[0].name })} <button type="button" onClick={() => { if (scale) setOnto(has ? '' : bases[0]?.key ?? ''); setPairs(alike[0].pairs) }} className="min-h-[44px] sm:min-h-[32px] text-[var(--accent-text)] hover:underline">{t('Put it there and look at it')}</button></p>}
      {laying.doc && doc === laying.doc && !scan && <p role="alert" data-testid="site-lay-asked" className="mb-3 max-w-[72ch] text-[14.5px]">{t('By its name it is a new version of {{name}}, but its lines do not say that it goes in the same place. Check the points before keeping it, or take them away and press others.', { name: others.find((o) => o.doc === doc)?.name ?? '' })}</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        <PlanView key={`${laying.proof}|${page}`} bare plan={sheetPlan} sheets={itself} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: (scale ? ends : [...(byItself ? [] : pairs.map((p) => p.from)), ...(half ? [half] : [])]).map((p) => ({ x: p.x * WIDE, y: p.y * WIDE })), onPick: (p, d) => { const q = { x: p.x / WIDE, y: p.y / WIDE }; if (scale) measure(ends.length > 1 ? [q] : [...ends, q], long); else { rough.current.set(q, d / WIDE); setHalf(q) } }, label: t('The sheet. The arrows move the point, with Shift little by little, and Enter leaves it.') }} /* theme-allow-color: a drawing is ink on white paper, in both themes */ className={`!bg-white h-[38dvh] lg:h-[calc(100dvh-330px)] lg:min-h-[360px] ${half ? '' : '!border-[var(--accent)]'}`} />
        {scale ? <div className="lg:min-h-[360px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-5 py-5">{(!byItself || ends.length > 0) && <label className="block text-[15px]">{t('How many metres are there between them?')}<input data-testid="site-lay-long" value={long} inputMode="decimal" onChange={(e) => measure(ends, e.target.value)} className={`${inputClass} !h-[44px] mt-2 block !w-[160px] text-[16px]`} /></label>}{long && !(metresLong !== null && metresLong > 0) && <p role="alert" className="mt-2 text-[14px] text-[var(--danger)]">{t('Write a number of metres, such as 12.50')}</p>}{laid && good && <p role="status" data-testid="site-lay-whole" className="mt-4 max-w-[48ch] text-[15px] leading-relaxed">{t('With that, the whole sheet is {{a}} by {{b}}. Is it about right?', { a: exact(laid.placement.scale), b: exact(laid.placement.scale * good.tall) })}{good.mm && real ? ` ${real.a}` : ''}</p>}<p className="mt-4 max-w-[48ch] text-[14px] leading-relaxed text-[var(--text-dim)]">{t('The plan stays as it is on its sheet, without turning. When there is a model, it can be laid on it.')}</p></div> : <PlanView plan={plan} sheets={base || !under.length ? onIt : [...under, ...onIt]} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: byItself ? [] : pairs.map((p) => p.to), onPick: (to, d) => { if (half) { rough.current.set(to, d); setPairs([...pressed, { from: half, to }]); setHalf(null) } }, label: t('The floor. The arrows move the point, with Shift little by little, and Enter leaves it.') }} className={`h-[38dvh] lg:h-[calc(100dvh-330px)] lg:min-h-[360px] ${half ? '!border-[var(--accent)]' : 'opacity-90'}`} />}
      </div>
      {good?.less && <p className="mt-4 max-w-[72ch] text-[14.5px]">{t('This SVG has parts that cannot be drawn here. They are missing from what you see.')}</p>}
      {pairs.length > 0 && !scale && !byItself && <div data-testid="site-lay-check" className="mt-4 max-w-[72ch] text-[14.5px] leading-relaxed">
        {!lean && pairs.length > 1 && !laid && <p role="alert">{t('These points are too close together to know how it is turned. Press others farther apart.')}</p>}
        {tuned && <p data-testid="site-lay-tuned">{t('The lines of both agree: {{n}} % of the corners fall within 2 cm.', { n: Math.floor(tuned.share * 100) })} <button type="button" onClick={() => setMine(!mine)} className="text-[var(--accent)] hover:underline min-h-[32px]">{mine ? t('Fit it to the lines') : t('Leave my points as they were')}</button></p>}
        {lean && <><p>{!tilt ? t('With these points it cannot be straightened. No three of them can be in a line, and they have to go in the same order on both.') : tilt.off ? many('It is {{m}} off at worst, with {{n}} point/It is {{m}} off at worst, with {{n}} points', pairs.length, { m: cm(Math.max(...tilt.off)) }) : t('With four points a crooked photo always fits, so nothing says yet if it is right. A fifth one tells how far off it is.')}</p>
          <p>{t('It is worse than a scan: a lens bends the paper, and far from your points it may be off.')} <button type="button" onClick={() => setLeaning(false)} className="text-[var(--accent)] hover:underline min-h-[32px]">{t('Do not straighten it')}</button></p></>}
        {!lean && photo && laid?.off && (pairs.length > 3 ? <p>{t('If the photo was taken at an angle, it can be straightened with these points.')} <button type="button" data-testid="site-lay-lean" onClick={() => setLeaning(true)} className="text-[var(--accent)] hover:underline min-h-[32px]">{t('Straighten it')}</button></p> : Math.max(...laid.off) > 0.02 * laid.placement.scale && <p>{t('If the photo was taken at an angle, with one more point it can be straightened.')}</p>)}
        {!lean && laid && !laid.off && (!tuned || mine) && !byItself && <p>{t('With two points it always fits, so nothing says yet if it is right. A third one tells how far off it is.')}</p>}
        {!lean && laid?.off && <p>{many('It is {{m}} off at worst, with {{n}} point/It is {{m}} off at worst, with {{n}} points', pairs.length, { m: cm(Math.max(...laid.off)) })}</p>}
        {!lean && unseen && laid?.off && <p data-testid="site-lay-unseen">{t('The lines of the two could not be compared, and equal columns also fit one bay to the side. Before keeping it, look that the walls fall on each other.')}</p>}
        {far > 0.05 && far > Math.max(0, ...(laid?.off ?? [])) && <p data-testid="site-lay-far">{t('Pressed from this far away, a point can be {{m}} off and it is not seen. Get closer with the wheel and press it again.', { m: cm(far) })}</p>}
        {!lean && !wrong && pairs.length === 3 && Math.max(...(laid?.off ?? [0])) > 0.3 && <p role="alert" data-testid="site-lay-odd" className="mt-1 text-[var(--danger)]">{odd === null ? t('One of the three does not fit, and the metres of each one do not say which: a fourth point tells.') : t('Point {{n}} is the one that does not fit: without it, the lines of the two fall on each other.', { n: odd + 1 })}</p>}
        {wrong && <p role="alert" className="mt-1 text-[var(--danger)]">{t('Point {{n}} does not fit with the others: without it they are {{m}} off.', { n: wrong.i + 1, m: cm(wrong.without) })}</p>}
        {!lean && real && <p>{real.a}</p>}
        <ul className="mt-2 flex flex-wrap gap-2">{pairs.map((_, i) => <li key={i}><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => drop(i)} aria-label={t('Take point {{n}} away', { n: i + 1 })}>{i + 1}{(lean ? tilt?.off : laid?.off) && <span className="tabular-nums">· {cm((lean ? tilt!.off! : laid!.off!)[i])}</span>}<span aria-hidden>×</span></Quiet></li>)}</ul>
      </div>}
    </section>
  )
}
