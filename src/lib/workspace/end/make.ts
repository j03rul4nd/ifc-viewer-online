// ─── The folder of the end of a job (docs/DOCUMENTS_BCF_IDS.md, 4b) ──────────
// For a client who does not know what an IFC or a BCF is, and opens it in ten
// years with no internet and without us. First its files, one after another; then
// its pages, that only speak of what did go in.

import { fileOf } from '../../evidence/store'
import { tagOf } from '../share/number'
import { toGive } from '../../evidence/covered'
import { copyToGive } from '../../evidence/share'
import { hasHour, saidOf, whenOf } from '../../evidence/facts'
import { localDayOf } from '../../site/local-date'
import { localCdeStore } from '../cde/store'
import { exportBcfZip } from '../../bcf'
import { keptPicture } from '../../covers/covers'
import { picturesToGive } from '../issues/given'
import { toTopic, type Issue } from '../issues/model'
import { getPictures } from '../issues/store'
import { rulesUsed } from '../projects/model'
import { optionOf, unnamed, withOption } from '../round-send/about'
import { DISCIPLINE, modelNow, refOf, versionName } from '../round-send/name'
import { day as dayText, trFor } from '../round-send/strings'
import { isFilm, isTrack } from './choose'
import { cleanUrl, shapeOf, withoutData } from './clean'
import { issueToGive, jobFor, KINDS, type Job, type Kind, type Model, type Paper, type Rules } from './job'
import { countOf, kindName, leftOf, type Choice, type Left } from './left'
import { names, safeName, split } from './names'
import { dayPage, indexPage, issuePage } from './pages'
import { csvOf, sumsOf, type Filed } from './table'
import { tiesOf, type Tie } from './ties'
import { inLines, oldMark } from './versions'
import { endT, type Tr } from './words'
import { MOST_BYTES, Parts } from './zip'

/** The longest side of a photo that is given: the copy that this browser keeps to look at. */
export const PHOTO_PX = 2048

export interface PhotoIn { x: Paper; path: string; when: string; place: string; note: string; ties: Tie[]; covered: boolean }
export interface PaperIn { x: Paper; path: string; place: string; ties: Tie[] }
/** `few`: some of them in small, for the first page, each one with its photo. */
export interface DayIn { day: string; path: string; photos: PhotoIn[]; few: Array<{ p: PhotoIn; path: string }> }
/** All that its pages speak of. */
export interface Folder {
  job: Job; lang: string; t: Tr; now: string; parts: number; files: number
  models: Array<{ m: Model; path: string; /** What it looks like, and if it was cut to see inside. */ look?: { path: string; cut: boolean } }>; days: DayIn[]; documents: PaperIn[]; plans: PaperIn[]; rules: Array<{ r: Rules; path: string }>
  issues: Array<{ i: Issue; path: string }>; bcf: string; pictures: Readonly<Record<string, string>>
  left: Left[]; bytes: Record<Kind, number>; /** Kinds that were chosen. */ kinds: ReadonlySet<Kind>; notes: boolean; /** The client is told of the options. */ options: boolean
}
export interface Made { parts: Blob[]; files: number; left: Left[] }
export class Stopped extends Error {}

/** Photos of each day on the first page, and their longest side: they are only to recognise it. */
const FEW = 3, SMALL_PX = 320
const jpegName = (n: string): string => (/\.jpe?g$/i.test(n) ? n : `${split(n)[0]}.jpg`)

/** Covered, without what the camera wrote, and never the file as it came from the phone. Null: it cannot be done, and it does not go. */
async function photoOf(x: Paper, job: Job): Promise<{ blob: Blob; small?: true } | null> {
  const hide = job.covers.get(x.p.id) ?? [], kept = (from: 'work' | 'thumb'): Promise<Blob | null> => toGive(x.p.id, job.covers, [from], PHOTO_PX).catch(() => null)
  let f: Blob | null = null, small = false
  if (x.from === 'original') { const o = await fileOf(x.p.id, 'original'); f = o && await copyToGive(o, hide, [], PHOTO_PX); if (!f) { f = await kept('thumb'); small = !!f } } else if (x.from) f = await kept(x.from)
  if (!f) return null
  const clean = (await shapeOf(f)) === 'jpeg' ? await withoutData(f) : null, blob = clean ?? await copyToGive(f, [], [], PHOTO_PX)
  return blob && { blob, ...(small ? { small } : {}) }
}

/** Its own small copy, covered like the big one. Null: the first page does without it. */
async function smallOf(x: Paper, job: Job): Promise<Blob | null> {
  const hide = job.covers.get(x.p.id) ?? [], kept = await fileOf(x.p.id, 'thumb'); if (kept && !hide.length && (await shapeOf(kept)) === 'jpeg') { const clean = await withoutData(kept); if (clean) return clean }
  const from = kept ?? (await fileOf(x.p.id, 'work')) ?? (await fileOf(x.p.id, 'original')); return from && copyToGive(from, hide, [], SMALL_PX)
}
/** One of each thing that somebody wrote, and then the others as they come. */
function fewOf(l: readonly PhotoIn[]): PhotoIn[] { const notes = new Set<string>(), first = l.filter((p) => p.note && !notes.has(p.note) && notes.add(p.note)), its = new Set([...first, ...l.filter((p) => !first.includes(p))].slice(0, FEW)); return l.filter((p) => its.has(p)) }

export async function makeFolder(whole: Job, c: Choice, o: { max?: number; now?: string; step?: (done: number, all: number) => void; stop?: AbortSignal } = {}): Promise<Made> {
  const job = jobFor(whole, c.options), { project, issues } = job, { lang } = c, t: Tr = (x, v) => endT(lang, x, v), tr = trFor(lang), now = o.now ?? new Date().toISOString(), today = localDayOf(now)
  const has = (k: Kind): boolean => c.kinds.has(k), dirs = Object.fromEntries(KINDS.map((k, i) => [k, `${i + 1} ${kindName(t, k)}`])) as Record<Kind, string>
  const take = names(), filed: Filed[] = [], bytes = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>, left = leftOf(whole, c)
  const lacks = (why: Left['why'], name: string): void => { const l = left.find((x) => x.why === why && x.names); if (l) l.names!.push(name); else left.push({ why, names: [name] }) }
  // Its first page and its table: some lines for each file, and never more than half of a ZIP.
  const lines = countOf(job, c.docs), max = o.max ?? MOST_BYTES, parts = new Parts(max, Math.min(max / 2, 90_000 + lines.reduce((n, l) => n + (has(l.kind) ? l.n : 0), 0) * 1500))
  const all = lines.reduce((n, l) => n + (has(l.kind) ? l.here : 0), 0) + 1; let done = 0
  const step = (): void => { if (o.stop?.aborted) throw new Stopped(); o.step?.(Math.min(done++, all), all) }
  /** Null when it is too big for any ZIP. */
  const put = async (kind: Kind | null, dir: string, f: Blob, row: Omit<Filed, 'path' | 'size' | 'sha'> & { as?: string; tells?: string; told?: string }): Promise<string | null> => {
    const { as, tells, told, ...rest } = row, path = take(dir, as ?? row.name, tells)
    if (!parts.fits(path, f.size)) { lacks('too-big', told ?? row.name); return null }
    filed.push({ ...rest, path, size: f.size, sha: await parts.add(path, f) }); if (kind) bytes[kind] += f.size
    return path
  }
  const html = (s: string): Blob => new Blob([s], { type: 'text/html' })

  const issuePaths = new Map<string, string>(); if (has('issues')) for (const i of issues) issuePaths.set(i.guid, take(dirs.issues, `${String(i.n).padStart(3, '0')} ${i.title.slice(0, 60)}.html`))
  const placeOf = (x: Paper): string => [x.floor, x.zone, c.place && x.p.read.place ? `${x.p.read.place.lat.toFixed(5)}, ${x.p.read.place.lon.toFixed(5)}` : ''].filter(Boolean).join(' · '), linked = (l: Tie[]): string => l.map((x) => x.text).join('; ')

  // ── Its files ───────────────────────────────────────────────────────────────
  const models: Folder['models'] = []
  if (has('models')) for (const m of job.models) {
    if (m.size === null) continue
    step(); const f = await localCdeStore.getBlob(m.d.fileId!), called = versionName(tr, project, m.d); if (!f) { lacks('no-model', called); continue }
    const ref = refOf(project, m.d), trade = DISCIPLINE[ref.t] ? tr(DISCIPLINE[ref.t]) : ref.own, used = rulesUsed(project, m.d)
    const path = await put('models', trade ? `${dirs.models}/${safeName(trade, 40)}` : dirs.models, f, { name: m.d.fileName, kind: t('Model'), date: localDayOf(m.d.at), discipline: trade, linked: has('rules') && used && 'name' in used ? used.name : '', tells: m.d.label, told: called })
    if (path) models.push({ m, path })
  }
  const days = new Map<string, DayIn>()
  if (has('photos')) {
    const by = new Map<string, Paper[]>(); for (const x of job.photos) if (x.from) { const d = whenOf(x.p)?.value.slice(0, 10) ?? ''; by.set(d, [...(by.get(d) ?? []), x]) }
    for (const [d, l] of by) {
      const dir = d || t('Without a date'), its: PhotoIn[] = []
      for (const x of l) {
        step(); const got = await photoOf(x, job); if (!got) { lacks('not-clean', x.p.name); continue }
        if (got.small) lacks('small', x.p.name)
        const at = whenOf(x.p)?.value ?? '', place = placeOf(x), ties = tiesOf(x.p, job, c), path = await put('photos', `${dirs.photos}/${dir}`, got.blob, { name: x.p.name, as: jpegName(x.p.name), kind: t('Photo'), date: hasHour(at) ? at.slice(0, 16).replace('T', ' ') : at, place, linked: linked(ties) })
        if (path) its.push({ x, path, when: at, place, note: saidOf(x.p, 'note')?.value.trim() ?? '', ties, covered: !!job.covers.get(x.p.id)?.length })
      }
      if (its.length) { const path = take(dirs.photos, `${dir}.html`); days.set(d, { day: d, path, photos: its, few: [] }); filed.push({ path, name: d ? t('Photos of {{date}}', { date: dayText(d, lang) }) : t('Photos without a date'), kind: t('Page of this folder'), date: d, size: 0, sha: '' }) }
    }
  }
  const papers = async (kind: 'documents' | 'plans', l: readonly Paper[]): Promise<PaperIn[]> => {
    const out: PaperIn[] = []
    if (has(kind)) for (const x of inLines(l.filter((y) => y.from && (kind === 'plans' || c.docs.has(y.p.id))), job.later)) {
      step(); const hide = !!job.covers.get(x.p.id)?.length, o1 = hide ? null : await fileOf(x.p.id, 'original'), f = hide ? (await photoOf(x, job))?.blob ?? null : o1 && await withoutData(o1); if (!f) { lacks(hide || o1 ? 'not-clean' : 'no-document', x.p.name); continue }
      const ties = tiesOf(x.p, job, c), place = kind === 'plans' ? x.floor : [x.floor, x.zone].filter(Boolean).join(' · '), path = await put(kind, dirs[kind], f, { name: x.p.name, ...(hide ? { as: jpegName(x.p.name) } : {}), kind: kind === 'plans' ? t('Plan') : isFilm(x.p) ? t('Video') : isTrack(x.p) ? t('Track') : x.p.kind === 'scan' ? t('Scan') : t('Document'), date: localDayOf(x.p.addedAt), place, linked: linked(ties), ...(job.later.has(x.p.id) ? { tells: t('older version') } : {}) })
      if (path) out.push({ x, path, place, ties })
    }
    return out
  }
  const documents = await papers('documents', job.documents)

  // Without the picture of a photo that has something covered and cannot be painted.
  const given = has('issues') ? issues.map((i) => issueToGive(i, job, c.talk)) : [], pictures: Record<string, string> = {}, had = given.length ? await getPictures(given.flatMap((i) => i.site?.view ?? [])) : {}
  for (const [k, v] of given.length ? Object.entries(await picturesToGive(given)) : []) { const url = await cleanUrl(v); if (url) pictures[k] = url }
  for (const i of given) if (i.site?.view && had[i.site.view] && !pictures[i.site.view]) lacks('no-picture', `${tagOf(i)}${i.title}`)
  let bcf = ''
  // Written again from what is seen here, and not as it came: the BCF of another program can have documents, names and
  // addresses inside that nobody here has looked at. It is not written down as sent: nobody is going to answer it.
  if (given.length) { step(); bcf = await put('issues', dirs.issues, new Blob([exportBcfZip(given.map((i) => toTopic(withOption(i, project, tr, true), pictures)), '2.1') as BlobPart]), { name: `${kindName(t, 'issues')}.bcfzip`, kind: t('Issues for other programs (BCF)'), date: today }) ?? '' }
  for (const i of given) { const of = optionOf(project, i); filed.push({ path: issuePaths.get(i.guid)!, name: i.title, kind: t('Issue'), date: localDayOf(i.created), size: 0, sha: '', ...(of ? { option: modelNow(tr, unnamed(of)) } : {}) }) }

  const rules: Folder['rules'] = []
  if (has('rules')) for (const r of job.rules) {
    if (r.xml === null) continue
    step(); const name = `${(r.name || t('Rules without a name')).replace(/\.ids$/i, '')}.ids`, path = await put('rules', dirs.rules, new Blob([r.xml]), { name, kind: t('Rules'), date: r.date, linked: has('models') ? r.of.map((d) => versionName(tr, project, d)).join('; ') : '' }); if (path) rules.push({ r, path })
  }
  const plans = await papers('plans', job.plans), sheets = [...documents, ...plans], rowOf = new Map(filed.map((r) => [r.path, r]))
  // Once all of them are in: before, it is not known if the last one is.
  for (const x of sheets) { const old = oldMark(x, sheets, job.later, t), row = old && rowOf.get(x.path); if (row) row.linked = [row.linked, old.text].filter(Boolean).join('; ') }

  // ── The pictures of its first page ──────────────────────────────────────────
  const looks = t('Pictures of the first page')
  for (const x of models) {
    if (!x.m.last) continue
    step(); const its = await keptPicture({ kind: 'version', project, delivery: x.m.d }).catch(() => null), f = its && (await shapeOf(its.image)) ? await withoutData(its.image) : null; if (!its || !f) continue
    const name = versionName(tr, project, x.m.d), path = await put(null, looks, f, { name, as: `${name.replace(/ · /g, ' ')}.${await shapeOf(f) === 'jpeg' ? 'jpg' : await shapeOf(f)}`, kind: t('Picture of a model'), discipline: filed.find((y) => y.path === x.path)?.discipline }); if (path) x.look = { path, cut: its.about.cut }
  }
  for (const d of days.values()) for (const p of fewOf(d.photos)) {
    // One that is only here in small is already in the folder.
    if (p.x.from === 'thumb') { d.few.push({ p, path: p.path }); continue }
    step(); const f = await smallOf(p.x, job).catch(() => null), path = f && await put(null, looks, f, { name: p.x.p.name, as: `${d.day || t('Without a date')} ${jpegName(p.x.p.name)}`, kind: t('Small copy for the first page'), date: d.day }); if (path) d.few.push({ p, path })
  }

  // ── Its pages ───────────────────────────────────────────────────────────────
  step()
  const folder: Folder = { job, lang, t, now, parts: 1, files: 0, models, days: [...days.values()], documents, plans, rules, issues: given.map((i) => ({ i, path: issuePaths.get(i.guid)! })), bcf, pictures, left, bytes, kinds: c.kinds, notes: c.notes, options: !!c.options }
  const pages = new Map<string, string>(); for (const d of folder.days) pages.set(d.path, dayPage(folder, d)); for (const i of folder.issues) pages.set(i.path, issuePage(folder, i.i, i.path))
  for (const f of filed) { const p = pages.get(f.path); if (p === undefined) continue; const b = html(p); f.size = b.size; f.sha = await parts.add(f.path, b) }
  folder.parts = parts.count; folder.files = filed.length + 3
  const first = html(indexPage(folder)), index: Filed = { path: 'index.html', name: 'index.html', kind: t('Page of this folder'), size: first.size, sha: await parts.add('index.html', first, true) }
  const table = new Blob([csvOf([index, ...filed], lang, t)]), sum = await parts.add('index.csv', table, true)
  await parts.add('checksums.txt', new Blob([sumsOf([index, ...filed, { path: 'index.csv', sha: sum }])]), true)
  o.step?.(all, all)
  return { parts: parts.end(), files: folder.files, left }
}
