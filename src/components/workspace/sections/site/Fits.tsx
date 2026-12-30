// How the models of a project sit together. What does not fit is a card with
// what is proposed; the rest is one line that opens. Nothing is moved by itself.

import { useEffect, useRef, useState } from 'react'
import { andThen, offFloors, turnedBack, type FitProof, type Placing } from '../../../../lib/evidence/fit'
import { positionId, type Position } from '../../../../lib/evidence/positions'
import { onlyMoved, settled } from '../../../../lib/evidence/seats'
import type { Telling } from '../../../../lib/evidence/rows'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { fmtInt, inputClass, Primary, Quiet } from '../../ui'
import Cover from '../../../covers/Cover'
import { togetherUrl } from '../../../../lib/workspace/together-url'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { chainText } from '../round/words'
import { degrees, howText } from './how'
import { useS } from './strings'
import type { Models, Seat } from './useModels'
import { distance } from './words'

/** Something is asked of where it goes. */
export const asks = (s: Seat): boolean => s.standing === 'ask' || !!s.spare || !!(s.fit && s.with && !settled(s) && (off(s) !== 0 || !['fits', 'unknown'].includes(s.fit.say)))
const off = (s: Seat): number => offFloors(s.fit)
/** The disciplines whose height is being asked: whether their floors are the same is asked after, if it is still needed. */
export const heightAsked = (m: Models): ReadonlySet<string> => new Set(m.whole ? m.seats.flatMap((s) => (asks(s) && (s.standing === 'ask' || s.fit?.say === 'height' || s.fit?.move?.dz || off(s)) ? [streamOf(s.d)] : [])) : [])
/** Left where its file says by a person, and what is drawn says something else. */
const against = (s: Seat): boolean => s.standing === 'used' && !!s.position && still(s.position) && !!s.with && !!s.fit && !['fits', 'unknown'].includes(s.fit.say)
const still = (p: Placing): boolean => !p.dx && !p.dy && !p.dz && !p.turnDeg

export default function Fits({ project, models, lang, open = false, onSay, onUndo, onCopied }: { project: Project; models: Models; lang: string; /** Somebody came to see this. */ open?: boolean; onSay: (what: Telling<'position'>[], text: string) => void; onUndo: (d: Delivery) => void; onCopied: (ok: boolean) => void }) {
  const { t, many } = useS(), r = useR(), [hand, setHand] = useState<string | null>(null), box = useRef<HTMLDivElement>(null)
  const { seats } = models, nothing = seats.length < 2 || !models.whole || models.doubt || seats.filter((s) => s.fit).length < 2
  // The models take a while to be read: it is there, and in view, when there is an answer.
  useEffect(() => { if (!open || nothing || document.activeElement?.closest('input, textarea, select')) return; box.current?.focus({ preventScroll: true }); box.current?.scrollIntoView?.({ block: 'start' }) }, [open, nothing])
  if (nothing) return null
  const name = (d: Delivery): string => chainText(r, project, d) || d.fileName, dist = (m: number): string => distance(m, lang), deg = (v: number): string => degrees(v, lang)
  const list = (l: readonly string[]): string => listText(lang, l), proof: Record<FitProof, string> = { columns: t('the posts'), pieces: t('walls and slabs that both have'), lines: t('the lines on the plan'), grid: t('the axes'), said: t('the place that both files write'), floors: t('the heights of the floors'), turn: t('the direction of what is drawn') }, proofs = (s: Seat): string => list(s.fit!.proofs.map((p) => proof[p]))
  const how = (p: Placing): string => howText(t, lang, p)
  /** What is seen, with its figure. */
  const says = (s: Seat): string => {
    const f = s.fit!, b = name(s.d), a = s.with ? name(s.with) : ''
    switch (f.say) {
      case 'units': return f.who === 'a' ? t('{{a}} is not of the size of a building, so {{b}} cannot be compared with it.', { a, b }) : f.times! > 1 ? t('{{b}} is about {{n}} times bigger than a building.', { b, n: fmtInt(Math.round(f.times!)) }) : t('{{b}} is about {{n}} times smaller than a building.', { b, n: fmtInt(Math.round(1 / f.times!)) })
      case 'apart': if (!f.move) return t('{{b}} is {{far}} away from {{a}}.', { a, b, far: dist(f.far ?? 0) }); return t('{{b}} is {{by}} from where it fits with {{a}}.', { a, b, by: dist(Math.hypot(f.move.dx, f.move.dy, f.move.dz)) })
      case 'turned': return t('{{b}} is turned {{deg}} against {{a}}.', { a, b, deg: deg(f.turn ?? 0) })
      case 'moved': return t('{{b}} is {{by}} from where it fits with {{a}}.', { a, b, by: dist(Math.hypot(f.move!.dx, f.move!.dy, f.move!.dz)) })
      case 'height': return f.move ? (f.move.dz > 0 ? t('{{b}} is {{by}} lower than {{a}}.', { a, b, by: dist(f.move.dz) }) : t('{{b}} is {{by}} higher than {{a}}.', { a, b, by: dist(-f.move.dz) })) : t('{{b}} and {{a}} are at heights that do not meet: {{far}} between them.', { a, b, far: dist(f.far ?? 0) })
      case 'fits': return t('{{b}} fits with {{a}}: {{what}} agree.', { a, b, what: proofs(s) })
      default: return off(s) ? (off(s) > 0 ? t('In plan {{b}} agrees with {{a}}, but its floors are {{by}} higher.', { a, b, by: dist(off(s)) }) : t('In plan {{b}} agrees with {{a}}, but its floors are {{by}} lower.', { a, b, by: dist(-off(s)) })) : f.likely ? t('{{b}}: {{what}} agree, but that alone is not enough to be sure.', { b, what: proofs(s) }) : t('It is not known if {{b}} fits with {{a}}: too little of what is drawn agrees.', { a, b })
    }
  }
  /** Known only because it moved after somebody had looked: the files on their own do not say where it goes. */
  const told = (s: Seat): boolean => !!s.strayed && !s.fit!.proofs.length
  /** Which of two is out of place is told by the one that moved. */
  const since = (s: Seat, name = (d: Delivery): string => d.label): string => (s.strayed ? t('Since {{old}}, all of it has moved: {{how}}.', { old: name(s.strayed.since), how: how(turnedBack(s.strayed.back)) }) : '')
  const put = (d: Delivery, p: Placing, why: string, text: string, seen?: string): void => onSay([{ id: positionId(streamOf(d)), kind: 'position', set: { stream: streamOf(d), from: d.id, why, dx: p.dx, dy: p.dy, dz: p.dz, turnDeg: p.turnDeg, pivot: p.pivot, seen: seen ?? undefined } }], text)
  /** It has another size, or it is turned a quarter, since somebody saw it. */
  const oddText = (s: Seat): string => { const o = s.odd!, v = { old: o.since.label, b: name(s.d), n: num(o.times! > 1 ? o.times! : 1 / o.times!, 1) }; return !o.times ? t('Since {{old}}, {{b}} is turned 90°.', v) : o.times > 1 ? t('Since {{old}}, {{b}} is {{n}} times bigger.', v) : t('Since {{old}}, {{b}} is {{n}} times smaller.', v) }
  const inPlace = (s: Seat): void => put(s.d, { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }, 'seen', t('{{b}} stays as in its file', { b: name(s.d) }))
  const num = (v: number, n = 3): string => new Intl.NumberFormat(lang, { maximumFractionDigits: n, useGrouping: false }).format(v)
  const ask = (s: Seat): void => {
    const f = s.fit!, m = f.move, lines = [t('Hello. We have put {{file}} together with {{other}}.', { file: s.d.fileName, other: s.with?.fileName ?? '' }), ...(s.odd ? [oddText(s)] : told(s) ? [] : [says(s)]), ...(s.strayed ? [since(s, (d) => (d.fileName === s.d.fileName ? d.label : d.fileName))] : []), ...(m ? [centreOf(m) ? t('To fit: turn it {{deg}} around the point x {{x}} m, y {{y}} m{{up}}.', { deg: `${num(Math.abs(m.turnDeg))}° (${m.turnDeg > 0 ? t('anticlockwise, seen from above') : t('clockwise, seen from above')})`, x: num(centreOf(m)!.x), y: num(centreOf(m)!.y), up: Math.abs(m.dz) > 0.0005 ? `, z ${num(m.dz)} m` : '' }) : t('To fit: x {{x}} m, y {{y}} m, z {{z}} m{{turn}}.', { x: num(m.dx), y: num(m.dy), z: num(m.dz), turn: m.turnDeg ? `, ${num(m.turnDeg)}° (x ${num(m.pivot[0])}, y ${num(m.pivot[1])})` : '' })] : []), f.say === 'units' ? t('Could you export it again with its unit of length put right?') : (either(s) ? t('The files do not say which of the two is out of place. Could you check the origin and the north of yours?') : t('Could you export it again with the same origin and the same north?'))]
    navigator.clipboard.writeText(lines.join('\n')).then(() => onCopied(true), () => onCopied(false))
  }
  /** Nobody can tell which of the two it is: neither has moved since a version before, and no third one stands with the other. */
  const either = (s: Seat): boolean => !!s.with && !s.strayed && !s.left && !s.odd && ['apart', 'turned', 'moved', 'height'].includes(s.fit!.say) && !seats.some((x) => x !== s && x.fit?.say === 'fits' && (x.with === s.with || x.d === s.with))
  /** Nobody can say that they looked if there is nothing to look at: one inside the other, and both in 3D. */
  const look = (s: Seat): JSX.Element | null => s.with ? (
    <div data-testid="site-fit-look" className="mt-2 mb-3 max-w-[560px]">
      <div data-cover-card><Cover of={{ kind: 'fit', project, delivery: s.d, with: s.with }} size="md" asked otherwise={null} /></div>
      <p className="mt-1.5 text-[13px] text-[var(--text-dim)]">{t('{{b}} is in blue and {{a}} in grey. In its place, the blue stays inside the building and follows its floors.', { a: name(s.with), b: name(s.d) })}</p>
      <Quiet className="mt-1.5 !h-[44px] sm:!h-[34px]" onClick={() => window.open(togetherUrl(project.id, [`@${s.with!.id}`, `@${s.d.id}`], undefined, lang), '_blank', 'noopener')}>{t('See both in 3D')}</Quiet>
    </div>) : null
  const cards = seats.filter(asks), rest = seats.filter((s) => !cards.includes(s) && s.fit)
  const sits = (s: Seat): boolean => !s.with || s.fit!.say === 'fits' || settled(s), agree = rest.filter(sits).length, doubt = rest.filter((s) => !sits(s)), tall = '!h-[44px] sm:!h-[34px]'
  return <div ref={box} tabIndex={-1} role="group" aria-label={t('See how they fit')} data-testid="site-fits-box" className="outline-none scroll-mt-[64px]">
    {cards.map((s) => {
      const p = s.position, m = s.fit?.move
      return (
        <section key={s.d.id} data-testid="site-fit" data-say={s.standing === 'ask' && !told(s) && !s.odd && s.fit!.say !== 'units' ? 'ask' : s.fit!.say} aria-label={name(s.d)} className="mb-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px] leading-snug">
          {s.standing === 'ask' && p && !told(s) && !s.odd && s.fit!.say !== 'units' ? <>
            <p>{still(p) ? (s.blind ? t('{{who}} said that {{b}} was in its place in {{old}}. That version cannot be read here, so it is not known if the same is true of {{label}}.', { who: p.by || t('Somebody'), b: name(s.d), old: labelOf(project, p.from) ?? t('a version that is not here any more'), label: s.d.label }) : t('{{who}} said that {{b}} was in its place in {{old}}. {{label}} is written in another way.', { who: p.by || t('Somebody'), b: name(s.d), old: labelOf(project, p.from) ?? t('a version that is not here any more'), label: s.d.label })) : t('{{b}} has a new version, and it is not known if the correction of {{old}} is still good: {{how}}.', { b: name(s.d), old: labelOf(project, p.from) ?? t('a version that is not here any more'), how: how(p) })}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">{!still(p) && <Primary className={tall} onClick={() => put(s.d, p, p.why, t('{{b}} keeps its correction', { b: name(s.d) }))}>{t('Use the same')}</Primary>}<Quiet className={tall} onClick={() => inPlace(s)}>{t('Leave it as in its file')}</Quiet></div>
          </> : s.spare && p ? <>
            <p className="font-medium" data-testid="site-spare">{t('The correction of {{b}} is not needed any more.', { b: name(s.d) })}</p>
            <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('As its file says, it fits with the others. It was put somewhere else ({{how}}) to meet a version that has changed since.', { how: how(p) })}</p>
            <div className="mt-2.5 flex flex-wrap gap-2"><Primary className={tall} onClick={() => onUndo(s.d)}>{t('Take the correction away')}</Primary><Quiet className={tall} onClick={() => put(s.d, p, 'seen', t('{{b}} keeps its correction', { b: name(s.d) }))}>{t('It is right like this')}</Quiet></div>
          </> : <>
            <p className="font-medium">{s.left ? t('{{list}} moved together: {{how}}. {{b}} stayed where it was.', { list: list(s.left.by.map(name)), how: how(s.left.go), b: name(s.d) }) : told(s) ? t('Since {{old}}, {{b}} is {{how}}.', { old: s.strayed!.since.label, b: name(s.d), how: how(turnedBack(s.strayed!.back)) }) : s.odd ? oddText(s) : says(s)}</p>
            {s.strayed && !told(s) && <p data-testid="site-strayed" className="mt-1 text-[13px]">{since(s)}</p>}
            <p className="mt-1 text-[13px] text-[var(--text-dim)]">{off(s) ? t('It may be the thickness of the finished floor, or that it was exported at another height. The files do not say which.') : s.fit!.say === 'units' ? t('Moving it does not mend it: its author has to export it with the right unit.') : s.odd ? t('Its sides do not say which way it turned: look at the changes of its new version.') : m && s.left ? t('{{how}}, it goes with them, as when somebody saw them all in their place.', { how: capital(how(m)) }) : m && told(s) ? t('{{how}}, it is back where somebody saw that it was in its place.', { how: capital(how(m)) }) : m ? t('{{how}}, it fits: {{what}} agree.', { how: capital(how(m)), what: proofs(s) }) + (s.fit!.slack ? ` ${t('It may be off by {{m}}: look at it once it is there.', { m: dist(s.fit!.slack) })}` : '') : s.fit!.say === 'turned' ? t('It may also be another building. What is drawn in both was compared, and its place was not found.') : t('What is drawn in both was compared, and its place was not found.')}{either(s) && ` ${t('Which of the two is out of place, the files do not say.')}`}</p>
            {hand === s.d.id ? <Hand first={m ?? { dx: 0, dy: 0, dz: -off(s) || 0, turnDeg: s.fit!.turn ? -s.fit!.turn : 0, pivot: middle(models, s.d) }} onLeave={() => setHand(null)} onPut={(v) => { setHand(null); put(s.d, v, 'by-hand', t('{{b}} is in its new place', { b: name(s.d) })) }} />
              : <div className="mt-2.5 flex flex-wrap gap-2">{m && <Primary className={tall} onClick={() => put(s.d, s.standing === 'used' && p ? andThen(p, m) : m, told(s) || s.left ? 'seen' : s.fit!.proofs.join('+'), t('{{b}} is in its new place', { b: name(s.d) }), told(s) ? s.strayed!.seen : undefined)}>{t('Put it there')}</Primary>}{off(s) !== 0 && <Quiet className={tall} onClick={() => put(s.d, { dx: 0, dy: 0, dz: -off(s), turnDeg: 0, pivot: [0, 0] }, 'floors', t('{{b}} is in its new place', { b: name(s.d) }))}>{off(s) > 0 ? t('Lower it {{by}}', { by: dist(off(s)) }) : t('Raise it {{by}}', { by: dist(-off(s)) })}</Quiet>}<Quiet className={tall} onClick={() => ask(s)}>{t('Copy a message for its author')}</Quiet>{s.fit!.say !== 'units' && <><Quiet className={tall} onClick={() => setHand(s.d.id)}>{t('Place it with figures')}</Quiet><Quiet className={tall} onClick={() => inPlace(s)}>{t('It is right like this')}</Quiet></>}</div>}
          </>}
        </section>
      )
    })}
    <details data-testid="site-fits" open={open || undefined} className="mb-3 text-[13.5px]">
      <summary className="cursor-pointer min-h-[44px] sm:min-h-[28px] inline-flex items-center rounded-[4px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{agree === seats.length ? t('The {{n}} models fit together', { n: fmtInt(agree) }) : t('{{n}} of {{m}} models fit together', { n: fmtInt(agree), m: fmtInt(seats.length) })}{doubt.length > 0 && ` · ${t('of {{list}} it is not known yet', { list: list(doubt.map((s) => name(s.d))) })}`}{rest.some(against) && ` · ${t('one or more only by the word of a person')}`}</summary>
      <ul className="mt-1 mb-2 space-y-2">{rest.map((s) => {
        const p = s.position, used = s.standing === 'used' && p
        return (
          <li key={s.d.id} className="leading-snug">
            {used ? (still(p) ? t('{{b}}: {{who}} looked at it and said it is in its place.', { b: name(s.d), who: p.by || t('somebody') }) + (against(s) ? ` ${t('In the files it still looks otherwise: {{what}}', { what: says(s) })}` : '') : t('{{b}} is not where its file says: {{how}}.', { b: name(s.d), how: how(p) })) : !s.with ? t('{{b}}: the others are compared with this one.', { b: name(s.d) }) : says(s)}{s.standing === 'mended' ? ` ${t('Its new version came already in its place, so the correction is not used.')}` : ''}
            {/* First what there is to look at, and after it the button that says they looked. */}
            {!sits(s) && look(s)}
            {used && onlyMoved(s) && s.fit!.say !== 'fits' && <Quiet className="ml-2 !h-[44px] sm:!h-[28px]" onClick={() => put(s.d, p, 'seen', t('{{b}} keeps its correction', { b: name(s.d) }))}>{t('I looked: it is in its place')}</Quiet>}
            {used ? <Quiet className="ml-2 !h-[44px] sm:!h-[28px]" onClick={() => onUndo(s.d)}>{t('Take this away')}</Quiet> : s.with && s.fit!.say === 'unknown' && hand !== s.d.id && <span className="inline-flex flex-wrap gap-2"><Quiet className="!h-[44px] sm:!h-[28px]" onClick={() => inPlace(s)}>{t('I looked: it is in its place')}</Quiet><Quiet className="!h-[44px] sm:!h-[28px]" onClick={() => setHand(s.d.id)}>{t('Place it with figures')}</Quiet></span>}
            {!used && hand === s.d.id && <Hand first={{ dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: middle(models, s.d) }} onLeave={() => setHand(null)} onPut={(v) => { setHand(null); put(s.d, v, 'by-hand', t('{{b}} is in its new place', { b: name(s.d) })) }} />}
          </li>
        )
      })}</ul>
      {seats.some((s) => s.lost.length > 0) && <p data-testid="site-lost" className="mb-2 leading-snug">{seats.flatMap((s) => (s.lost.length ? [many('In {{b}}, {{n}} element is {{far}} away from the rest: {{list}}./In {{b}}, {{n}} elements are {{far}} away from the rest: {{list}}.', s.lost.length, { b: name(s.d), far: dist(s.lost[0].far), list: list(s.lost.slice(0, 3).map((x) => x.n || x.c)) })] : [])).join(' ')}</p>}
    </details>
  </div>
}

/** Turning and moving is turning around one point: that is what is written in the program of its author. Null when it hardly turns. */
export function centreOf(p: Placing): { x: number; y: number } | null {
  if (Math.abs(p.turnDeg) < 0.5) return null
  const a = (p.turnDeg * Math.PI) / 180, half = 1 / Math.tan(a / 2), x = p.pivot[0] + (p.dx - p.dy * half) / 2, y = p.pivot[1] + (p.dy + p.dx * half) / 2, near = (v: number): number => (Math.abs(v) < 0.005 ? 0 : v)
  return { x: near(x), y: near(y) }
}
const capital = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1)
const labelOf = (p: Project, id: Position['from']): string | undefined => p.deliveries.find((d) => d.id === id)?.label
function middle(m: Models, d: Delivery): [number, number] { const x = m.raw.get(d.id), b = typeof x === 'object' ? x.fit?.box : null; return b ? [Math.round((b[0] + b[3]) / 2), Math.round((b[1] + b[4]) / 2)] : [0, 0] }

/** East, north and up in metres, and the turn: for who knows the figures. */
function Hand({ first, onPut, onLeave }: { first: Placing; onPut: (p: Placing) => void; onLeave: () => void }) {
  const { t } = useS(), [v, set] = useState([first.dx, first.dy, first.dz, first.turnDeg].map(String)), n = v.map((x) => Number(x.trim().replace(',', '.') || '0')), good = n.every(Number.isFinite) && Math.abs(n[3]) <= 360 && n.some((x) => x !== 0)
  return (
    <form className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-[560px]" onSubmit={(e) => { e.preventDefault(); if (good) onPut({ dx: n[0], dy: n[1], dz: n[2], turnDeg: n[3], pivot: first.pivot }) }}>
      {[t('x, metres'), t('y, metres'), t('Height, metres'), t('Turn to the left, degrees')].map((l, i) => <label key={l} className="text-[12.5px] text-[var(--text-dim)] flex flex-col justify-end gap-1">{l}<input inputMode="text" className={inputClass} value={v[i]} onChange={(e) => set(v.map((x, k) => (k === i ? e.target.value : x)))} /></label>)}
      <div className="col-span-full flex flex-wrap gap-2"><Primary type="submit" disabled={!good} className="!h-[44px] sm:!h-[34px]">{t('Put it there')}</Primary><Quiet className="!h-[44px] sm:!h-[34px]" onClick={onLeave}>{t('Leave it')}</Quiet></div>
    </form>
  )
}
