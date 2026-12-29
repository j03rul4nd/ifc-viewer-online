// ─── The service of covers ────────────────────────────────────────────────────
// A screen says what it wants to show and is told when there is something. Here
// it is looked for in what is kept, put in the queue, made and kept. Heavy parts
// (the set, the readers) are only brought when a picture has to be made.

import type { Picture } from './store'
import { getPicture, onView, putPicture, tellView, viewOf } from './store'
import type { V3, View } from './camera'
import type { Spot } from './spots'
import type { CdeFile } from '../workspace/cde/model'
import { keyOf, type KeyParts } from './keys'
import { CLIP } from './motion'
import { allowed, type Machine } from './plan'
import { ASKED, BIG, createQueue, held, LATER, SEEN, SOON, type Rank, type Turn } from './queue'
import { nameOf, recipeOf, type CoverOf, type Recipe, type Why } from './recipes'
import type { Shot } from './shoot'
import type { Theme } from './studio'

export type { CoverOf, Why } from './recipes'
export const PHOTO = { width: 960, height: 600 }
const MOST_CLIP = 700_000
/** Bigger than this, it is not read while files are being checked. */
const BESIDE = 20 * 1024 * 1024

export type State = { is: 'looking' } | { is: 'waiting' } | { is: 'none'; why: Why } | { is: 'here'; picture: Picture; subject: string }
export interface Watch { stop: () => void; /** The pointer is on it: before the others. */ ask: () => void }

export const machine = (): Machine => {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }, m = (q: string): boolean => { try { return matchMedia(q).matches } catch { return false } }
  return { memory: n.deviceMemory, touch: m('(pointer: coarse)') && !m('(any-pointer: fine)'), saving: !!n.connection?.saveData || m('(prefers-reduced-motion: reduce)'), slow }
}
let slow = false
/** Bytes of models that stay read: a file, its elements and its project are then one reading. */
const room = (): number => ((machine().memory ?? 4) >= 8 ? 420e6 : 120e6)
const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
/** With a model open, the graphics card is the person's. */
const busy = (): boolean => typeof document !== 'undefined' && [...document.querySelectorAll('iframe')].some((f) => f.offsetWidth > 320 && f.getBoundingClientRect().left > -f.offsetWidth)
async function rest(rank: Rank, best: () => Rank | undefined = () => rank): Promise<void> {
  await wait(rank === ASKED ? 0 : rank === BIG ? 30 : 120)
  if (rank !== ASKED) { while (busy()) { await wait(250); if (best() === ASKED) return } await new Promise<void>((r) => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: rank === BIG ? 400 : 2500 }); else setTimeout(r, 60) }) }
}
export const queue = createQueue(rest)

/** ms */
const LEFT = 2500
interface Live { /** A long one. */ dear?: boolean; big: boolean; subs: Set<(s: State) => void>; now: State; turn?: Turn; asked: boolean; off?: () => void }
const live = new Map<string, Live>()
/** Of this visit: what could not be made is not tried again and again. */
const failed = new Map<string, Why>()
const tell = (l: Live, s: State): void => { l.now = s; for (const f of [...l.subs]) f(s) }

/** What is known of a cover, now and as it changes. */
export function watch(of: CoverOf, theme: Theme, onState: (s: State) => void, big = false): Watch {
  const name = `${nameOf(of)}|${theme}`
  let l = live.get(name)
  if (l) { l.subs.add(onState); onState(l.now); if (big) l.big = true } else { l = { subs: new Set([onState]), now: { is: 'looking' }, asked: false, big }; live.set(name, l); onState(l.now); void make(of, theme, name, l) }
  const mine = l
  return {
    ask: () => { mine.asked = true; mine.turn?.hurry(ASKED) },
    // It may have left the screen for a moment. After it, a long reading that nobody waits for does not keep the others waiting.
    stop: () => { mine.subs.delete(onState); if (!mine.subs.size) setTimeout(() => { if (mine.subs.size || live.get(name) !== mine) return; live.delete(name); mine.turn?.leave(mine.dear); mine.off?.() }, LEFT) },
  }
}

/** The same picture has the same name, whoever asks for it. */
export const partsOf = (r: Recipe, theme: Theme, view: View | null): KeyParts => ({ kind: r.kind, prints: r.prints, focus: JSON.stringify([r.job, r.left]).replace(/"models":\[\{"key":"[^"]*"\}\],?/, ''), theme, ...(view ? { view: JSON.stringify(view) } : {}) })
const nameIt = (r: Recipe, theme: Theme, view: View | null): string => keyOf(partsOf(r, theme, view))

/** The names that its picture can have, as it is seen today: with light and with dark. */
export async function keptKeys(of: CoverOf): Promise<string[]> { const r = await recipeOf(of); if ('none' in r) return []; const view = await viewOf(r.subject); return (['light', 'dark'] as const).map((t) => nameIt(r, t, view)) }
/** The one that is already made, for a paper or a folder. Null: there is none, and none is made. */
export async function keptPicture(of: CoverOf): Promise<Picture | null> { for (const key of await keptKeys(of)) { const p = await getPicture(key); if (p) return p } return null }

/** The picture of a very big file, taken in the viewer where a person opened it. It serves for both themes. */
export async function keepOpened(file: CdeFile, image: Blob): Promise<void> {
  const { localCdeStore } = await import('../workspace/cde/store'), { isBlankImage } = await import('../workspace/cde/render-frame'), r = await recipeOf({ kind: 'file', store: localCdeStore, file }); if ('none' in r || await isBlankImage(image)) return
  for (const theme of ['light', 'dark'] as const) { const key = nameIt(r, theme, null); if (!(await getPicture(key))) await putPicture({ key, image, noClip: true, w: 0, h: 0, about: { shape: 'block', cut: false, lost: 0, seen: 1 }, owners: r.owners, at: Date.now() }) }
  tellView(r.subject)
}

async function make(of: CoverOf, theme: Theme, name: string, l: Live): Promise<void> {
  const on = (): boolean => live.get(name) === l
  let r: Recipe | { none: Why }
  try { r = await recipeOf(of) } catch { r = { none: 'failed' } }
  if (!on()) return
  if ('none' in r) { tell(l, { is: 'none', why: r.none }); return }
  let recipe = r; l.dear = r.bytes > BESIDE; l.off = onView(recipe.subject, () => { l.turn?.leave(); void go() })
  let round = 0
  const go = async (): Promise<void> => {
    const last = { why: 'failed' as Why }
    /** This version does not have it: where it was, in the one before. */
    const older = async (): Promise<boolean> => { const old = recipe.or ? await recipeOf(recipe.or).catch(() => null) : null; if (!old || 'none' in old) return false; recipe = old; l.dear = old.bytes > BESIDE; return true }
    const n = ++round, still = (): boolean => on() && n === round
    // A view is of the whole. Of a detail, the camera already knows where to look.
    const view = recipe.job.close || recipe.job.storey ? null : await viewOf(recipe.subject), key = nameIt(recipe, theme, view)
    let picture = await getPicture(key, recipe.owners); if (!still()) return
    if (picture) tell(l, { is: 'here', picture, subject: recipe.subject })
    const may = allowed(recipe.bytes, machine()), { canShoot } = await import('./client'); if (!still()) return
    if (!picture) {
      if (failed.get(key) === 'gone' && await older()) { if (still()) await go(); return }
      if (failed.has(key) || !canShoot()) { tell(l, { is: 'none', why: failed.get(key) ?? 'cannot' }); return }
      if (!may.photo) { tell(l, { is: 'none', why: 'heavy' }); return }
      tell(l, { is: 'waiting' })
      while (recipe.bytes > BESIDE && held()) { await wait(1500); if (!still()) return }
      // Out of the queue before its turn is not a failure: the next screen asks again.
      let tried = false
      while (!picture && !tried && still()) {
        l.turn = queue.add(key, l.asked ? ASKED : l.big && recipe.bytes <= BESIDE ? BIG : SEEN, async (signal) => {
          tried = true
          // Another screen may have made it while this one waited.
          picture = await getPicture(key, recipe.owners); if (picture) return
          const got = await shootOne(recipe, theme, view, key, signal); if ('none' in got) last.why = got.none; else picture = got.picture
          // Nobody was looking any more: not a failure either.
          if (!picture && signal.aborted) tried = false
        }, recipe.bytes)
        await l.turn.done
        if (!picture) picture = await getPicture(key, recipe.owners)
      }
      if (!picture && tried) failed.set(key, last.why)
      if (!still()) return
      if (!picture && last.why === 'gone' && await older()) { if (still()) await go(); return }
      if (!picture) { tell(l, { is: 'none', why: last.why }); return }
      tell(l, { is: 'here', picture, subject: recipe.subject })
    }
    const has = picture
    if (has.clip || has.noClip || allowed(recipe.bytes, machine()).clip === 'never' || !canShoot()) return
    while (recipe.bytes > BESIDE && held()) { await wait(1500); if (!still()) return }
    l.turn = queue.add(`${key}#clip`, l.asked ? ASKED : may.clip === 'soon' ? SOON : LATER, async (signal) => {
      const { setRoom } = await import('./client'), shot = await setRoom.take({ job: { ...recipe.job, theme, photo: PHOTO, clip: CLIP, noPhoto: true, ...(view ? { view } : {}), ...(has.chosen ? { chosen: has.chosen } : {}) }, sources: recipe.sources, maxClip: MOST_CLIP, signal, keep: room() }).catch(() => null)
      // What broke may not break the next time.
      if (signal.aborted || !shot) return
      const now = (await getPicture(key)) ?? has; if (signal.aborted) return; picture = { ...now, ...(shot.clip ? { clip: shot.clip } : { noClip: true as const }) }; await putPicture(picture)
    }, recipe.bytes)
    await l.turn.done
    if (still() && picture !== has) tell(l, { is: 'here', picture, subject: recipe.subject })
  }
  await go()
}

/** A thing to point at in the picture of a project: its elements, by the version they are in, and the point where two of them cross, metres of the file. */
export interface Thing { id: string; parts: ReadonlyArray<{ d: string; guids: readonly string[] }>; at?: readonly [number, number, number] }
/**
 * Where each thing is in a picture that is already made, by the camera that made it. They are kept with it, so the
 * models are read once. None for a thing: it has no shape, or it is not in that picture. Null: it could not be looked at.
 */
export async function spotsIn(of: CoverOf, theme: Theme, seen: Picture, things: readonly Thing[]): Promise<Record<string, Spot[]> | null> {
  const nameOfIt = (t: Thing): string => JSON.stringify([t.parts, t.at ?? 0]), out = (p: Picture): Record<string, Spot[]> | null => (things.every((t) => p.spots?.[nameOfIt(t)]) ? Object.fromEntries(things.map((t) => [t.id, p.spots![nameOfIt(t)]])) : null)
  const now = (await getPicture(seen.key)) ?? seen, all = out(now); if (all) return all
  if (!seen.chosen) return null
  const r = await recipeOf(of).catch(() => null); if (!r || 'none' in r || !r.versions) return null
  const view = await viewOf(r.subject), { canShoot, setRoom } = await import('./client'); if (!canShoot() || nameIt(r, theme, view) !== seen.key) return null
  const find = things.filter((t) => !now.spots?.[nameOfIt(t)]).map((t) => ({ id: nameOfIt(t), parts: t.parts.flatMap((x) => { const model = r.versions!.indexOf(x.d); return model < 0 ? [] : [{ model, guids: [...x.guids] }] }), ...(t.at ? { at: [t.at[0], t.at[2], -t.at[1]] as V3 } : {}) }))
  while (r.bytes > BESIDE && held()) await wait(1500)
  await queue.add(`${seen.key}#spots ${find.map((x) => x.id).join()}`, BIG, async (signal) => {
    const shot = await setRoom.take({ job: { ...r.job, theme, photo: PHOTO, clip: null, noPhoto: true, chosen: seen.chosen, find, ...(view ? { view } : {}) }, sources: r.sources, signal, keep: room() }).catch(() => null)
    if (!shot?.found) return
    const last = (await getPicture(seen.key)) ?? seen; const got: Picture = { ...last, spots: { ...last.spots, ...shot.found }, ...(shot.pose ? { pose: shot.pose } : {}) }; await putPicture(got)
  }, r.bytes).done
  // Two that ask for the same are one turn: what it found is in what is kept.
  const last = await getPicture(seen.key); return last && out(last)
}

/** What the page is told instead of a picture. */
const WHY: Record<NonNullable<Shot['none']>, Why> = { 'no-shape': 'no-shape', gone: 'gone', heavy: 'heavy', unseen: 'unseen', empty: 'nothing' }

async function shootOne(r: Recipe, theme: Theme, view: View | null, key: string, signal: AbortSignal): Promise<{ picture: Picture } | { none: Why }> {
  const { setRoom, TooHeavy, Unreadable } = await import('./client')
  // The card may be taken away, or a worker die: the second time everything is new. What fails twice is the file.
  for (let turn = 0; ; turn++) try {
    const s = await setRoom.take({ job: { ...r.job, theme, photo: PHOTO, clip: null, ...(view ? { view } : {}) }, sources: r.sources, signal, keep: room() })
    if (SOFTWARE.test(setRoom.gpu)) slow = true
    if (s?.none) return { none: WHY[s.none] }
    if (!s?.image) return { none: s ? 'failed' : 'no-file' }
    // Of two versions, the second one is where it was.
    const place = r.job.painted?.[1]?.unlike !== undefined && s.shown?.includes(1) ? (s.shown.includes(0) ? 'moved' as const : 'gone' as const) : undefined
    const p: Picture = { key, image: s.image, ...(s.row ? { row: s.row } : {}), w: s.width, h: s.height, about: { shape: s.shape, cut: s.cut, lost: s.lost, seen: s.seen, ...(s.how ? { how: s.how } : {}), ...(s.little ? { little: true } : {}), ...(s.taken ? { taken: s.taken } : {}), ...(s.apart ? { apart: true } : {}), ...(s.marks ? { marks: s.marks } : {}), ...(s.mostly ? { mostly: true } : {}), ...(s.under ? { under: true } : {}), ...(place ? { place } : {}), ...(r.left.length ? { left: r.left } : {}) }, chosen: s.chosen, owners: r.owners, at: Date.now() }
    await putPicture(p); return { picture: p }
  } catch (e) {
    if (signal.aborted) return { none: 'failed' }
    if (e instanceof TooHeavy) return { none: 'heavy' }
    // One that says nothing for minutes will not say anything the second time.
    if (turn || e instanceof Unreadable || (e as Error)?.message === 'no answer') return { none: 'failed' }
    setRoom.close()
  }
}

/** What is kept of projects and files that are not here any more. Once in each visit, with nothing else to do. */
export async function sweep(): Promise<void> {
  const [{ loadProjects }, { localCdeStore }, { dropOwners }] = await Promise.all([import('../workspace/projects/store'), import('../workspace/cde/store'), import('./store')])
  const state = await localCdeStore.load().catch(() => undefined); if (!state) return
  const projects = new Set(loadProjects().map((p) => `project:${p.id}`))
  await dropOwners((o) => (o.startsWith('project:') ? !projects.has(o) : o.startsWith('file:') ? !state.nodes[o.slice(5)] : true))
}
let swept = false
export function sweepOnce(): void { if (swept) return; swept = true; void rest(LATER).then(sweep).catch(() => undefined) }
