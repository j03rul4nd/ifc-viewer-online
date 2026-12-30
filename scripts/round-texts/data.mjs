// What the storage of the browser holds in each world of the text test. Written
// straight into it, so no engine runs. Two sets of the same shape: the usual
// one, and the hard one (names of 120 letters without a space, long German,
// millions, negatives, zeros, 5,000 rows, emoji, right to left).

const DAY = 864e5, now = Date.now()
const iso = (days) => new Date(now - days * DAY).toISOString()
const ymd = (days) => iso(days).slice(0, 10)
const N120 = 'Zentralkrankenhausverwaltungsgebäudeerweiterungsbauabschnittszusammenfassung'.repeat(2).slice(0, 120)
/** A GlobalId: 22 letters, always the same for the same words. */
const gid = (s) => { let h = 5381, out = ''; for (let k = 0; k < 22; k++) { for (const c of `${s}${k}`) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; out += '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'[h % 64] } return out }

const USUAL = {
  projects: ['Hospital Norte', 'Escuela Can Rull', 'Torre Diagonal', 'Viviendas Sants', 'Biblioteca Sud', 'Nave Zona Franca'], client: 'Ajuntament de Girona', people: ['Marta', 'Paco Ruiz', 'Li Wei'],
  file: (p, s, v) => `${p.slice(0, 4).toUpperCase()}-ZZ-XX-M3-${s}-0001_P0${v}.ifc`, el: (i) => ['Muro básico 20 cm', 'Puerta P-1.04', 'Pilar HEB 200', 'Ventana V-12', ''][i % 5], storey: (i) => ['Planta baja', 'Planta 1', 'Sótano -1'][i % 3],
  titles: ['Muros sin nombre', 'Puertas sin tipo', 'Pilares sin material', 'Conducto contra viga'], text: 'Los muros de la planta 1 no tienen nombre. Ponles el del plano A-104.', note: '¿Los de la planta baja también?', many: 1, spec: 'ids:Muros: resistencia al fuego', prices: { IFCWALL: 95, IFCDOOR: 410, IFCSLAB: 120 }, option: 'Losa aligerada',
}
const HARD = {
  projects: [N120, 'مستشفى الشمال 🏥 בית חולים צפון — Krankenhauserweiterung', 'Donaudampfschifffahrtsgesellschaftskapitänsgebäude mit Tiefgaragenerweiterung und Dachgeschossausbau', 'A', '新国立競技場周辺地区再開発計画建築工事監理業務委託', 'โครงการก่อสร้างอาคารผู้ป่วยนอกและศูนย์อุบัติเหตุฉุกเฉินโรงพยาบาลส่วนภูมิภาค'], client: 'Bundesanstalt für Immobilienaufgaben und Liegenschaftsverwaltungsangelegenheiten', people: ['Wolfeschlegelsteinhausenbergerdorff-Müller-Lüdenscheidt', 'فاطمة الزهراء 👷‍♀️', 'ณัฐกานต์ วัฒนศิริกุลชัย'],
  file: (p, s, v) => [`${N120.slice(0, 112)}_v${v}.ifc`, `מודל_אדריכלות_קומה_ראשונה_نموذج_🏗️🏥_${s}_v${v}.ifc`, `Tragwerksplanung (endgültig) FINAL final 2 – Kopie ${s} v${v}.ifc`][s.charCodeAt(0) % 3], el: (i) => [N120, 'Stahlbetonfertigteilstützenanschlussbewehrung Typ 7', 'باب مقاوم للحريق 🚪', '', 'น้ำทิ้งใต้พื้นชั้นที่ ๑ ปู่ย่ากู้'][i % 5], storey: (i) => ['Untergeschosstiefgaragenzwischenebene', 'ชั้นใต้ดินที่ ๒', '', 'الطابق الأول'][i % 4],
  titles: [N120, 'Brandschutzklassifizierungsnachweise fehlen an sämtlichen tragenden Außenwandkonstruktionen im Untergeschosstiefgaragenbereich', 'الأبواب بدون نوع 🚪 דלתות ללא סוג', 'ชื่อผนังไม่ถูกต้อง'], text: `${N120}\n${'Bitte die Feuerwiderstandsklassen sämtlicher Außenwandkonstruktionen ergänzen. '.repeat(6)}`, note: `${N120} ¿?`, many: 1000, spec: `ids:${N120}`, prices: { IFCWALL: 98765.43, IFCDOOR: 1234567, IFCSLAB: 0.01 }, option: N120.slice(0, 80),
}

const RULES = [['RULE_MISSING_TYPE', 'error', 'IfcDoor'], ['RULE_EMPTY_NAME', 'warning', 'IfcWall'], ['RULE_MISSING_MATERIAL', 'warning', 'IfcColumn'], ['RULE_EMPTY_PROPERTY_VALUE', 'info', 'IfcWindow'], ['RULE_DUPLICATE_GUID', 'error', 'IfcSlab'], ['RULE_COORDINATE_OFFSET', 'error', 'IfcProject']]
const WHYS = ['other-check', 'not-run', 'list-cut', 'no-findings', 'no-snapshot', 'not-recognised', 'repeated-id']
const NOTHING = { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 }

function roundOf(t, d, prev, o = {}) {
  const items = [], el = (state, i, c) => ({ g: gid(`${d.id}${state}${i}`), n: t.el(i), c, storey: t.storey(i), ...(i % 2 ? { tag: String(138584 + i) } : {}) })
  const add = (state, n, k, more = () => ({})) => { const [rule, severity, c] = typeof k === 'number' ? RULES[k] : [k, 'error', 'IfcWall']; for (let i = 0; i < n; i++) items.push({ id: `${state}${rule}${i}`, state, rule, severity, el: rule === 'RULE_COORDINATE_OFFSET' ? null : el(state + rule, i, c), m: rule === 'RULE_EMPTY_PROPERTY_VALUE' ? 'Property "FireRating" in Pset "Pset_WallCommon" has an empty or null value' : 'Element has no value', ...more(i) }) }
  if (prev && !o.quiet) {
    add('new', o.rows ?? 4, 0); add('new', 3, 1); add('new', 1, 5); add('new', 2, t.spec, () => ({ v: 'EI 60' })); add('same', 9, 1); add('same', 5, 3, (i) => (i ? {} : { count: { before: 1200 * t.many, after: 1100 * t.many } })); add('same', 2, 4)
    add('fixed', 6, 2); add('fixed', 2, 0); add('gone', 2, 1); WHYS.forEach((why, i) => items.push({ id: `u${i}`, state: 'unknown', rule: RULES[i % 5][0], severity: RULES[i % 5][1], el: el('u', i, RULES[i % 5][2]), m: 'x', why, ...(i % 2 ? { old: true } : {}) }))
  } else if (prev) { add('same', 3, 1); if (!o.all) add('fixed', 1, 2) } else { add('new', o.rows ?? 6, 1); add('new', 2, 0) }
  const counts = { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }
  for (const i of items) counts[i.state]++
  if (t.many > 1 && !o.quiet) { counts.same *= 98765; counts.fixed *= 12345 }
  const changes = []
  const change = (kind, key, params, n = 2, delta) => { for (let i = 0; i < n; i++) changes.push({ kind, kinds: [kind], el: el(`c${kind}${key}`, i, RULES[i % 5][2]), match: { method: 'guid', confidence: 1 }, summary: { key, params }, ...(delta ? { delta } : {}) }) }
  if (prev && !o.failure) {
    change('added', 'added', {}); change('removed', 'removed', {}); change('moved', 'moved_mm', { mm: 1234 * t.many, dir: 'N' }); change('moved', 'rotated_deg', { deg: 12.5, mm: 0, dir: '' }, 1); change('reshaped', 'height_mm', { before: 2700, after: 3100 * t.many, delta: 400 }); change('reshaped', 'volume_m3', { before: 12.5, after: 1.25 * t.many, pct: -90 }, 1)
    change('type_changed', 'type_changed', { before: t.el(0) || 'A', after: t.el(1) }); change('properties_changed', 'property_changed', { key: 'Pset_WallCommon.FireRating', before: 'EI 60', after: '—' }); change('properties_changed', 'property_changed', { key: 'Name', before: t.el(0), after: '—' }, 1); change('relations_changed', 'storey_changed', { before: t.storey(0), after: t.storey(1) }, 1)
  }
  const byKind = {}
  for (const c of changes) byKind[c.kind] = (byKind[c.kind] ?? 0) + (t.many > 1 ? 1234567 : 1)
  const q = (ifcClass, a, b, va, vb, ma = a, mb = b) => ({ ifcClass, countBefore: a, countAfter: b, volumeBefore: va, volumeAfter: vb, volumeMeasured: ma + mb, volumeTotal: a + b, measuredBefore: ma, measuredAfter: mb, sameUnmeasured: true })
  const k = t.many
  return {
    v: 1, id: d.id, projectId: d.project, fromId: prev?.id ?? null, stream: d.stream ?? '', at: d.at, items, counts, proposals: [], timings: { total: o.quiet ? 4200 : 125_000 },
    quantities: prev && !o.failure ? [q('IfcWall', 120 * k, 90 * k, 340.5 * k, 210.25 * k), q('IfcDoor', 0, 14 * k, 0, 1.2), q('IfcSlab', 12, 12, 1200.4 * k, 1234567.891, 10, 9), q('IfcWindow', 30, 30, 0, 0, 0, 0), q('IfcReinforcingBar', 5000 * k, 0, 44, 0)] : null,
    model: { failure: o.failure ?? (prev ? null : 'first'), ...(o.failure === 'unreadable' ? { detail: 'Line 48213: unexpected token «IFCBOOLEANCLIPPINGRESULT»' } : {}), changes, byKind, elements: { before: 1200, after: 1204 }, overlap: o.failure === 'other-model' ? 0.01 : 0.98, guidRegenerated: false, originShift: null, notCompared: o.quiet ? NOTHING : { noIdentity: 3 * k, unreadable: 12, noGeometry: 41 * k, meshOnly: 7, notRecognised: { before: 4, after: 5 } } },
    ...(o.sameProject ? { sameProject: true } : {}),
  }
}

/** `kind`: usual, hard, thirty (many projects), rows (5,000 of one rule), one (one of each), none. */
export function world(kind) {
  const t = kind === 'hard' ? HARD : USUAL, projects = [], rounds = [], issues = [], findings = [], runs = [], nodes = {}, blobs = [], shots = []
  let n = 0
  const keep = (d) => { d.fileId = `file-${d.id}`; nodes[d.fileId] = { id: d.fileId, kind: 'file', name: d.fileName, parent: null, size: d.size, type: 'ifc', status: 'wip', added: d.at, addedBy: 'm1' }; blobs.push(d.fileId) }
  const issue = (p, o) => { n++; const g = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`; issues.push({ guid: g, n: t.many > 1 ? 1_000_000 + n : n, title: t.titles[n % t.titles.length], description: t.text, status: 'open', priority: ['normal', 'high', 'critical', 'low'][n % 4], assignee: t.people[n % 3], author: 'Joel', created: iso(20), updated: iso(9), due: ymd(n % 2 ? 3 : -4), projectId: p.id, elements: [0, 1, 2, 3, 4, 5].map((i) => ({ g: gid(`i${n}${i}`), n: t.el(i), c: RULES[i % 5][2] })), viewpoints: [], comments: [], events: [{ at: iso(20), by: 'Joel', what: 'created' }], ...o }); return issues.at(-1) }
  const project = (id, name, chains, o = {}) => {
    const p = { id, name, client: o.client ?? t.client, discipline: '', check: o.check ?? { kind: 'profile', id: 'quality' }, minScore: o.min ?? null, created: iso(60), updated: iso(projects.length * 0.1), deliveries: [], ...(o.archived ? { archived: true } : {}), ...(o.example ? { example: true } : {}), ...(o.lines ? { lines: o.lines } : {}), ...(o.prices ? { prices: { currency: 'EUR', prices: Object.fromEntries(Object.entries(t.prices).map(([k, v]) => [k, { unit: k === 'IFCSLAB' ? 'm3' : 'unit', price: v }])), updated: iso(2) } } : {}) }
    projects.push(p)
    chains.forEach(([code, versions, ro = {}], c) => {
      for (let v = 1; v <= versions; v++) {
        const prev = p.deliveries.filter((d) => (d.stream ?? '') === (c ? code : '')).at(-1), last = v === versions, own = typeof ro === 'function' ? ro(v) : last ? ro : { quiet: true }
        const d = { id: `${id}-${code.replace(/\W/g, '')}-${v}`, label: `v${v}`, at: iso((versions - v) * 7 + c * 0.2 + projects.length * 0.05), fileName: t.file(name, code[0], v), size: 48e6 * (c + 1), sha256: `${id}${code}${v}`, score: o.scores?.[v - 1] ?? 70 + ((v * 7 + c * 5) % 28), total: t.many > 1 ? 4_812_345 - v : 120 - v, errors: 3 * t.many, warnings: 100, byRule: { RULE_EMPTY_NAME: 60 * t.many, RULE_MISSING_TYPE: 60, RULE_EMPTY_PROPERTY_VALUE: 0 }, newIssues: 4 * t.many, fixedIssues: 9 * t.many, checkKey: 'profile:quality', ...(c ? { stream: code } : {}), trade: code[0], ...(own.note ? { note: t.text } : {}), ...(own.recount ? { recount: true } : {}) }
        if (own.files) keep(d)
        p.deliveries.push(d)
        if (own.missing) continue
        const r = roundOf(t, { ...d, project: id }, own.stale ? { id: 'somebody-else' } : prev, own)
        findings.push([d.id, r.items.filter((i) => i.state === 'new' || i.state === 'same').slice(0, 400).map((i) => ({ r: i.rule, s: i.severity, g: i.el?.g ?? null, c: i.el?.c ?? '', n: i.el?.n ?? '', m: i.m }))])
        if (own.ask && prev) for (const [k, suggest] of ['resolve', 'reopen', 'ask', 'resolve', 'resolve', 'reopen'].entries()) {
          const i = issue(p, { status: suggest === 'reopen' ? 'resolved' : 'open', origin: { deliveryId: prev.id, label: prev.label, rule: RULES[k % 3][0], checkKey: 'profile:quality', ...(c ? { stream: code } : {}) } })
          const done = k > 3 && { done: { what: k === 4 ? 'resolved' : 'reopened', at: iso(0), by: k === 4 ? t.people[1] : d.label } }
          if (done) i.status = k === 4 ? 'resolved' : 'open'
          const pic = k === 0 || k === 4 ? { shots: { before: `${d.id}:${i.guid}:before`, after: `${d.id}:${i.guid}:after` } } : {}
          for (const key of Object.values(pic.shots ?? {})) shots.push(key)
          r.proposals.push({ guid: i.guid, n: i.n, title: i.title, assignee: i.assignee, suggest, left: suggest === 'resolve' ? 0 : 3 * t.many, of: 5 * t.many, gone: k === 2 ? 1 : 0, unknown: k === 2 ? 2 : 0, now: [gid('a')], before: [gid('a')], ...pic, ...done })
        }
        rounds.push(r)
      }
    })
    return p
  }
  const answers = (p, d) => { for (const [k, what] of ['done', 'question', 'not-mine'].entries()) issue(p, { due: null, said: [{ id: `s${n}`, at: iso(0), by: t.people[k], what, label: d.label, deliveryId: d.id, note: t.note }] }) }
  const crossed = (p, streams, o = {}) => {
    const sides = streams.map((s) => { const d = p.deliveries.filter((x) => (x.stream ?? '') === s).at(-1); return { deliveryId: d.id, stream: s, label: d.label, fileName: d.fileName } }), clashes = []
    const end = (d, k, i, c, s = 0) => ({ d, g: gid(`x${d}${k}${i}`), n: t.el(i + k.length), c, s: t.storey(s), t: `${c.slice(3)} ${t.el(1)}`, z: s * 3 })
    const hit = (a, b, depth, z = 0, more = {}) => clashes.push({ a, b, kind: 'hard', depth, at: [clashes.length * 7 % 40, clashes.length * 3 % 25, z], mid: z + 2.4, rel: [0.1, 0, 0.2], ...more })
    if (!o.none) {
      for (let i = 0; i < (o.many ?? 6); i++) hit(end(0, 'big', 0, 'IfcWall'), end(1, 'pipe', i, 'IfcPipeSegment'), 0.02 + i * 0.01)
      for (let s = 0; s < 3; s++) hit(end(0, 'beam', s, 'IfcBeam', s), end(1, 'duct', s, 'IfcDuctSegment', s), 0.11, s * 3)
      for (let i = 0; i < 3; i++) hit(end(0, 'col', i, 'IfcColumn', 1), end(1, 'tray', i, 'IfcCableCarrierSegment', 1), i ? 0.4 : 1234.5, 3.2)
      hit(end(0, 'dup', 1, 'IfcDoor'), end(1, 'dup', 1, 'IfcDoor'), undefined, 0, { kind: 'duplicate' }); hit(end(0, 'one', 2, 'IfcSlab', 2), end(1, 'one', 3, 'IfcValve', 2), undefined, 6)
    }
    runs.push({ v: 1, id: o.id ?? sides[0].deliveryId, projectId: p.id, at: iso(0.1), sides: o.old ? sides.map((s, i) => (i ? { ...s, deliveryId: 'older', label: 'v0' } : s)) : sides, clashes, total: clashes.length * (o.cut ? 98765 : 1), ...(o.cut ? { cut: true } : {}), causes: null, notChecked: o.clean ? [] : [{ side: { deliveryId: 'z', stream: 'P', label: 'v2', fileName: t.file('Zeta', 'P', 2) }, why: 'too-big' }, { side: { deliveryId: 'y', stream: 'E', label: 'v1', fileName: t.file('Yota', 'E', 1) }, why: 'no-file' }], noShape: o.clean ? 0 : 23 * t.many, noShapeOf: { IfcWall: 20, IfcDoor: 3 }, byDesign: { twice: 12 * t.many, covering: 3, mounted: 4, embedded: 5 }, tolerance: 0.01, ms: 41_000 })
  }

  if (kind === 'usual' || kind === 'hard') {
    const p = project('p0', t.projects[0], [['A', 3, { ask: true, note: true }], ['S', 2, {}], ['M', 1, {}], ...(kind === 'hard' ? [['E', 2, {}], ['P', 2, { quiet: true }], ['F', 1, {}], ['C', 2, { missing: true }]] : []), ['S~oB', 1, {}]], { min: 85, prices: true, scores: [61, 78, 74], lines: [{ id: 'S~oB', name: t.option, who: t.people[0], at: iso(3), from: 'p0-S-2' }] })
    answers(p, p.deliveries[1])
    issue(p, { assignee: '' })
    crossed(p, ['', 'S'], kind === 'hard' ? { cut: true } : {})
    project('p1', t.projects[1], [['A', 3, { missing: true }], ['S', 2, { quiet: true }]])
    project('p2', t.projects[2], [['A', 2, { quiet: true }], ['M', 2, { failure: 'other-model' }]])
    project('p3', t.projects[3], [['A', 2, { quiet: true, all: true }]], { client: '' })
    project('p4', t.projects[4], [['A', 2, {}]], { archived: true })
    project('p5', t.projects[5], [])
    // One version for each way a comparison can go wrong.
    const bad = [{}, { failure: 'no-file' }, { failure: 'unreadable' }, { failure: 'too-big' }, { failure: 'skipped' }, { failure: 'other-model' }, { failure: 'other-model', sameProject: true }, { missing: true }, { stale: true }, { quiet: true, files: true }, { files: true }]
    project('p6', t.projects[2].slice(0, 60), [['A', bad.length, (v) => bad[v - 1]]])
    const none = project('p7', 'Zero', [['A', 1, { quiet: true }], ['S', 1, { quiet: true }]])
    crossed(none, ['', 'S'], { none: true, clean: true })
    issue({ id: undefined }, {})
  }
  if (kind === 'thirty') for (let i = 0; i < 30; i++) project(`p${i}`, `${t.projects[i % 6]} ${i + 1}`, ['A', 'S', 'M'].slice(0, 1 + (i % 3)).map((s) => [s, 3, i % 4 ? {} : { missing: true }]))
  if (kind === 'rows') { const p = project('p0', t.projects[0], [['A', 100, { rows: 5000 }], ['S', 1, {}]]); crossed(p, ['', 'S'], { many: 400 }) }
  if (kind === 'one') { const p = project('p0', t.projects[0], [['A', 2, { rows: 1 }]], { example: true }); issue(p, {}) }
  if (kind === 'calm') { project('p0', t.projects[0], [['A', 2, { quiet: true, all: true }]]); }

  return {
    local: { ...(projects.length ? { 'ifc:workspace-projects:v1': JSON.stringify({ v: 1, projects }), 'ws-tours-seen': '["overview"]' } : {}), ...(Object.keys(nodes).length ? { 'ifc:workspace-cde:v1': JSON.stringify({ nodes }) } : {}), ...(kind === 'calm' ? { 'ifc:workspace-last-backup:v1': iso(0) } : {}) },
    dbs: [
      ['ifc-workspace-rounds', 1, [['rounds'], ['snapshots'], ['shots']], { rounds: rounds.map((r) => [r.id, r]), shots: shots.map((k) => [k, '@picture']) }],
      ['ifc-workspace-issues', 1, [['issues', 'guid'], ['pictures'], ['meta']], { issues: issues.map((i) => [null, i]) }],
      ['ifc-workspace-projects', 1, [['issues']], { issues: findings }],
      ['ifc-workspace-round-clash', 1, [['runs', 'id']], { runs: runs.map((r) => [null, r]) }],
      ['ifc-workspace-cde', 2, [['blobs'], ['covers']], { blobs: blobs.map((k) => [k, '@file']) }],
    ],
  }
}

/** The text of an IFC small enough to be written here: what the way in reads before any engine. */
export const ifc = (name, project, mark) => `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('${mark}','2026-12-01T10:00:00',('A'),('B'),'','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n#1=IFCPROJECT('${gid(project)}',$,'${name}',$,$,$,$,$,$);\n${Array.from({ length: 6 }, (_, i) => `#${i + 2}=IFCWALL('${gid(mark + i)}',$,'W${i}',$,$,$,$,$,$);`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`
export const N = { usual: USUAL, hard: HARD }
