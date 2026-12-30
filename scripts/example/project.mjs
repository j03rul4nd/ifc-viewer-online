// The work of the example, done by the program itself: runs in the page of the dev
// server (./make-pack.mjs), with the clock at the day of each thing. The words are
// marks (`§key§`): whoever opens the example reads them in their language.

const load = (x) => import(/* @vite-ignore */ `/src/lib/${x}`)
const M = (k) => `§${k}§`
const project = async () => { const { loadProjects } = await load('workspace/projects/store.ts'); return loadProjects().find((p) => p.example) }
const last = (p, s) => p.deliveries.filter((d) => (d.stream ?? '') === s).pop()

/** Tag → GlobalId and class, of all the files of a version. */
export const thingsOf = (texts) => texts.flatMap((t) => t.split('\n').flatMap((l) => { const m = /^#\d+=(IFC[A-Z]+)\('([^']{22})',#\d+,.*?,'([A-Z]-[^']+)'/.exec(l); return m ? [{ c: m[1], g: m[2], tag: m[3] }] : [] }))

export async function version({ name, text, stream, by }) {
  const { openFile, prepareRound } = await load('workspace/round/prepare.ts'), p = await project()
  let to = { projectId: p?.id, stream }
  if (!p) {
    const { askSet } = await load('workspace/example/corner/asks.ts'), { changeRuleSets, ruleSetCheck } = await load('workspace/rules/store.ts'), set = askSet(new Date().toISOString().slice(0, 10))
    changeRuleSets((l) => [...l, set]); to = { newProject: { name: M('name'), discipline: 'A', check: await ruleSetCheck(set), example: true } }
  }
  const opened = await openFile(new File([text], name)), r = await prepareRound({ opened, to, by, droppedAt: Date.now() })
  if (!r.ok) throw new Error(`${name}: ${r.why}`)
  return r.delivery.id
}
/** Somebody looked: both models are drawn from the same zero. */
export async function seated({ stream, by }) {
  const p = await project(), { tellRows } = await load('evidence/rows.ts'), { positionId } = await load('evidence/positions.ts')
  await tellRows(p.id, by, 'person', [{ id: positionId(stream), kind: 'position', set: { stream, from: last(p, stream).id, why: 'seen', dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] } }])
}
export async function crossed({ stream }) {
  const p = await project(), { runRoundClash } = await load('workspace/round-clash/run.ts'), r = await runRoundClash({ project: p, deliveryId: last(p, stream).id })
  return { total: r.total, first: r.causes[0] && [...new Set(r.causes[0].classes)].sort().join(), notChecked: r.notChecked }
}
export async function issueOfRule({ stream, ask, title, text, who, by, due, high }) {
  const p = await project(), d = last(p, stream), { getFindings } = await load('workspace/projects/store.ts'), { fromRule, newIssue } = await load('workspace/issues/model.ts'), { changeIssues } = await load('workspace/issues/store.ts'), found = await getFindings(d.id)
  const rule = found.find((x) => x.r.includes(M(ask)))?.r; if (!rule) throw new Error(`${ask}: ${[...new Set(found.map((x) => x.r))]}`)
  await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: M(title), description: M(text), assignee: who, due, ...fromRule(p, d, rule, found), ...(high ? { priority: 'high' } : {}) }, next(), by)] }))
}
/** Of the first one, that is the one that anybody sees. The others are found, and nobody has them yet: that is for whoever tries it. */
export async function issueOfClash({ stream, title, text, who, by, due }) {
  const p = await project(), { loadClashRun } = await load('workspace/round-clash/store.ts'), { createClashIssues } = await import('/src/components/workspace/sections/round/clash/create.ts'), { patchIssue } = await load('workspace/issues/model.ts'), { changeIssues } = await load('workspace/issues/store.ts'), run = await loadClashRun(last(p, stream).id)
  const r = await createClashIssues(run, run.causes.slice(0, 1).map((cause) => ({ cause, title: M(title), description: M(text) })), who, by), mine = new Set(r.made.map((i) => i.guid))
  await changeIssues((l) => ({ issues: l.map((i) => (mine.has(i.guid) ? patchIssue(i, { due, priority: 'high' }, by) : i)) })); return r.made.length
}
export async function answer({ title, text, by, status }) {
  const { patchIssue, addComment } = await load('workspace/issues/model.ts'), { changeIssues } = await load('workspace/issues/store.ts')
  await changeIssues((l) => ({ issues: l.map((i) => { if (i.title !== M(title)) return i; const x = text ? addComment(i, M(text), by) : i; return status ? patchIssue(x, { status }, by) : x }) }))
}
export async function issueOfPhoto({ photo, title, text, who, by, due, tags, things }) {
  const p = await project(), { newIssue } = await load('workspace/issues/model.ts'), { changeIssues } = await load('workspace/issues/store.ts'), { evidenceOf } = await load('evidence/store.ts'), proof = (await evidenceOf(p.id)).proofs.find((x) => x.name === photo)
  await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: M(title), description: M(text), assignee: who, due, projectId: p.id, model: 'M', elements: things.filter((t) => tags.includes(t.tag)).map((t) => ({ g: t.g, n: t.tag, m: 'M' })), site: { proof: proof.id } }, next(), by)] }))
}
export async function task({ title, text, who, by, due, state }) {
  const p = await project(), { createWork, setState } = await load('workspace/work/model.ts'), { loadWork, saveWork } = await load('workspace/work/store.ts')
  let [l, i] = createWork(loadWork() ?? [], { title: M(title), body: text ? M(text) : '', author: by, assignees: [who], due, projectId: p.id }); if (state) l = setState(l, i.n, state, who); saveWork(l)
}

// ── The days of the job ───────────────────────────────────────────────────────
/** From, to, in days counted from the day on which the example is opened. */
function daysOf(t) {
  const at = { B: 0, 0: 1, 1: 2, 2: 3, R: 4 }[/^[A-Z]-([B012R])/.exec(t.tag)?.[1]] ?? 1
  if (/COLUMN|BEAM|SLAB|FOOTING|STAIR|MEMBER|PILE/.test(t.c) && !/^R-/.test(t.tag)) return [[-84, -66], [-64, -50], [-48, -34], [-32, -18], [-8, 0]][at]
  if (/^W-\d\.1/.test(t.tag)) return [[-40, -34], [-14, -8], [-7, 1], [2, 8], [2, 8]][at]
  if (t.c === 'IFCWALL') return [[-60, -50], [-30, -20], [-19, -8], [-5, 3], [-2, 5]][at]
  if (/WINDOW|SHADING/.test(t.c)) return [[-8, -4], [-14, -9], [-6, 0], [4, 9], [4, 9]][at]
  if (/^R-/.test(t.tag)) return [-4, 6]
  if (/DUCT|PIPE/.test(t.c)) return [[-14, -8], [-12, -6], [-5, 3], [4, 12], [4, 12]][at]
  if (t.c === 'IFCDOOR') return [20, 28]
  if (t.c === 'IFCCOVERING') return [24, 34]
  if (t.c === 'IFCGEOGRAPHICELEMENT') return [42, 48]
  return [28, 42]
}
export const later = ([a, b], end) => { const n = a <= -9 ? 0 : a < 0 ? 4 : a < 12 ? 7 : end; return [a + n, b + n] }
export async function plan({ files, by, second }) {
  const p = await project(), { tellRows } = await load('evidence/rows.ts'), { daysId } = await load('workspace/build/said.ts'), { isoDay } = await load('workspace/build/days.ts'), today = isoDay(second.today)
  let first = Infinity, end = -Infinity
  await tellRows(p.id, by, 'person', Object.entries(files).map(([stream, text]) => ({ id: daysId(stream), kind: 'days', set: { stream, from: 'table', way: '', set: '', name: '', order: [], days: 'ymd', file: `${M('plan')} ${second.on ? 2 : 1}.xlsx`, lost: 0, rows: thingsOf([text]).filter((t) => t.c !== 'IFCSPACE').map((t) => { const [a, b] = second.on ? later(daysOf(t), second.on) : daysOf(t); first = Math.min(first, a); end = Math.max(end, b); return [t.g, today + a, today + b] }) } })))
  return { first, end }
}
export async function done({ stream, text, test, day, by, photos = [] }) {
  const p = await project(), { sayBuilt } = await load('workspace/round-built/said.ts'), { evidenceOf } = await load('evidence/store.ts'), proofs = (await evidenceOf(p.id)).proofs.filter((x) => photos.includes(x.name)).map((x) => x.id), re = new RegExp(test)
  const ids = thingsOf([text]).filter((t) => t.c !== 'IFCSPACE' && re.test(t.tag)).map((t) => t.g); await sayBuilt(p.id, by, { state: 'done', ids, d: last(p, stream).id, s: stream, day, ...(proofs.length ? { proof: proofs } : {}) }); return ids.length
}

// ── The site ──────────────────────────────────────────────────────────────────
/** Where a point of the building falls in a photo, 0 to 1 from its top left corner. */
function falls(axes, pose, at) {
  const v = at.map((c, i) => c - pose.eye[i]), on = (a) => v[0] * a[0] + v[1] * a[1] + v[2] * a[2], z = on(axes.ahead), f = 0.5 / Math.tan((pose.field * Math.PI) / 360)
  return z < 0.4 ? null : { u: 0.5 + (f * on(axes.right)) / z, v: 0.5 - (f * pose.shape * on(axes.up)) / z }
}
export async function visit({ photos, by, corners }) {
  const p = await project(), { takePhotos } = await load('evidence/take.ts'), { evidenceOf, say } = await load('evidence/store.ts'), { axesOf } = await load('evidence/camera.ts'), d = last(p, '').id
  const file = (x) => new File([Uint8Array.from(atob(x.data), (c) => c.charCodeAt(0))], x.name, { type: 'image/jpeg' }), when = new Map(photos.map((x) => [x.name, `${x.day}T${x.hour}:00`]))
  await takePhotos(p.id, photos.map(file), by, () => undefined, undefined, (f) => ({ at: when.get(f.name) }))
  const all = (await evidenceOf(p.id)).proofs, out = []
  for (const x of photos) {
    const proof = all.find((y) => y.name === x.name), axes = axesOf(x.pose), seen = corners.flatMap((at) => { const q = falls(axes, x.pose, at); return q && q.u > 0.04 && q.u < 0.96 && q.v > 0.04 && q.v < 0.96 ? [{ ...q, at, far: Math.hypot(...at.map((c, i) => c - x.pose.eye[i])) }] : [] }).sort((a, b) => a.far - b.far)
    const pairs = []; for (const q of seen) if (pairs.length < 6 && pairs.every((o) => Math.hypot(o.u - q.u, o.v - q.v) > 0.12)) pairs.push({ u: q.u, v: q.v, at: q.at })
    await say(p.id, by, new Map([[proof.id, [{ what: 'camera', d, value: { ...x.pose, pairs, px: 1.2, metres: 0.08, degrees: 0.4, free: 'known' } }, { what: 'storey', value: x.storey, how: 'by-hand' }, ...(x.note ? [{ what: 'note', value: M(x.note) }] : [])]]]))
    out.push([x.name, proof.read.at, pairs.length, Object.keys(proof.kept)])
  }
  return out
}
/** The lines of a floor as the program cuts it, to draw its sheet with. */
export async function linesOf({ stream, storey }) {
  const p = await project(), d = last(p, stream), { siteModelOf } = await load('evidence/site-model.ts'), { localCdeStore } = await load('workspace/cde/store.ts'), m = await siteModelOf(d.id, () => localCdeStore.getBlob(d.fileId)), s = m.plans.find((x) => x.storey.name === storey)
  return { origin: s.origin, lines: Array.from(s.lines), classes: Array.from(s.of, (e) => s.elements[e].c) }
}
export async function sheet({ name, data, storey, pairs, by }) {
  const p = await project(), { attachFiles } = await load('evidence/attach.ts'), { setMap } = await load('evidence/store.ts'), r = await attachFiles(p.id, [new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type: 'application/pdf' })], null, by)
  await setMap(p.id, { over: [{ id: 'example-sheet', proof: r.ids[0], page: 1, name: name.replace(/\.pdf$/, ''), storey, d: last(p, '').id, pairs, opacity: 0.7, on: true, at: new Date().toISOString(), by }] }); return r
}

// ── What is taken away ────────────────────────────────────────────────────────
/** The pictures of the screens that are seen first. Made at the size of always, and without their clip. */
export async function covers() {
  const { watch, partsOf } = await load('covers/covers.ts'), { recipeOf } = await load('covers/recipes.ts'), { keyOf } = await load('covers/keys.ts'), { storedIssues } = await load('workspace/issues/store.ts'), { getPicture } = await load('covers/store.ts'), p = await project(), of = [{ kind: 'project', project: p }, { kind: 'clash', project: p }]
  for (const s of ['', 'S']) of.push({ kind: 'changes', project: p, delivery: last(p, s) })
  for (const issue of await storedIssues()) if (issue.status !== 'closed' && issue.elements.length) of.push({ kind: 'issue', project: p, issue })
  const b64 = async (b) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }, out = new Map(), none = []
  for (const theme of ['light', 'dark']) for (const o of of) {
    const s = await new Promise((ok) => { const w = watch(o, theme, (x) => { if (x.is === 'here' || x.is === 'none') setTimeout(() => { w.stop(); ok(x) }, 0) }); setTimeout(() => ok({ is: 'none', why: 'late' }), 60000) })
    if (s.is !== 'here') { none.push(`${o.kind} ${o.issue?.title ?? ''} ${s.why}`); continue }
    // In another language its files are others, and so is its name: with what it is made of, ./pack makes it again.
    const parts = partsOf(await recipeOf(o), theme, null); if (keyOf(parts) !== s.picture.key) throw new Error(`${o.kind}: another name`)
    const { image, row, clip: _c, ...rest } = (await getPicture(s.picture.key)) ?? s.picture; out.set(s.picture.key, { ...rest, parts, noClip: undefined, type: image.type, image: await b64(image), ...(row ? { row: await b64(row) } : {}) })
  }
  return { pictures: [...out.values()], none }
}
export async function copy() {
  const p = await project(), { makeFullBackup } = await load('workspace/projects/full-backup.ts'), r = await makeFullBackup(undefined, p.id), u = new Uint8Array(await r.blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768))
  return { zip: btoa(s), project: p, missing: r.missing, hollow: r.hollow }
}
