// All the photos on a map, as the album of a phone shows them: pictures that
// gather going out and part going in. Pressing a group shows its photos;
// pressing one, the photo, and from it the model and the version of that day.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Box, ChevronLeft, ChevronRight, ImageOff, Maximize2, Minus, Plus, X } from 'lucide-react'
import { linksOf } from '../../../../../lib/evidence/facts'
import { spotsOf, spotKey, type Spot, type Spots } from '../../../../../lib/evidence/photo-spots'
import { ANY_PLACE, usePlacesTurn } from '../../../../../lib/evidence/rows'
import { setAt } from '../../../../../lib/evidence/sets'
import { nationalProvidersAt } from '../../../../../lib/geo/national-providers'
import { newest } from '../../../../../lib/workspace/projects/lines'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { togetherUrl } from '../../../../../lib/workspace/together-url'
import { wsLocale } from '../../../i18n'
import { inputClass, Primary, Quiet, Skeleton } from '../../../ui'
import { openWorkspace } from '../../MyChecklist'
import { roundPath } from '../../round/view'
import { useSceneTheme } from '../../round/viewer/scene'
import { sitePath } from '../path'
import Thumb, { usePicture } from '../Thumb'
import { shortText, sourceText } from '../words'
import PhotoMap, { type MapHand } from './PhotoMap'
import { useMapWords } from './strings'
import { allowStreets, streetsAllowed } from '../streets-ok'
import { wayText } from './way'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]'
const card = 'rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_2px_10px_var(--shadow-color,rgba(0,0,0,.12))]' // theme-allow-color: a soft shadow over the map, in both themes
const icon = `w-11 h-11 sm:w-9 sm:h-9 grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`

/** The versions that a photo belongs with: the one somebody linked it to, or the ones that counted that day. */
export function versionsFor(project: Project | undefined, s: Spot): { list: Delivery[]; how: 'linked' | 'day' | 'today' } {
  if (!project) return { list: [], how: 'today' }
  const linked = linksOf(s.p).flatMap((l) => (l.value.to === 'version' ? project.deliveries.find((d) => d.id === l.value.id) ?? [] : []))
  if (linked.length) return { list: linked, how: 'linked' }
  const day = s.when?.value.slice(0, 10), then = day ? setAt(project, day).flatMap((x) => x.d ?? []) : []
  return then.length ? { list: then, how: 'day' } : { list: newest(project), how: 'today' }
}

/** By months, the newest first; the ones without a date at the end. By days, a group of a whole works would be rows of one photo. */
export function byMonth(spots: readonly Spot[]): Array<{ month: string | null; list: Spot[] }> {
  const out = new Map<string | null, Spot[]>()
  for (const s of spots) { const d = s.when?.value.slice(0, 7) ?? null; const l = out.get(d); if (l) l.push(s); else out.set(d, [s]) }
  return [...out].map(([month, list]) => ({ month, list })).sort((a, b) => (a.month === b.month ? 0 : a.month === null ? 1 : b.month === null ? -1 : a.month > b.month ? -1 : 1))
}

const monthText = (m: string, lang: string): string => { const s = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`)); return s.charAt(0).toLocaleUpperCase(lang) + s.slice(1) }

function PhotoCard({ s, project, prev, next, onGo, onBack }: { s: Spot; project: Project | undefined; prev: string | null; next: string | null; onGo: (key: string) => void; /** Null: it came alone. */ onBack: (() => void) | null }) {
  const { t } = useMapWords(), lang = wsLocale(), url = usePicture(s.p.id, 'work'), { list, how } = versionsFor(project, s)
  const photo = (): void => openWorkspace(`${sitePath(s.projectId)}?photo=${encodeURIComponent(s.p.id)}`)
  return (
    <article data-testid="photo-map-photo" className="flex flex-col min-h-0">
      <div className="flex items-center gap-1 px-2 pt-2">
        {onBack && <button type="button" className={icon} onClick={onBack} aria-label={t('Back to the photos')}><ArrowLeft size={18} aria-hidden /></button>}
        <h2 className={`flex-1 min-w-0 text-[16px] font-semibold truncate ${onBack ? '' : 'pl-3'}`}>{s.when ? shortText(s.when.value, lang) : t('No date')}</h2>
        {(prev || next) && <><button type="button" className={icon} disabled={!prev} onClick={() => prev && onGo(prev)} aria-label={t('Photo before')}><ChevronLeft size={18} aria-hidden /></button>
          <button type="button" className={icon} disabled={!next} onClick={() => next && onGo(next)} aria-label={t('Photo after')}><ChevronRight size={18} aria-hidden /></button></>}
      </div>
      <div className="overflow-y-auto overscroll-contain px-4 pb-4">
        {/* The photo keeps its own shape: the box takes it, and nothing is cut. */}
        <button type="button" onClick={photo} aria-label={t('Open the photo')} className={`mt-2 block w-full rounded-[10px] overflow-hidden bg-[var(--surface-2)] ${ring}`}>
          {url ? <img src={url} alt={s.p.name} className="block w-full h-auto max-h-[46dvh] object-contain" /> : <span className="grid place-items-center aspect-[4/3] text-[var(--text-faint)]">{url === false && <ImageOff size={20} aria-hidden />}</span>}
        </button>
        <p className="mt-3 text-[15px] font-medium [overflow-wrap:anywhere]">{project?.name}</p>
        <p className="mt-0.5 text-[13.5px] leading-snug text-[var(--text-dim)]">{sourceText({ ...s.where, value: null }, t, lang)}{s.look && ` · ${wayText(t, s.look.value)}`}</p>
        <div className="mt-4 grid gap-2">
          <Primary className="!h-[44px] w-full" onClick={photo}>{t('Open the photo')}</Primary>
          {list.length > 0 && <a data-testid="photo-map-3d" href={togetherUrl(s.projectId, list.map((d) => `@${d.id}`), undefined, lang)} className={`inline-flex items-center justify-center gap-2 h-[44px] w-full rounded-[8px] border border-[var(--border-control)] text-[14px] font-medium hover:bg-[var(--surface-2)] ${ring}`}><Box size={16} aria-hidden />{how === 'today' ? t('Open the model of today in 3D') : t('Open the model of that day in 3D')}</a>}
        </div>
        {list.length > 0 && !(how === 'today' && !s.when) && <div className="mt-5 border-t border-[var(--border)] pt-3">
          <h3 className="text-[13px] text-[var(--text-dim)]">{how === 'linked' ? t('Version it was linked to') : how === 'day' ? t('Versions of that day') : t('No version had come yet by that day')}</h3>
          {how !== 'today' && <ul className="mt-1">{list.map((d) => <li key={d.id}><button type="button" data-testid="photo-map-version" onClick={() => openWorkspace(roundPath(s.projectId, d.id))} className={`flex w-full items-center gap-3 min-h-[44px] text-left text-[14.5px] rounded-[6px] hover:underline ${ring}`}><span className="shrink-0 font-medium tabular-nums">{d.label}</span><span className="min-w-0 truncate text-[var(--text-dim)]">{d.fileName}</span><ChevronRight size={16} aria-hidden className="ml-auto shrink-0 text-[var(--text-faint)]" /></button></li>)}</ul>}
        </div>}
      </div>
    </article>
  )
}

/** What is left of the window under it and to its right: the map takes it all, and the page never moves. */
function useRest(): [React.RefObject<HTMLElement>, React.CSSProperties] {
  const ref = useRef<HTMLElement>(null), [css, set] = useState<React.CSSProperties>({ height: 'calc(100dvh - 48px)' })
  useLayoutEffect(() => {
    const el = ref.current, home = el?.parentElement; if (!el || !home) return
    const see = (): void => {
      const b = home.getBoundingClientRect(), pad = getComputedStyle(home), top = el.getBoundingClientRect().top + scrollY, wide = innerWidth >= 768, bar = wide ? 0 : 60
      const height = Math.max(400, innerHeight - top - bar), marginRight = -Math.max(0, document.documentElement.clientWidth - b.right + parseFloat(pad.paddingRight))
      set((c) => (c.height === height && c.marginRight === marginRight ? c : { height, marginRight }))
    }
    see(); const o = new ResizeObserver(see); o.observe(home); o.observe(document.documentElement); addEventListener('resize', see)
    return () => { o.disconnect(); removeEventListener('resize', see) }
  }, [])
  return [ref, css]
}

export default function PhotoMapPage({ projects }: { projects: readonly Project[] }) {
  const [root, rest] = useRest(), { t, many } = useMapWords(), lang = wsLocale(), dark = useSceneTheme() === 'dark', turn = usePlacesTurn(ANY_PLACE)
  const [asked] = useState(() => new URLSearchParams(location.search)), [of, setOf] = useState(asked.get('project') ?? '')
  const [got, setGot] = useState<Spots | null>(null), [group, setGroup] = useState<string[] | null>(null), [one, setOne] = useState<string | null>(asked.get('photo') && of ? spotKey(of, asked.get('photo')!) : null)
  const [streets, setStreets] = useState<boolean | null>(() => (streetsAllowed() ? true : null)), [air, setAir] = useState(false), [at, setAt] = useState<{ lat: number; lon: number } | null>(null), hand = useRef<MapHand | null>(null)
  const ids = projects.map((p) => p.id).join()
  useEffect(() => { let on = true; void spotsOf(projects).then((s) => { if (on) setGot(s) }); return () => { on = false } }, [ids, turn]) // eslint-disable-line react-hooks/exhaustive-deps
  const spots = useMemo(() => (got?.spots ?? []).filter((s) => !of || s.projectId === of), [got, of]), by = useMemo(() => new Map(spots.map((s) => [s.key, s])), [spots]), chosen = one ? by.get(one) ?? null : null
  const lost = [...(got?.nowhere ?? [])].filter(([id]) => !of || id === of), nLost = lost.reduce((n, [, k]) => n + k, 0)
  const withPhotos = useMemo(() => { const has = new Set([...(got?.spots.map((s) => s.projectId) ?? []), ...(got?.nowhere.keys() ?? [])]); return projects.filter((p) => has.has(p.id)) }, [got, projects])
  // The address says which one is open, so that going back from it comes back to it.
  useEffect(() => { const q = new URLSearchParams(location.search); for (const [k, v] of [['project', chosen?.projectId ?? of], ['photo', chosen?.p.id]] as const) if (v) q.set(k, v); else q.delete(k); const s = q.toString(); history.replaceState(history.state, '', `${location.pathname}${s ? `?${s}` : ''}`) }, [chosen, of])

  const nameOf = useCallback((keys: readonly string[]): string => { const when = by.get(keys[0])?.when; const photos = many('{{n}} photo/{{n}} photos', keys.length); return when ? t('{{photos}}, the newest of {{day}}', { photos, day: shortText(when.value, lang) }) : photos }, [by, t, many, lang])
  const press = useCallback((keys: string[]): void => { if (keys.length === 1) { setGroup(null); setOne(keys[0]) } else { setGroup(keys); setOne(null) } }, [])
  const close = (): void => { setGroup(null); setOne(null) }
  useEffect(() => { if (!group && !one) return; const on = (e: KeyboardEvent): void => { if (e.key !== 'Escape') return; if (one && group) setOne(null); else { setGroup(null); setOne(null) } }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [group, one])

  const photoGround = useMemo(() => (at ? nationalProvidersAt(at.lon, at.lat).find((p) => p.kind === 'satellite') ?? null : null), [at])
  const allow = (yes: boolean): void => { setStreets(yes); if (yes) allowStreets() }
  const list = useMemo(() => (group ?? []).flatMap((k) => by.get(k) ?? []), [group, by]), around = group && one ? group.indexOf(one) : -1, months = useMemo(() => byMonth(list), [list]), [same, setSame] = useState(false)
  useEffect(() => { setSame(false) }, [group])
  const open = !!chosen || list.length > 0

  return (
    <section ref={root} style={rest} aria-label={t('Photos on the map')} className="-ml-4 sm:-ml-6 -mt-5 -mb-[calc(76px+env(safe-area-inset-bottom))] md:-mb-8 flex relative overflow-hidden md:border-l border-[var(--border)]">
      <div className="relative flex-1 min-w-0">
        <PhotoMap spots={spots} lit={one ? [one] : group} chosen={chosen} ground={!streets ? null : air && photoGround ? photoGround.id : 'vt-standard'} dark={dark} nameOf={nameOf} onPress={press} hand={hand} onMove={setAt} />
        <div className="absolute left-3 top-3 right-3 z-[1000] flex flex-wrap items-start justify-between gap-2 pointer-events-none [&>*]:pointer-events-auto">
          <div className={`${card} flex items-center gap-1 pl-1 pr-3 max-w-full`}>
            <button type="button" className={icon} onClick={() => openWorkspace(of ? sitePath(of) : 'projects')} aria-label={of ? t('Photos of the site') : t('All the projects')}><ArrowLeft size={18} aria-hidden /></button>
            <div className="min-w-0 py-1.5"><h1 className={`text-[15px] leading-tight font-semibold truncate ${withPhotos.length > 1 ? 'max-sm:sr-only' : ''}`}>{t('Photos on the map')}</h1><p role="status" className="text-[13px] leading-tight text-[var(--text-dim)] tabular-nums">{got ? many('{{n}} photo/{{n}} photos', spots.length) : ' '}</p></div>
            {withPhotos.length > 1 && <select aria-label={t('Project')} value={of} onChange={(e) => { close(); setOf(e.target.value) }} className={`${inputClass} !w-auto min-w-0 max-w-[190px] ml-2`}><option value="">{t('All the projects')}</option>{withPhotos.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          </div>
          {streets && photoGround && <div role="radiogroup" aria-label={t('What is under the photos')} className={`${card} flex p-1`}>{([[false, t('Map')], [true, t('Aerial photo')]] as const).map(([v, label]) => <button key={label} type="button" role="radio" aria-checked={air === v} onClick={() => setAir(v)} className={`h-[36px] sm:h-[30px] px-3 rounded-[8px] text-[13.5px] ${air === v ? 'bg-[var(--chosen,var(--surface-2))] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'} ${ring}`}>{label}</button>)}</div>}
        </div>
        <div className={`absolute right-3 bottom-8 z-[1000] ${card} flex flex-col p-0.5`}>
          <button type="button" className={icon} onClick={() => hand.current?.zoom(1)} aria-label={t('Zoom in')}><Plus size={18} aria-hidden /></button>
          <button type="button" className={icon} onClick={() => hand.current?.zoom(-1)} aria-label={t('Zoom out')}><Minus size={18} aria-hidden /></button>
          <button type="button" className={icon} onClick={() => hand.current?.all()} aria-label={t('See all of them')}><Maximize2 size={16} aria-hidden /></button>
        </div>
        {!got ? <div className={`absolute left-1/2 top-1/2 z-[1000] w-[260px] -translate-x-1/2 -translate-y-1/2 px-5 py-4 ${card}`}><Skeleton rows={2} /></div>
          : !spots.length ? <div className={`absolute left-1/2 top-1/2 z-[1000] w-[min(92%,400px)] -translate-x-1/2 -translate-y-1/2 px-6 py-5 text-center ${card}`}><h2 className="text-[16px] font-semibold">{t('No photo here says where it was taken')}</h2><p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-dim)]">{t('Photos taken with a phone usually keep their place. Add some to a project and they appear here.')}</p>{lost.length > 0 && <Primary className="mt-4 !h-[44px]" onClick={() => openWorkspace(sitePath(lost[0][0]))}>{t('Put on the plan')}</Primary>}</div>
            : streets === null ? <div role="group" aria-labelledby="photo-map-ask" className={`absolute left-3 bottom-8 z-[1000] w-[min(calc(100%-84px),340px)] px-4 py-3.5 ${card}`}><h2 id="photo-map-ask" className="text-[15px] font-semibold">{t('Draw the streets under your photos?')}</h2><p className="mt-1 text-[13.5px] leading-snug text-[var(--text-dim)]">{t('Whoever gives the map sees which area you look at. Your photos do not leave this browser.')}</p><div className="mt-3 flex gap-2"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => allow(true)}>{t('Draw them')}</Primary><Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => allow(false)}>{t('Not now')}</Quiet></div></div>
              : nLost > 0 && <div className={`absolute left-3 bottom-8 z-[1000] flex items-center gap-2 pl-3.5 pr-1.5 min-h-[44px] sm:min-h-[36px] max-w-[calc(100%-84px)] text-[13.5px] ${card}`}><span className="min-w-0">{many('{{n}} photo does not say where it was taken/{{n}} photos do not say where they were taken', nLost)}</span><button type="button" onClick={() => openWorkspace(sitePath(lost[0][0]))} className={`shrink-0 min-h-[36px] px-2 text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('Put on the plan')}</button></div>}
      </div>
      {open && <aside data-testid="photo-map-panel" className="absolute inset-x-0 bottom-0 z-[1100] max-h-[62%] rounded-t-[16px] border-t md:static md:z-auto md:w-[380px] md:max-h-none md:rounded-none md:border-t-0 md:border-l border-[var(--border)] bg-[var(--surface)] flex flex-col min-h-0 shrink-0">
        {!(chosen && group) && <button type="button" onClick={close} aria-label={t('Close')} className={`${icon} absolute right-2 top-2 z-[1]`}><X size={18} aria-hidden /></button>}
        {chosen ? <PhotoCard key={chosen.key} s={chosen} project={projects.find((p) => p.id === chosen.projectId)} prev={around > 0 ? group![around - 1] : null} next={around >= 0 && around < group!.length - 1 ? group![around + 1] : null} onGo={setOne} onBack={around >= 0 ? () => setOne(null) : null} />
          : <>
            <div className="px-4 pt-3.5 pr-14"><h2 className="text-[17px] font-semibold">{many('{{n}} photo/{{n}} photos', list.length)}</h2>
              {same ? <p role="status" className="min-h-[36px] text-[13.5px] text-[var(--text-dim)] flex items-center">{t('All of them were taken in the same place.')}</p> : <button type="button" onClick={() => setSame(!hand.current?.open(group!))} className={`min-h-[44px] sm:min-h-[36px] text-[14px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('Part them on the map')}</button>}</div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">{months.map(({ month, list: l }) => <section key={month ?? '-'} className="mt-3"><h3 className="mb-1.5 text-[13.5px] text-[var(--text-dim)]">{month ? monthText(month, lang) : t('No date')}</h3>
              <ul className="grid grid-cols-4 md:grid-cols-3 gap-1">{l.map((s) => <li key={s.key} className="aspect-square"><button type="button" data-testid="photo-map-thumb" onClick={() => setOne(s.key)} aria-label={`${s.when ? shortText(s.when.value, lang) : t('No date')} · ${s.p.name}`} className={`block w-full h-full overflow-hidden rounded-[6px] ${ring}`}><Thumb id={s.p.id} alt="" turn={0} /></button></li>)}</ul></section>)}</div>
          </>}
      </aside>}
    </section>
  )
}
