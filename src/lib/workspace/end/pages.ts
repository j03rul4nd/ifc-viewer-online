// ─── The pages of the folder ─────────────────────────────────────────────────
// Read by somebody who does not know what an IFC is, on a phone, printed or aloud,
// in ten years. No script, no address outside, no file of style: only text, its
// own photos and links to what is beside it. Everything that comes from the job is
// escaped: a project can be called «<b>».

import { fmtBytes } from '../cde/model'
import { isOpen, type Issue } from '../issues/model'
import { rulesUsed } from '../projects/model'
import { optionOf, unnamed } from '../round-send/about'
import { linesText, modelNow, modelText, refOf, versionName } from '../round-send/name'
import { classText } from '../round-send/minutes'
import { howMany, rulesSaid } from '../round-send/rules-said'
import { day as dayText, trFor } from '../round-send/strings'
import { localDayOf } from '../../site/local-date'
import { hasHour } from '../../evidence/facts'
import { isAt } from '../../evidence/spots'
import { esc as escXml } from '../bcf/xml'
import { foundIn } from './found'
import { chosenIn, issuesOf, talkOf } from './job'
import { forClient, kindName, leftText } from './left'
import type { DayIn, Folder, PaperIn, PhotoIn } from './make'
import type { Tie } from './ties'
import { oldMark } from './versions'
import { KINDS, type Kind } from './job'

const esc = (s: string): string => escXml(s).replace(/'/g, '&#39;')
/** From one of its pages to one of its files. */
const href = (from: string, to: string): string => esc('../'.repeat(from.split('/').length - 1) + to.split('/').map(encodeURIComponent).join('/'))
const link = (from: string, to: string, text: string): string => `<a href="${href(from, to)}">${esc(text)}</a>`
const base = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

// theme-allow-color: a file of its own, that is opened outside of here
const INKS = ':root{color-scheme:light;--bg:#ffffff;--ink:#1c1e21;--dim:#565b61;--line:#d9dcdf;--link:#0b5a8f;--soft:#f3f5f6;--warn:#8a4b00}'
const STYLE = `${INKS}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;overflow-wrap:anywhere}header,main,footer{max-width:880px;margin:0 auto;padding:0 18px}header{padding-top:28px}main{padding-bottom:20px}footer{padding-top:14px;padding-bottom:40px;color:var(--dim);font-size:15px;border-top:1px solid var(--line)}h1{font-size:28px;line-height:1.2;margin:6px 0}h2{font-size:22px;line-height:1.25;margin:40px 0 8px;padding-top:16px;border-top:1px solid var(--line)}h3{font-size:18px;margin:20px 0 4px}p{margin:6px 0}a{color:var(--link)}a:focus-visible{outline:3px solid var(--link);outline-offset:2px}.m{color:var(--dim);font-size:15.5px}.w{color:var(--warn)}.k{font-weight:600}ul,ol{padding:0;margin:8px 0;list-style:none}li{padding:10px 0;border-top:1px solid var(--line)}li:first-child{border-top:0}li p{margin:2px 0}li ul{margin:6px 0 0;padding-left:18px;border-left:3px solid var(--line)}nav{background:var(--soft);border-radius:10px;padding:6px 16px;margin:18px 0}nav a,.b a,li>p.k a{display:inline-block;padding:4px 0}.p{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:22px 18px;margin:18px 0}figure{margin:0;break-inside:avoid}figure img,.v img{display:block;width:100%;height:auto;border-radius:6px;background:var(--soft)}figcaption{padding-top:6px;font-size:15.5px}.v{max-width:620px}.c{max-width:420px}.c img,.s img{display:block;width:100%;height:auto;border-radius:6px;background:var(--soft)}.s{display:grid;grid-template-columns:repeat(3,minmax(0,180px));gap:8px;margin-top:8px!important}.s img{aspect-ratio:4/3;object-fit:cover}.q{white-space:pre-wrap}dl{margin:14px 0}dt{color:var(--dim);font-size:15.5px;margin-top:10px}dd{margin:0}code{font-size:14.5px}@media print{body{font-size:11pt}header,main,footer{max-width:none;padding-left:0;padding-right:0}a{color:inherit}li,h2,h3{break-inside:avoid}h2,h3{break-after:avoid}nav{background:none;padding:0}.p{grid-template-columns:repeat(3,1fr)}}`

const page = (f: Folder, title: string, head: string, body: string): string => `<!DOCTYPE html><html lang="${esc(f.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body><header>${head}</header><main>${body}</main><footer><p>${esc(f.t('Folder made on {{date}}.', { date: dayText(f.now, f.lang) }))}</p></footer></body></html>`
const back = (f: Folder, from: string): string => `<p class="b">${link(from, 'index.html', `← ${f.t('To the first page')}`)}</p>`
const para = (text: string, cls = ''): string => (text ? `<p${cls && ` class="${cls}"`}>${esc(text)}</p>` : '')
const dotted = (l: ReadonlyArray<string | false | null | undefined>): string => l.filter(Boolean).join(' · ')
const num = (f: Folder, n: number): string => n.toLocaleString(f.lang), size = (f: Folder, n: number): string => fmtBytes(n, f.lang)

/** What it is linked to, with a link when that is in the folder too. */
function tied(f: Folder, from: string, l: readonly Tie[]): string {
  if (!l.length) return ''
  const one = (x: Tie): string => { const to = x.issue ? f.issues.find((i) => i.i.guid === x.issue)?.path : x.day ? f.days.find((d) => d.day === x.day)?.path : x.paper ? [...f.documents, ...f.plans].find((d) => d.x.p.id === x.paper)?.path : undefined; return to && to !== from ? link(from, to, x.text) : esc(x.text) }
  return `<p class="m">${esc(f.t('Linked to:'))} ${l.map(one).join('; ')}</p>`
}
/** What is said of a paper that has a newer version, with the way to it. */
function old(f: Folder, from: string, x: PaperIn): string {
  const m = oldMark(x, [...f.documents, ...f.plans], f.job.later, f.t); if (!m) return ''
  const name = m.to && base(m.to.path); return `<p class="w">${name ? esc(m.text).replace(esc(name), () => link(from, m.to!.path, name)) : esc(m.text)}</p>`
}
const renamed = (f: Folder, path: string, name: string): string => (base(path).normalize('NFC') === name.normalize('NFC') ? '' : para(f.t('It was called “{{name}}”.', { name }), 'm'))

// ── One day of photos ─────────────────────────────────────────────────────────

const altOf = (f: Folder, p: PhotoIn): string => p.note || dotted([p.when ? f.t('Photo of {{date}}', { date: dayText(p.when.slice(0, 10), f.lang) }) : f.t('Photo without a date'), p.place])
export function dayPage(f: Folder, d: DayIn): string {
  const { t } = f, title = d.day ? t('Photos of {{date}}', { date: dayText(d.day, f.lang) }) : t('Photos without a date')
  const one = (p: PhotoIn): string => `<figure><a href="${href(d.path, p.path)}"><img src="${href(d.path, p.path)}" alt="${esc(altOf(f, p))}" loading="lazy"></a><figcaption>${para(p.note, 'k q')}${para(dotted([hasHour(p.when) && p.when.slice(11, 16), p.place]))}${tied(f, d.path, p.ties)}${p.covered ? para(t('Something in this photo is covered.'), 'm') : ''}<p class="m">${esc(base(p.path))}</p>${renamed(f, p.path, p.x.p.name)}</figcaption></figure>`
  return page(f, title, `${back(f, d.path)}<h1>${esc(title)}</h1>${para(f.job.project.name, 'm')}`, `<div class="p">${d.photos.map(one).join('')}</div>${back(f, d.path)}`)
}

// ── One issue ─────────────────────────────────────────────────────────────────

const at = (f: Folder, iso: string): string => dayText(localDayOf(iso) || iso, f.lang)
/** How it ended, or that it did not. */
export function endOf(f: Folder, i: Issue): string {
  const { t } = f, e = i.events.filter((x) => x.what === 'status' && x.to === i.status).pop(), v = { date: e ? at(f, e.at) : '', who: e?.by ?? '' }
  if (i.status === 'open') return t('Still open.')
  if (i.status === 'in_progress') return t('Still open: somebody was working on it.')
  if (i.status === 'closed') return !e ? t('Closed.') : e.by ? t('Closed on {{date}} by {{who}}.', v) : t('Closed on {{date}}.', v)
  return !e ? t('Solved.') : e.by ? t('Solved on {{date}} by {{who}}.', v) : t('Solved on {{date}}.', v)
}
/** What was done, in the words of who did it; otherwise the last thing that was said. */
function lastWord(f: Folder, i: Issue): { by: string; text: string } | null {
  const done = (i.said ?? []).filter((s) => s.what === 'done' && s.note?.trim()).pop(); if (done) return { by: done.by, text: done.note! }
  return talkOf(i, f.job, true).pop() ?? null
}
const quoted = (f: Folder, w: { by: string; text: string } | null): string => (w ? para(w.by ? f.t('{{who}} said: “{{text}}”', { who: w.by, text: w.text }) : `“${w.text}”`, 'q') : '')

function saidIn(f: Folder, i: Issue): string {
  const { t } = f, WHAT = { done: t('It is done.'), question: t('It has a question.'), 'not-mine': t('It is not theirs.') }
  const l = [...talkOf(i, f.job, true).map((c) => ({ at: c.at, by: c.by, what: '', text: c.text })), ...(i.said ?? []).map((s) => ({ at: s.at, by: s.by, what: WHAT[s.what], text: s.note ?? '' }))].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  return l.length ? `<h2>${esc(t('What was said'))}</h2><ol>${l.map((x) => `<li>${para(dotted([at(f, x.at), x.by, x.what]), 'm')}${para(x.text, 'q')}</li>`).join('')}</ol>` : ''
}
function historyOf(f: Folder, i: Issue): string {
  const { t } = f, STATUS: Record<string, string> = { open: t('It was opened again.'), in_progress: t('Somebody began to work on it.'), resolved: t('It was solved.'), closed: t('It was closed.') }
  const l = i.events.flatMap((e) => { const text = e.what === 'created' ? t('It was opened.') : e.what === 'imported' ? t('It came in a file of another program.') : e.what === 'status' ? STATUS[e.to ?? ''] ?? '' : e.what === 'assignee' ? (e.to ? t('It was given to {{who}}.', { who: e.to }) : t('Nobody had it any more.')) : e.what === 'due' && e.to ? t('It had to be done by {{date}}.', { date: dayText(e.to, f.lang) }) : ''; return text ? [`<li>${esc(text)} <span class="m">${esc(dotted([at(f, e.at), e.by || e.file]))}</span></li>`] : [] })
  return l.length ? `<h2>${esc(t('Its history'))}</h2><ol>${l.join('')}</ol>` : ''
}
/** The option it is of, when it does not count, by its letter: the name somebody gave it stays with the team. */
const optionIn = (f: Folder, i: Issue): string => { const r = optionOf(f.job.project, i); return r ? modelNow(trFor(f.lang), unnamed(r)) : '' }
const PIECES = 200
export function issuePage(f: Folder, i: Issue, path: string): string {
  const { t } = f, of = optionIn(f, i), title = `${i.n} · ${i.title}`, facts: Array<[string, string]> = [[t('Who had it'), i.assignee || t('Nobody')], [t('Opened'), dotted([at(f, i.created), i.author])], ...(i.due ? [[t('It had to be done by'), dayText(i.due, f.lang)] as [string, string]] : [])]
  const pictures = i.viewpoints.flatMap((v) => { const u = f.pictures[v.guid]; return u && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) ? [`<p class="v"><img src="${u}" alt="${esc(t('Picture of the issue: {{title}}', { title: i.title }))}"></p>`] : [] })
  const mine = (l: readonly Tie[]): boolean => l.some((x) => x.issue === i.guid), photos = f.days.flatMap((d) => d.photos.filter((p) => mine(p.ties)).map((p) => ({ p, d }))), papers = [...f.documents, ...f.plans].filter((x) => mine(x.ties))
  // A file of the issue that has a newer one: the last one is here in its place. The ones that did not go are counted, without their names.
  const its = [...f.job.photos, ...f.job.documents, ...f.job.plans].map((x) => x.p).filter((p) => isAt(p, 'issue', i.guid) || i.site?.proof === p.id), inn = new Map([...f.documents, ...f.plans].map((x) => [x.x.p.id, x])), went = new Set([...inn.keys(), ...photos.map((x) => x.p.x.p.id)])
  const instead = [...new Set(its.filter((p) => !went.has(p.id)).flatMap((p) => inn.get(f.job.later.get(p.id)?.now.id ?? '') ?? []))].filter((x) => !papers.includes(x)), off = its.filter((p) => !went.has(p.id) && !inn.has(f.job.later.get(p.id)?.now.id ?? '')).length
  const tr = trFor(f.lang), pieces = i.elements.map((e) => e.n || `${t('A piece without a name')} (${dotted([e.c && classText(tr, e.c), e.g])})`)
  return page(f, title, `${back(f, path)}<h1>${esc(title)}</h1>${para(f.job.project.name, 'm')}`, `${of && para(t('It is of {{option}}, and it is not in the numbers of the job.', { option: of }), 'k')}${para(endOf(f, i), isOpen(i) ? 'k w' : 'k')}${quoted(f, lastWord(f, i))}<dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${i.description ? `<h2>${esc(t('What was wrong'))}</h2>${para(i.description, 'q')}` : ''}${pictures.join('')}`
    + (photos.length || papers.length || instead.length ? `<h2>${esc(t('Photos and documents'))}</h2>${photos.length ? `<div class="p">${photos.map(({ p, d }) => `<figure><a href="${href(path, p.path)}"><img src="${href(path, p.path)}" alt="${esc(altOf(f, p))}" loading="lazy"></a><figcaption>${para(p.note, 'k q')}${para(base(p.path), 'm')}<p class="m">${link(path, d.path, d.day ? t('Photos of {{date}}', { date: dayText(d.day, f.lang) }) : t('Photos without a date'))}</p></figcaption></figure>`).join('')}</div>` : ''}${papers.length ? `<ul>${papers.map((x) => `<li>${link(path, x.path, base(x.path))}${old(f, path, x)}</li>`).join('')}</ul>` : ''}` : '')
    + (instead.length ? `<ul>${instead.map((x) => `<li>${link(path, x.path, base(x.path))}<p class="m">${esc(t('It is the newer version of a file of this issue.'))}</p></li>`).join('')}</ul>` : '') + (off ? para(t('Files of this issue that are not in this folder: {{n}}.', { n: num(f, off) }), 'm') : '')
    + (pieces.length ? `<h2>${esc(t('The pieces it is about'))}</h2><ul>${pieces.slice(0, PIECES).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${pieces.length > PIECES ? para(t('And others: {{n}}.', { n: num(f, pieces.length - PIECES) }), 'm') : ''}` : '')
    + saidIn(f, i) + historyOf(f, i) + back(f, path))
}

// ── The first page ────────────────────────────────────────────────────────────

const SHOWN = 12
export function indexPage(f: Folder): string {
  const { t, job: { project: p } } = f, tr = trFor(f.lang), from = 'index.html', own = (k: Kind): string => `${KINDS.indexOf(k) + 1} ${kindName(t, k)}`, photos = f.days.flatMap((d) => d.photos), counted = new Set(issuesOf(f.job).ours.map((i) => i.guid)), ours = f.issues.filter((x) => counted.has(x.i.guid)), aside = f.issues.filter((x) => !counted.has(x.i.guid)), ended = ours.filter((x) => !isOpen(x.i)).length
  const lines = f.models.map((x) => ({ ...x, model: modelText(tr, refOf(p, x.m.d)) })), models = [...new Set(lines.map((x) => x.model))]
  const COUNT: Record<Kind, string> = {
    models: lines.length ? dotted([t('Versions: {{n}}', { n: num(f, lines.length) }), t('Models: {{n}}', { n: num(f, models.length) }), size(f, f.bytes.models)]) : '',
    photos: photos.length ? dotted([t('Photos: {{n}}', { n: num(f, photos.length) }), t('Days: {{n}}', { n: num(f, f.days.filter((d) => d.day).length) }), size(f, f.bytes.photos)]) : '',
    documents: f.documents.length ? dotted([t('Documents: {{n}}', { n: num(f, f.documents.length) }), size(f, f.bytes.documents)]) : '',
    issues: f.issues.length ? dotted([t('Ended: {{n}}', { n: num(f, ended) }), t('Still open: {{n}}', { n: num(f, ours.length - ended) })]) : '',
    rules: f.rules.length ? t('Sets of rules: {{n}}', { n: num(f, f.rules.length) }) : '', plans: f.plans.length ? dotted([t('Plans: {{n}}', { n: num(f, f.plans.length) }), size(f, f.bytes.plans)]) : '',
  }
  const shown = KINDS.filter((k) => COUNT[k]), section = (k: Kind, intro: string, body: string): string => `<section aria-labelledby="${k}"><h2 id="${k}">${esc(own(k))}</h2>${para(COUNT[k], 'k')}${para(intro, 'm')}${body}</section>`

  const look = (l: typeof lines): string => l.map(({ m, look: s }) => (s ? `<p class="c"><img src="${href(from, s.path)}" alt="${esc(s.cut ? t('{{name}}, cut to see inside', { name: versionName(tr, p, m.d) }) : t('{{name}}, seen from outside', { name: versionName(tr, p, m.d) }))}" loading="lazy"></p>` : '')).join('')
  const was = new Map(f.options ? chosenIn(f.job).map((x) => [x.d.id, linesText(tr, unnamed(refOf(p, { ...x.d, id: undefined, stream: x.option })))] as const) : [])
  const version = ({ m, path }: (typeof lines)[number]): string => {
    const d = m.d, used = rulesUsed(p, d), said = rulesSaid(p, d), found = foundIn(d)
    return `<li><p class="k">${link(from, path, d.label)}${m.last ? ` <span class="m">(${esc(t('the last one'))})</span>` : ''}</p><p>${esc(dotted([at(f, d.at), base(path), size(f, m.size ?? 0)]))}</p>${was.has(d.id) ? para(t('Several solutions were studied, and this is the one that was chosen: {{option}}.', { option: was.get(d.id)! })) : ''}${para(dotted([f.kinds.has('rules') && used && 'name' in used && tr('Checked with “{{rules}}”.', { rules: used.name }), said && howMany(said, tr, f.lang)]).replace(/ · /g, ' '))}${para(dotted([t('Problems found: {{n}}', { n: num(f, found.problems) }), found.missing > 0 && t('Missing information: {{n}}', { n: num(f, found.missing) }), found.names > 0 && t('Repeated names, that are seldom a fault: {{n}}', { n: num(f, found.names) })]), 'm')}${f.notes && d.note?.trim() ? para(t('Note of the team: {{text}}', { text: d.note.trim() }), 'q') : ''}${renamed(f, path, d.fileName)}</li>`
  }
  const day = (d: DayIn): string => {
    const notes = [...new Set(d.photos.map((x) => x.note).filter(Boolean))], places = [...new Set(d.photos.map((x) => dotted([x.x.floor, x.x.zone])).filter(Boolean))]
    return `<li><p class="k">${link(from, d.path, d.day ? dayText(d.day, f.lang) : t('Without a date'))}</p><p class="m">${esc(dotted([t('Photos: {{n}}', { n: num(f, d.photos.length) }), places.slice(0, SHOWN).join(', ')]))}</p>${notes.slice(0, SHOWN).map((x) => para(x, 'q')).join('')}${notes.length > SHOWN ? para(t('And others: {{n}}.', { n: num(f, notes.length - SHOWN) }), 'm') : ''}${d.few.length ? `<p class="s">${d.few.map((x) => `<a href="${href(from, d.path)}"><img src="${href(from, x.path)}" alt="${esc(altOf(f, x.p))}" loading="lazy"></a>`).join('')}</p>` : ''}</li>`
  }
  const paper = (x: PaperIn, under = ''): string => `<li><p class="k">${link(from, x.path, base(x.path))}</p>${old(f, from, x)}<p class="m">${esc(dotted([x.place, t('Kept on {{date}}', { date: at(f, x.x.p.addedAt) }), size(f, x.x.size)]))}</p>${tied(f, from, x.ties)}${renamed(f, x.path, x.x.p.name)}${under && `<ul>${under}</ul>`}</li>`
  /** The old ones under the last one of their line, that was put before them. */
  const papers = (l: readonly PaperIn[]): string => { const here = new Set(l.map((x) => x.x.p.id)), under = new Map<string, PaperIn[]>(), first = l.filter((x) => { const now = f.job.later.get(x.x.p.id)?.now.id; if (!now || !here.has(now)) return true; under.set(now, [...(under.get(now) ?? []), x]); return false }); return `<ul>${first.map((x) => paper(x, (under.get(x.x.p.id) ?? []).map((y) => paper(y)).join(''))).join('')}</ul>` }
  const issue = ({ i, path }: Folder['issues'][number]): string => `<li><p class="k">${link(from, path, `${i.n} · ${i.title}`)}</p>${para(endOf(f, i), isOpen(i) ? 'w' : '')}${quoted(f, lastWord(f, i))}${para(dotted([optionIn(f, i), i.assignee && t('Who had it: {{who}}', { who: i.assignee }), t('Opened on {{date}}', { date: at(f, i.created) })]), 'm')}</li>`
  const rule = ({ r, path }: Folder['rules'][number]): string => `<li><p class="k">${link(from, path, r.name || base(path).replace(/\.ids$/, ''))}</p>${para(dotted([r.version && t('Version {{v}}', { v: r.version }), r.date && (/^\d{4}-\d\d-\d\d$/.test(r.date) ? dayText(r.date, f.lang) : r.date)]))}${!f.kinds.has('models') ? '' : para(r.of.length ? t('Checked with them: {{list}}.', { list: r.of.map((d) => versionName(tr, p, d)).join(', ') }) : t('No version was checked with them.'), 'm')}</li>`

  const BODY: Record<Kind, () => string> = {
    models: () => section('models', t('A model is the building in three dimensions, in a kind of file called IFC. The programs of architects and engineers open it.'), (lines.some((x) => foundIn(x.m.d).missing) ? para(t('Missing information is what nobody wrote in the model. It looks right without it; it is missed when measuring, buying or maintaining.'), 'm') : '') + models.map((x) => `${x ? `<h3>${esc(x)}</h3>` : ''}${look(lines.filter((y) => y.model === x))}<ul>${lines.filter((y) => y.model === x).map(version).join('')}</ul>`).join('')),
    photos: () => section('photos', t('They are copies of at most {{n}} points on their longest side.', { n: num(f, 2048) }), `<ul>${f.days.map(day).join('')}</ul>`),
    documents: () => section('documents', '', papers(f.documents)),
    issues: () => section('issues', f.issues.every((x) => isOpen(x.i) || lastWord(f, x.i)) ? t('What was wrong during the job, who had it and how it ended. Each one has its page.') : t('What was wrong during the job, who had it and when it was closed. Each one has its page.'), `<ul>${ours.map(issue).join('')}</ul>${aside.length ? `<h3>${esc(t('Of options that do not count: {{n}}', { n: num(f, aside.length) }))}</h3>${para(t('They were found in a solution that is not the one of the job, and they are not in its numbers.'), 'm')}<ul>${aside.map(issue).join('')}</ul>` : ''}${f.bcf ? `<p class="m">${link(from, f.bcf, base(f.bcf))}: ${esc(t('all of them in one file, for a program of architects or engineers (BCF). To read them it is not needed.'))}</p>` : ''}`),
    rules: () => section('rules', t('What each model had to say of its pieces. A program of architects or engineers opens these files (IDS).'), `<ul>${f.rules.map(rule).join('')}</ul>`),
    plans: () => section('plans', t('The sheets that were laid on each floor.'), papers(f.plans)),
  }
  const head = `<p class="m">${esc(t('The folder of the end of the job'))}</p><h1>${esc(p.name)}</h1>${p.client ? para(t('For {{who}}', { who: p.client })) : ''}`
  const intro = `${para(t('Here is what the job left. Press any name to open it. No internet is needed, and no program of anybody to read these pages.'))}${f.parts > 1 ? para(t('This folder came in {{n}} ZIP files: all of them are unpacked in the same place, or some links do not open.', { n: num(f, f.parts) }), 'k') : ''}`
  const nav = `<nav aria-label="${esc(t('What is in it'))}"><ul>${shown.map((k) => `<li><a href="#${k}">${esc(own(k))}</a><br><span class="m">${esc(COUNT[k])}</span></li>`).join('')}<li><a href="#left">${esc(t('What is not here, and what was left open'))}</a></li><li><a href="#files">${esc(t('The table and the sums'))}</a></li></ul></nav>`
  const missing = `<section aria-labelledby="left"><h2 id="left">${esc(t('What is not here, and what was left open'))}</h2><ul>${forClient(f.left).map((l) => `<li>${esc(leftText(f.lang, l, 'client'))}</li>`).join('')}<li>${esc(t('Nor the tasks, the decisions on each version, the places where two models collide or the reports: they stay with whoever made this folder.'))}</li></ul></section>`
  const files = `<section aria-labelledby="files"><h2 id="files">${esc(t('The table and the sums'))}</h2><p>${link(from, 'index.csv', 'index.csv')}: ${esc(t('all the files in a table, one in each row, for a spreadsheet. The date of a photo is the day it was taken; of a model or a document, the day it was kept; of an issue, the day it was opened.'))}</p><p>${link(from, 'checksums.txt', 'checksums.txt')}: ${esc(t('the SHA-256 sum of each file. If a file changes, its sum is another one: that is how it is known that it is still as it was on the day of this folder.'))}</p>${para(t('To compare all of them at once, inside this folder: “{{linux}}” in Linux, “{{mac}}” in a Mac. In Windows, one by one: “{{windows}}”.', { linux: 'sha256sum -c checksums.txt', mac: 'shasum -a 256 -c checksums.txt', windows: 'certutil -hashfile index.csv SHA256' }), 'm')}${para(t('Files in this folder: {{n}}.', { n: num(f, f.files) }), 'm')}</section>`
  return page(f, `${p.name} · ${t('The folder of the end of the job')}`, head, intro + nav + shown.map((k) => BODY[k]()).join('') + missing + files)
}
