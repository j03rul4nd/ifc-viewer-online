// ─── Six beginnings ─────────────────────────────────────────────────────────
// What a company of each kind usually writes in its minutes and its lists, few
// and ours: from where each one comes is in docs/YOURS.md. It is never written
// over what somebody said, and two people who take the same one have it once.

import type { Col } from '../work/work-all'
import { BLOCKS, sayOrder, type Block } from './arrange'
import { everyField, sayField, type Field, type FieldKind, type On } from './fields'
import { kitText } from './kit-words'
import { stepsOf, type Step } from './steps'
import { cell, type Cells, type Changes } from './store'
import type { Word } from './terms'

export const KITS = ['architect', 'engineering', 'builder', 'siteDirection', 'developer', 'facilities'] as const
export type KitId = (typeof KITS)[number]
type KitField = readonly [id: string, name: string, kind: FieldKind, on: readonly On[], more?: { unit?: string; list?: readonly string[] }]
export interface Kit { id: KitId; steps: ReadonlyArray<readonly [name: string, of: Col]>; fields: readonly KitField[]; order: readonly Block[]; fold: readonly Block[]; /** What it proposes to call things: said by language, in ./kit-terms. */ words: readonly string[] }
const P: On[] = ['problem'], PT: On[] = ['problem', 'task']
export const KIT: Record<KitId, Kit> = {
  architect: { id: 'architect', words: [], steps: [['To do', 'todo'], ['Drawing it', 'doing'], ['Waiting for the client', 'doing'], ['To look over', 'review'], ['Approved', 'done']], order: ['asks', 'waits', 'graphs', 'way', 'projects', 'week', 'site'], fold: ['site'],
    fields: [['stage', 'Stage', 'list', PT, { list: ['Concept', 'Basic design', 'Detailed design', 'Site'] }], ['answer', 'Answer from', 'company', PT], ['sheet', 'Sheet', 'text', P], ['approved', 'Approved on', 'day', ['document']], ['job', 'Job number', 'text', ['project']]] },
  engineering: { id: 'engineering', words: [], steps: [['To do', 'todo'], ['Working on it', 'doing'], ['Waiting for data', 'doing'], ['Being checked', 'review'], ['Issued', 'done']], order: ['asks', 'waits', 'graphs', 'way', 'week', 'projects', 'site'], fold: ['site'],
    fields: [['system', 'System', 'list', PT, { list: ['Structure', 'Heating and air', 'Water', 'Electricity', 'Fire'] }], ['good', 'What it is good for', 'list', ['document'], { list: ['Coordination', 'Information', 'Review and comment', 'Stage approval', 'Accepted'] }], ['checked', 'Checked by', 'person', ['document']], ['calculation', 'Calculation', 'text', PT], ['job', 'Job number', 'text', ['project']]] },
  builder: { id: 'builder', words: ['issue'], steps: [['To do', 'todo'], ['With the trade', 'doing'], ['On site', 'doing'], ['To look at again', 'review'], ['Closed', 'done']], order: ['asks', 'waits', 'site', 'graphs', 'way', 'week', 'projects'], fold: [],
    fields: [['company', 'Company', 'company', PT], ['where', 'Where', 'text', P], ['promised', 'Promised for', 'day', P], ['cause', 'Cause', 'list', P, { list: ['Design', 'Work done', 'Material', 'Use'] }], ['cost', 'Cost', 'number', P, { unit: '€' }]] },
  siteDirection: { id: 'siteDirection', words: [], steps: [['Written down', 'todo'], ['Told to the builder', 'doing'], ['To check on site', 'review'], ['Closed', 'done']], order: ['asks', 'waits', 'site', 'week', 'graphs', 'way', 'projects'], fold: [],
    fields: [['kind', 'What kind', 'list', P, { list: ['Instruction', 'Fault in the work', 'Safety', 'Question'] }], ['company', 'Company', 'company', PT], ['told', 'Told on', 'day', P], ['book', 'In the site book', 'yes', P], ['job', 'Job number', 'text', ['project']]] },
  developer: { id: 'developer', words: [], steps: [['Received', 'todo'], ['With the builder', 'doing'], ['To be accepted', 'review'], ['Closed', 'done']], order: ['asks', 'waits', 'projects', 'graphs', 'week', 'way', 'site'], fold: ['way', 'site'],
    fields: [['unit', 'Home or unit', 'text', P], ['pays', 'Who pays', 'list', P, { list: ['Us', 'Builder', 'Insurance'] }], ['cost', 'Cost', 'number', P, { unit: '€' }], ['buyer', 'Buyer told', 'yes', P], ['licence', 'Licence', 'text', ['project']]] },
  facilities: { id: 'facilities', words: ['issue', 'task', 'project'], steps: [['Received', 'todo'], ['Given to somebody', 'todo'], ['Working on it', 'doing'], ['Waiting for parts', 'doing'], ['To look at again', 'review'], ['Closed', 'done']], order: ['asks', 'waits', 'week', 'projects', 'graphs', 'way', 'site'], fold: ['way', 'site'],
    fields: [['equipment', 'Equipment', 'text', PT], ['cause', 'Cause', 'list', P, { list: ['Wear', 'Breakdown', 'Bad use'] }], ['stopped', 'Out of service', 'yes', P], ['cost', 'Cost', 'number', PT, { unit: '€' }], ['warranty', 'Under warranty until', 'day', P]] },
}

/** What each kind calls things, one/several/gender: only where the trade does say it so. */
const TERMS: Partial<Record<KitId, Record<string, Record<string, string>>>> = {
  builder: { issue: { en: 'defect/defects', es: 'defecto/defectos/m', ca: 'defecte/defectes/m', fr: 'réserve/réserves/f', de: 'Mangel/Mängel/m', it: 'difetto/difetti/m', pt: 'defeito/defeitos/m', ja: '不具合', zh: '缺陷', th: 'ข้อบกพร่อง' } },
  facilities: {
    issue: { en: 'request/requests', es: 'aviso/avisos/m', ca: 'avís/avisos/m', fr: 'demande/demandes/f', de: 'Meldung/Meldungen/f', it: 'segnalazione/segnalazioni/f', pt: 'pedido/pedidos/m', ja: '依頼', zh: '报修', th: 'คำขอ' },
    task: { en: 'work order/work orders', es: 'orden de trabajo/órdenes de trabajo/f', ca: 'ordre de treball/ordres de treball/f', fr: 'ordre de travail/ordres de travail/m', de: 'Arbeitsauftrag/Arbeitsaufträge/m', it: 'ordine di lavoro/ordini di lavoro/m', pt: 'ordem de trabalho/ordens de trabalho/f', ja: '作業指示', zh: '工单', th: 'ใบสั่งงาน' },
    project: { en: 'building/buildings', es: 'edificio/edificios/m', ca: 'edifici/edificis/m', fr: 'bâtiment/bâtiments/m', de: 'Gebäude/Gebäude/n', it: 'edificio/edifici/m', pt: 'edifício/edifícios/m', ja: '建物', zh: '建筑', th: 'อาคาร' },
  },
}
export function kitWord(kit: KitId, term: string, lang: string): Word | null {
  const s = TERMS[kit]?.[term]?.[lang.slice(0, 2)]; if (!s) return null
  const [one, more = one, g = ''] = s.split('/'); return { one: one!, more: more!, g: g as Word['g'] }
}
export const kitSteps = (kit: KitId, lang: string): Step[] => KIT[kit].steps.map(([name, of], n) => ({ id: `${kit}-${n}`, name: kitText(lang, name), of }))
export const kitFields = (kit: KitId, lang: string): Field[] => KIT[kit].fields.map(([id, name, kind, on, more]) => ({ id: `kit-${id}`, name: kitText(lang, name), kind, on: [...on], ...(more?.unit ? { unit: more.unit } : {}), ...(more?.list ? { options: more.list.map((x) => ({ id: x.toLowerCase().replace(/\W+/g, '-'), name: kitText(lang, x) })) } : {}) }))
/** It shows Today in another order than ours. When it does not, nothing is offered and nothing is written. */
export const kitMoves = (kit: KitId): boolean => KIT[kit].fold.length > 0 || KIT[kit].order.join() !== BLOCKS.join()
export const kitOrder = (kit: KitId): Array<{ id: Block; fold: boolean; away: boolean }> => KIT[kit].order.map((id) => ({ id, fold: KIT[kit].fold.includes(id), away: false }))

export interface Picked { words?: Record<string, Word>; steps: boolean; fields: ReadonlySet<string>; order: boolean }
/** What of a beginning has no place here, because somebody already said another thing. */
export function takenBy(c: Cells, kit: KitId, lang: string): { steps: boolean; order: boolean; fields: Set<string> } {
  const said = everyField(c), names = new Set(said.map((f) => f.name.toLowerCase())), ids = new Set(said.map((f) => f.id))
  return { steps: stepsOf(c).from !== 'ours', order: BLOCKS.some((b) => cell(c, `today/${b}`)), fields: new Set(kitFields(kit, lang).filter((f) => ids.has(f.id) || names.has(f.name.toLowerCase())).map((f) => f.id)) }
}
/** The cells that a beginning writes: only the ones that nobody had. */
export function takeKit(c: Cells, kit: KitId | null, p: Picked, lang: string): Changes {
  const out: Changes = {}, l = lang.slice(0, 2)
  for (const [term, w] of Object.entries(p.words ?? {})) if (!cell(c, `word/${term}/${l}`)) out[`word/${term}/${l}`] = w
  if (!kit) return out
  const had = takenBy(c, kit, lang)
  if (p.steps && !had.steps) kitSteps(kit, lang).forEach((s, n) => Object.assign(out, { [`step/${s.id}/name`]: s.name, [`step/${s.id}/of`]: s.of, [`step/${s.id}/n`]: n, ...(cell(c, `step/${s.id}/off`) ? { [`step/${s.id}/off`]: null } : {}) }))
  const n = everyField(c).length
  kitFields(kit, lang).forEach((f, k) => { if (p.fields.has(f.id) && !had.fields.has(f.id)) Object.assign(out, sayField(c, f, n + k)) })
  if (p.order && !had.order) Object.assign(out, sayOrder(kitOrder(kit)))
  return out
}
