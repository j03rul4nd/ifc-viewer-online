// ─── UndergroundView ──────────────────────────────────────────────────────────
// The few things on screen while somebody is under the street: how deep one is
// (a rule with the floors on it, to step through), the names of what is seen,
// and a card for the train or the station that was pressed.
//
// The depths of a station are worked out, never mapped, and the rule says so. A
// model of the user's own has real ones, and the rule says that instead.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { useGeoStore } from '../../stores/geoStore'
import { useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { trainModeOf, trainSource } from '../../lib/trains/train-feed'
import type { UnderLabel, UnderPick, UnderState, UnderView } from '../../lib/geo/underworld/under-view'
import { useGeoCtl } from './useGeoController'
import { IconClose } from './icons'

const minus = (n: number): string => String(n).replace('-', '\u2212')
/** Where one floor is written B1F, the others are too; elsewhere the number of the level. */
const floorName = (l: { level: number; floor?: string }, all: ReadonlyArray<{ floor?: string }>): string => l.floor ?? (Number.isInteger(l.level) && l.level < 0 && all.some((x) => /^B\d+F$/.test(x.floor ?? '')) ? `B${-l.level}F` : minus(l.level))
const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
/** A mouse press must not keep the arrow keys from the scene; a key press keeps its focus. */
const letGo = (e: React.MouseEvent<HTMLElement>): void => { if (e.detail > 0) e.currentTarget.blur() }

/** The view below the street and what it says of itself; null until somebody has gone down. */
function useUnderView(): { view: UnderView | null; state: UnderState | null } {
  const { getGeo } = useGeoCtl()
  const [view, setView] = useState<UnderView | null>(null), [state, setState] = useState<UnderState | null>(null)
  useEffect(() => {
    let over = false, off = (): void => {}
    void getGeo()?.then((geo) => {
      if (over) return
      geo.setUnderViewCallback((v) => { if (over) return; v.onChange(() => setState(v.state())); setView(v); setState(v.state()) })
      off = () => { geo.setUnderViewCallback(null); geo.underground()?.onChange(null) }
    })
    return () => { over = true; off() }
  }, [getGeo])
  return { view, state }
}

export default function UndergroundView() {
  const { view, state } = useUnderView()
  const on = useGeoStore((s) => s.subsurfaceMode === 'under' && s.mapMode === 'on')
  const { i18n } = useTranslation('geo')
  useEffect(() => { view?.setLanguage(i18n.language) }, [view, i18n.language])
  if (!on) return null
  return (
    <div data-under className="contents">
      {view && state && <Names view={view} pick={state.pick} />}
      <div className="absolute z-[22] left-3 top-3 max-md:left-2 max-md:top-16 bottom-10 max-md:bottom-[calc(var(--mobile-nav-clearance)+8px)] w-[232px] max-md:w-[calc(100%-16px)] flex flex-col justify-between gap-2 pointer-events-none">
        <DepthRule view={view} state={state} />
        {view && state?.pick && state.pick.kind !== 'line' && <Card key={state.pick.id} view={view} state={state} pick={state.pick} />}
      </div>
    </div>
  )
}

const panel = 'pointer-events-auto rounded-[12px] border border-[var(--under-line)] bg-[var(--under-panel)] backdrop-blur-[12px] text-[var(--under-text)] shadow-2xl'
const press = 'transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--under-accent)]'

interface Floor { key: number | 'street'; name: string; depthM: number; platform: boolean; model?: { name: string; y: number; nextY: number | null } }

function DepthRule({ view, state }: { view: UnderView | null; state: UnderState | null }) {
  const { t } = useTranslation('geo')
  const named = (s: string): string => view?.name(s).main ?? s
  const ctl = useGeoCtl()
  const { level, placement } = useGeoStore(useShallow((s) => ({ level: s.subsurfaceLevel, placement: s.placement })))
  const trains = useTwinDeviceStore((s) => trainModeOf(s.sources))
  const [storeys, setStoreys] = useState<Array<{ name: string; y: number }>>([])
  const own = !!state?.model && state.focus === null
  const viewer = ctl.viewerApiRef
  useEffect(() => {
    if (!own) { setStoreys([]); return }
    let over = false
    void viewer.current?.getStoreyLevels().then((l) => { if (!over) setStoreys([...l].sort((a, b) => a.y - b.y)) }).catch(() => {})
    return () => { over = true }
  }, [own, placement, viewer])

  const station = state?.stations.find((s) => s.id === state.focus) ?? null
  const top = view?.streetY() ?? null
  const floors: Floor[] = [{ key: 'street', name: t('under.street'), depthM: 0, platform: false }]
  if (own && top !== null) storeys.map((s, i) => ({ ...s, nextY: storeys[i + 1]?.y ?? null })).reverse().forEach((s, i) => { if (top - s.y > 1) floors.push({ key: i, name: s.name, depthM: top - s.y, platform: false, model: s }) })
  else station?.levels.forEach((l, i) => floors.push({ key: i, name: floorName(l, station.levels), depthM: l.depthM, platform: l.platform }))
  const chosen = own ? (level ? floors.find((f) => f.model?.y === level.y)?.key ?? null : state?.floor === 'street' ? 'street' : null) : state?.floor ?? null

  const choose = useCallback((f: Floor | null): void => {
    if (!view) return
    if (own) {
      const m = f?.model ?? null
      ctl.setSubsurfaceLevel(m)
      view.setFloor(f?.key === 'street' ? 'street' : null)
      if (m) view.toHeight(m.y); else if (f && top !== null) view.toHeight(top)
    } else view.setFloor(f?.key ?? null)
  }, [view, own, ctl, top])

  // Page up and page down step through the floors; Escape lets go of what is chosen, and then goes up.
  const live = useRef({ floors, chosen, choose, state })
  live.current = { floors, chosen, choose, state }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || typing(e.target)) return
      const l = live.current
      if (e.key === 'PageDown' || e.key === 'PageUp') {
        e.preventDefault()
        const at = l.floors.findIndex((f) => f.key === l.chosen), n = at < 0 ? (e.key === 'PageDown' ? 1 : 0) : at + (e.key === 'PageDown' ? 1 : -1)
        if (l.floors[n]) l.choose(l.floors[n])
      } else if (e.key === 'Escape' && view) {
        if (l.state?.pick) view.select(null)
        else if (l.state?.line !== null) view.setLine(null)
        else if (l.chosen !== null) l.choose(null)
        else ctl.setSubsurfaceMode('surface')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, ctl])

  const start = (mode: 'live' | 'simulated'): void => useTwinDeviceStore.getState().upsertSource(trainSource(mode, t(mode === 'live' ? 'trains.sourceLive' : 'trains.sourceSimulated')))
  // Those whose tunnels run along its platforms, and none where that is not known.
  const lines = (station ? station.lines : state?.stations.length ? [] : state?.lines.map((_, i) => i) ?? []).filter((i) => state?.lines[i])
  // Two stations of one name are told apart by a line of each.
  const option = (s: UnderState['stations'][number], i: number): string => {
    if (!s.name) return t('under.unnamed', { n: i + 1 })
    const n = view?.name(s.name), twin = state?.stations.some((q) => q !== s && q.name === s.name), line = state?.lines[s.lines[0]]?.name
    return `${n?.main ?? s.name}${n?.local ? ` ${n.local}` : ''}${twin && line ? ` (${named(line)})` : ''}`
  }

  // Places on the rule go by depth, but never so close that two names touch.
  const deepest = Math.max(1, ...floors.map((f) => f.depthM)), gap = 27, tall = Math.min(250, Math.max(deepest * 7, (floors.length - 1) * gap))
  const at: number[] = []
  floors.forEach((f, i) => { at.push(Math.max((f.depthM / deepest) * tall, i ? at[i - 1] + gap : 0)) })

  if (!state?.ready) return <p role="status" className={`${panel} self-start px-3 py-2 text-[12px]`}>{t('under.wait')}</p>
  if (state.empty) return <p role="status" className={`${panel} px-3 py-2 text-[12px] leading-snug`}>{t('under.empty')}</p>
  return (
    <section aria-label={t('under.depths')} className={`${panel} px-3 pt-2.5 pb-2.5 max-md:w-[184px] min-h-0 overflow-y-auto`}>
      {state.stations.length > 0 && (
        <select
          aria-label={t('under.station')} value={state.focus ?? ''}
          onChange={(e) => { if (e.target.value) { ctl.setSubsurfaceLevel(null); view?.flyTo({ kind: 'station', id: e.target.value }) } else view?.home() }}
          className={`w-full truncate bg-transparent text-[14px] font-semibold leading-tight py-0.5 cursor-pointer [&>option]:text-[var(--under-ink)] ${press}`}
        >
          {state.model && <option value="">{t('under.model')}</option>}
          {state.stations.map((s, i) => <option key={s.id} value={s.id}>{option(s, i)}</option>)}
        </select>
      )}
      <div className="relative mt-2" style={{ height: (at[at.length - 1] ?? 0) + 26 }}>
        <span aria-hidden className="absolute left-[7px] top-[13px] w-px bg-[var(--under-line)]" style={{ height: at[at.length - 1] ?? 0 }} />
        {floors.map((f, i) => {
          const active = chosen === f.key, faded = chosen !== null && !active
          return (
            <button
              key={f.key} type="button" aria-pressed={active}
              onClick={(e) => { choose(active ? null : f); letGo(e) }}
              className={`absolute left-0 right-0 h-[26px] flex items-center gap-2 rounded-[7px] text-left ${press} ${active ? 'bg-[var(--under-tint)]' : 'hover:bg-[var(--under-tint-soft)]'} ${faded ? 'opacity-55' : ''}`}
              style={{ top: at[i] }}
            >
              <span aria-hidden className={`shrink-0 ml-[3px] w-[9px] h-[9px] rounded-full border ${active || f.platform ? 'bg-[var(--under-warm)] border-[var(--under-warm)]' : 'bg-[var(--under-ink)] border-[var(--under-accent)]'}`} />
              <span className="truncate text-[12.5px] font-medium">{f.name}</span>
              {f.platform && <span className="truncate text-[11px] text-[var(--under-text-soft)]">{t('under.platforms')}</span>}
              <span className="ml-auto pr-1.5 shrink-0 text-[12px] tabular-nums text-[var(--under-text-soft)]">{f.depthM === 0 ? '0 m' : `${f.model ? '' : '\u2248 '}${Math.round(f.depthM)} m`}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-1 text-[10.5px] leading-snug text-[var(--under-text-dim)]">{t(own ? 'under.fromModel' : 'under.estimated')}</p>
      {lines.length > 0 && (
        <div role="group" aria-label={t('under.lines')} className="mt-2 pt-2 border-t border-[var(--under-line)] flex flex-col gap-0.5 max-h-[112px] overflow-y-auto">
          {lines.map((i) => (
            <button key={i} type="button" aria-pressed={state.line === i} onClick={(e) => { view?.setLine(state.line === i ? null : i); letGo(e) }}
              className={`flex items-center gap-2 h-[22px] max-md:h-[30px] px-1 rounded-[6px] text-left text-[11.5px] ${press} ${state.line === i ? 'bg-[var(--under-tint)]' : 'hover:bg-[var(--under-tint-soft)]'} ${state.line !== null && state.line !== i ? 'opacity-55' : ''}`}>
              <span aria-hidden className="shrink-0 w-4 h-[5px] rounded-full" style={{ background: state.lines[i].css }} />
              <span className="truncate" title={state.lines[i].name}>{named(state.lines[i].name)}</span>
            </button>
          ))}
        </div>
      )}
      {trains === 'off' && (
        <button type="button" onClick={(e) => { start('simulated'); letGo(e) }}
          className={`mt-2 w-full h-7 max-md:h-9 rounded-[7px] bg-[var(--under-tint)] hover:bg-[var(--under-tint-strong)] text-[11.5px] font-medium ${press}`}>
          {t('under.runTrains')}
        </button>
      )}
    </section>
  )
}

/** A feed that is this old is not live: a recording, or one that stopped. */
const OLD_MS = 120_000

function Card({ view, state, pick }: { view: UnderView; state: UnderState; pick: Exclude<UnderPick, { kind: 'line' }> }) {
  const { t } = useTranslation('geo')
  const mode = useTwinDeviceStore((s) => trainModeOf(s.sources))
  const [, tick] = useState(0)
  useEffect(() => { if (pick.kind !== 'train') return; const id = window.setInterval(() => tick((n) => n + 1), 500); return () => window.clearInterval(id) }, [pick.kind])
  const close = (
    <button type="button" aria-label={t('panel.close')} title={t('panel.close')} onClick={() => view.select(null)} className={`-mr-1 ml-auto shrink-0 p-1.5 max-md:p-2.5 rounded-[7px] hover:bg-[var(--under-tint-soft)] ${press}`}><IconClose size={10} /></button>
  )
  const act = `h-8 max-md:h-10 px-3 rounded-[8px] text-[12px] font-semibold bg-[var(--under-text)] text-[var(--under-ink)] hover:bg-[var(--under-text-soft)] ${press}`
  if (pick.kind === 'train') {
    const tr = view.train(pick.id)
    if (!tr) return <section role="status" className={`${panel} px-3 py-2.5 flex items-center gap-2 text-[12px]`}>{t('under.trainGone')}{close}</section>
    const old = mode === 'live' && Date.now() - tr.answerAt > OLD_MS
    const following = state.following === pick.id
    return (
      <section aria-label={t('under.train')} data-testid="under-train" className={`${panel} px-3 py-2.5`}>
        <div className="flex items-start gap-2">
          <span aria-hidden className="mt-[6px] shrink-0 w-4 h-[6px] rounded-full" style={{ background: tr.colour ?? 'var(--under-text-dim)' }} />
          <h3 className="min-w-0 text-[13.5px] font-semibold leading-snug break-words">{view.name(tr.line).main}</h3>{close}
        </div>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12px]">
          <dt className="text-[var(--under-text-dim)]">{t(tr.standing ? 'under.at' : 'under.next')}</dt><dd className="font-medium break-words">{tr.stop ? view.name(tr.stop).main : t('under.offMap')}</dd>
          <dt className="text-[var(--under-text-dim)]">{t('under.number')}</dt><dd className="tabular-nums">{tr.number}</dd>
          {tr.depthM > 2 && <><dt className="text-[var(--under-text-dim)]">{t('under.rails')}</dt><dd className="tabular-nums">{t('under.below', { m: Math.round(tr.depthM) })}</dd></>}
        </dl>
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--under-text-soft)]">
          <strong className="font-semibold text-[var(--under-mark)]">{t(mode === 'simulated' ? 'under.simulated' : old ? 'under.recorded' : 'under.live')}</strong>{' '}
          {mode === 'simulated' ? null : t(tr.guess ? 'under.guess' : tr.reported ? 'under.reported' : 'under.between')}
        </p>
        <button type="button" aria-pressed={following} className={`${act} mt-2 w-full`} onClick={(e) => { view.follow(following ? null : pick.id); letGo(e) }}>{t(following ? 'under.stop' : 'under.follow')}</button>
      </section>
    )
  }
  const s = view.station(pick.id)
  if (!s) return null
  const decks = s.levels.filter((l) => l.platform)
  return (
    <section aria-label={t('under.station')} data-testid="under-station" className={`${panel} px-3 py-2.5`}>
      <div className="flex items-start gap-2"><h3 className="min-w-0 text-[14px] font-semibold leading-snug break-words">{s.name ? view.name(s.name).main : t('under.station')}{s.name && view.name(s.name).local && <span className="ml-1.5 font-normal text-[var(--under-text-soft)]">{view.name(s.name).local}</span>}</h3>{close}</div>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12px]">
        {decks.map((l) => (
          <div key={l.level} className="contents"><dt className="text-[var(--under-text-dim)]">{t('under.platforms')} {floorName(l, s.levels)}</dt><dd className="tabular-nums">{t('under.below', { m: Math.round(l.depthM) })}</dd></div>
        ))}
        {decks.length > 0 && <><dt className="text-[var(--under-text-dim)]">{t('under.rails')}</dt><dd className="tabular-nums">{t('under.below', { m: Math.round(Math.max(...decks.map((l) => l.depthM)) + 1) })}</dd></>}
      </dl>
      <p className="mt-1.5 text-[11px] leading-snug text-[var(--under-text-soft)]">{t('under.estimated')}</p>
      <button type="button" className={`${act} mt-2 w-full`} onClick={(e) => { view.flyTo(pick); letGo(e) }}>{t('under.go')}</button>
    </section>
  )
}

const LOOK: Record<UnderLabel['kind'], string> = {
  station: 'pointer-events-auto cursor-pointer px-2.5 py-1 rounded-[8px] bg-[var(--under-text)] text-[var(--under-ink)] text-[12.5px] font-semibold shadow-lg',
  train: 'pointer-events-auto cursor-pointer px-2 py-[3px] rounded-full bg-[var(--under-panel)] text-[var(--under-text)] text-[11.5px] font-medium border',
  street: 'text-[var(--under-text-dim)] text-[11px] tracking-[0.02em] [text-shadow:0_0_4px_var(--under-ink),0_0_4px_var(--under-ink)]',
  exit: 'px-1.5 py-px rounded-[4px] bg-[var(--under-exit)] text-[var(--under-text)] text-[10.5px] font-semibold',
}

/** Names over what they name, moved by hand on every frame: React would be asked sixty times a second. */
function Names({ view, pick }: { view: UnderView; pick: UnderPick | null }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    if (!el) return
    const shown = new Map<string, HTMLElement>()
    let frame = 0
    const draw = (): void => {
      frame = requestAnimationFrame(draw)
      const want = view.labels(el.clientWidth, el.clientHeight), keep = new Set(want.map((l) => l.id))
      for (const [id, n] of shown) if (!keep.has(id)) { n.remove(); shown.delete(id) }
      for (const l of want) {
        let n = shown.get(l.id)
        if (!n) {
          n = document.createElement('div')
          n.className = `absolute left-0 top-0 whitespace-nowrap leading-tight will-change-transform ${LOOK[l.kind]}`
          if (l.kind === 'station' || l.kind === 'train') n.addEventListener('click', () => view.select({ kind: l.kind as 'station' | 'train', id: l.id.slice(1) }))
          shown.set(l.id, n); el.append(n)
        }
        const text = l.kind === 'train' ? `${l.sub}${l.sub ? ' ' : ''}${l.text}` : [l.text, l.local, l.sub].filter(Boolean).join('  ')
        if (n.textContent !== text) n.textContent = text
        if (l.colour) n.style.borderColor = l.colour
        n.style.opacity = String(Math.min(1, 0.35 + l.near * 1.1))
        n.style.zIndex = l.kind === 'station' ? '3' : l.kind === 'train' ? '2' : '1'
        n.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-50%)`
      }
    }
    draw()
    return () => { cancelAnimationFrame(frame); for (const n of shown.values()) n.remove() }
  }, [view])
  return <div ref={host} aria-hidden data-picked={pick?.kind} className="absolute inset-0 z-[7] overflow-hidden pointer-events-none" />
}

