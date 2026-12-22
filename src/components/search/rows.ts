// ─── What the search box lists ────────────────────────────────────────────────
// One question in, ranked rows out. No React and no stores: the box passes in
// what is loaded, so every answer can be tested as data.

import type { TFunction } from 'i18next'
import { getRuleLabel, type SelectedInfo, type SpatialNode, type ValidationIssue } from '../../types'
import { COMMANDS, commandById, type CommandDef, type CommandGroup, type CommandId } from '../../lib/command-search/commands'
import { buildIndex, search, tokens, type SearchIndex } from '../../lib/command-search/match'
import { readIntents, type ElementOp } from '../../lib/command-search/intents'
import { elementsOf, findElements, modelIndex, storeyIn, type ModelElement } from '../../lib/command-search/model-index'
import { ifcClassLabel } from '../../lib/scene-explore/ifc-class-label'
import { getConfirmFixer, selectAutoFixable } from '../../lib/autofix/registry'
import { isBatchRenameRule } from '../../lib/fix/batch-rename'
import type { FixRequest } from '../../stores/searchStore'

export interface Target { modelId: string; expressId: number }
export type SearchAction =
  | { type: 'command'; id: CommandId }
  | { type: 'elements'; op: Exclude<ElementOp, 'count'>; targets: Target[]; classes: string[] }
  | { type: 'element'; modelId: string; expressId: number }
  | { type: 'sun'; date: string | null; time: string | null }
  | { type: 'place'; lat: number; lon: number }
  | { type: 'openUrl'; target: 'ifc' | 'layer' | 'map'; url: string }
  | { type: 'rename'; name: string }
  | { type: 'basemap'; id: string }
  | { type: 'layer'; id: string }
  | { type: 'issues'; ruleIds: string[] }
  | { type: 'fix'; request: FixRequest }

export type FormKind = 'rename' | 'place'
export type RowGroup = 'suggested' | 'recent' | 'answer' | 'commands' | 'elements' | 'issues' | 'layers' | 'maps'
export type RowIcon = CommandGroup | 'element' | 'issue' | 'answer' | 'layer' | 'basemap'

export interface Row {
  key: string
  group: RowGroup
  icon: RowIcon
  label: string
  hint: string
  action: SearchAction
  /** Asks for a value first. */
  form?: FormKind
  /** Why it cannot run now. Still listed: knowing a tool exists is half the answer. */
  blocked?: string
}

export interface SearchContext {
  t: TFunction<'search'>
  lang: string
  trees: Record<string, SpatialNode[]>
  models: ReadonlyArray<{ id: string; name: string }>
  activeModelId: string | null
  selected: SelectedInfo | null
  /** null = not validated yet. */
  issues: readonly ValidationIssue[] | null
  canUndo: boolean
  layers: ReadonlyArray<{ id: string; name: string }>
  basemaps: ReadonlyArray<{ id: string; name: string; words: string }>
  recent: readonly CommandId[]
}

const RULES_BY_FIX: Partial<Record<CommandId, readonly string[]>> = {
  fixNames: ['RULE_EMPTY_NAME', 'RULE_DUPLICATE_NAME'],
  fixGeoref: ['RULE_COORDINATE_OFFSET', 'RULE_UNIT_CONSISTENCY'],
  fixProxy: ['RULE_PROXY_OVERUSE'],
  fixQuantities: ['RULE_LOD_QUANTITY_MISSING'],
}

/** How the issues of one rule are fixed from here, if they are. */
export function fixFor(ruleId: string, issues: readonly ValidationIssue[], fallbackModel: string | null): FixRequest | null {
  const own = issues.filter((i) => i.ruleId === ruleId)
  if (isBatchRenameRule(ruleId)) return own.length ? { kind: 'names', ruleId } : null
  if (getConfirmFixer(ruleId)) {
    const modelId = own.find((i) => i.modelId)?.modelId ?? (ruleId === 'RULE_COORDINATE_OFFSET' ? fallbackModel : null)
    return modelId ? { kind: 'confirm', ruleId, modelId } : null
  }
  return selectAutoFixable(own).length ? { kind: 'safe', ruleId } : null
}

function commandRow(c: CommandDef, group: RowGroup, x: SearchContext): Row {
  const id = c.id as CommandId
  const { t } = x
  const row: Row = {
    key: `${group}:${id}`, group, icon: c.group,
    label: t(`commands.${id}.label`), hint: t(`commands.${id}.desc`),
    action: { type: 'command', id },
  }
  if (c.needs === 'model' && !x.models.length) row.blocked = t('needs.model')
  else if (c.needs === 'selection' && !x.selected) row.blocked = x.models.length ? t('needs.selection') : t('needs.model')
  else if (c.needs === 'issues' && !x.issues) row.blocked = x.models.length ? t('needs.issues') : t('needs.model')
  else if (c.needs === 'edits' && !x.canUndo) row.blocked = t('needs.edits')
  if (row.blocked) return row

  if (id === 'rename') row.form = 'rename'
  if (id === 'placeAt') row.form = 'place'
  if (id === 'fixSafe') {
    const total = selectAutoFixable(x.issues ?? []).length
    if (!total) return { ...row, blocked: t('row.fixable', { total }) }
    return { ...row, hint: t('row.fixable', { total }), action: { type: 'fix', request: { kind: 'safe' } } }
  }
  const rules = RULES_BY_FIX[id]
  if (rules) {
    const issues = x.issues ?? []
    for (const r of rules) {
      const request = fixFor(r, issues, x.activeModelId)
      if (request) return { ...row, action: { type: 'fix', request } }
    }
    return { ...row, blocked: t('row.issue', { total: 0 }) }
  }
  return row
}

const commandIndex = new Map<string, SearchIndex<CommandDef>>()
/** The catalogue in the reader's language. `ready` false: strings not loaded yet, do not keep it. */
function commandsIn(x: SearchContext): SearchIndex<CommandDef> {
  const key = `${x.lang}|${x.t('commands.openIfc.label')}`
  let index = commandIndex.get(key)
  if (!index) {
    index = buildIndex((COMMANDS as readonly CommandDef[]).map((c) => ({
      item: c, label: x.t(`commands.${c.id as CommandId}.label`), description: x.t(`commands.${c.id as CommandId}.desc`), keywords: c.words,
    })))
    commandIndex.clear()
    commandIndex.set(key, index)
  }
  return index
}

/** Nothing typed: what makes sense now. */
function suggestions(x: SearchContext): Row[] {
  const ids: CommandId[] = !x.models.length
    ? ['openIfc', 'demos', 'gisLayers', 'addData', 'sketch', 'guides']
    : [
        ...(x.selected ? ['rename', 'properties'] as const : []),
        ...(x.issues ? ['fixSafe', 'issues'] as const : ['validate'] as const),
        'map', 'gisLayers', 'section', 'measure', 'sun', 'shareScene',
      ]
  const row = (id: CommandId, group: RowGroup): Row => commandRow(commandById(id)!, group, x)
  const now = ids.map((id) => row(id, 'suggested')).filter((r) => !r.blocked).slice(0, 7)
  const shown = new Set(now.map((r) => r.action.type === 'command' ? r.action.id : r.key))
  return [...now, ...x.recent.filter((id) => !shown.has(id)).map((id) => row(id, 'recent')).slice(0, 4)]
}

function elementAnswers(query: string, x: SearchContext): { rows: Row[]; asked: boolean } {
  const { t } = x
  if (!x.models.length) return { rows: [], asked: false }
  const index = modelIndex(x.trees)
  const intent = readIntents(query).find((i) => i.type === 'elements')
  const storey = storeyIn(index, query)
  if (!intent && !storey) return { rows: [], asked: false }
  const kinds = intent?.kinds ?? []
  if (!kinds.length && !storey) return { rows: [], asked: false }
  const found = elementsOf(index, kinds, storey)
  const what = [kinds.map((k) => t(`kinds.${k.id as 'walls'}`)).join(' + '), storey].filter(Boolean).join(' · ')
  if (!found.length) {
    // Asked for something the model has none of: say so, it is an answer.
    return { asked: intent?.op === 'count', rows: [{ key: 'count', group: 'answer', icon: 'answer', label: t('row.count', { total: 0, what }), hint: '', action: { type: 'issues', ruleIds: [] }, blocked: ' ' }] }
  }
  const total = found.length.toLocaleString(x.lang)
  const targets = found.map((e) => ({ modelId: e.modelId, expressId: e.expressId }))
  const classes = [...new Set(found.map((e) => e.ifcClass))]
  const make = (op: 'isolate' | 'hide' | 'show'): Row => ({
    key: `do:${op}`, group: 'answer', icon: 'answer', label: t(`row.${op}`, { what }), hint: t('row.elements', { total }),
    action: { type: 'elements', op, targets, classes },
  })
  if (intent?.op === 'count') {
    return { asked: true, rows: [{ ...make('isolate'), key: 'count', label: t('row.count', { total, what }), hint: t('row.countHint') }] }
  }
  if (intent?.op) return { asked: true, rows: [make(intent.op)] }
  return { asked: false, rows: [make('isolate'), make('hide')] }
}

const elementRow = (e: ModelElement, x: SearchContext): Row => {
  const model = x.models.length > 1 ? x.models.find((m) => m.id === e.modelId)?.name : null
  return {
    key: `el:${e.modelId}:${e.expressId}`, group: 'elements', icon: 'element',
    label: e.name || `#${e.expressId}`, hint: [ifcClassLabel(e.ifcClass), e.storey, model].filter(Boolean).join(' · '),
    action: { type: 'element', modelId: e.modelId, expressId: e.expressId },
  }
}

function when(date: string | null, time: string | null, lang: string): string {
  const parts: string[] = []
  if (date) {
    const [d, m] = date.split('-').reverse().map(Number)
    parts.push(new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, m - 1, d)))
  }
  if (time) parts.push(time)
  return parts.join(', ')
}

export interface Results { rows: Row[]; /** Elements that match and are not listed. */ more: number }

export function buildRows(query: string, x: SearchContext): Results {
  const { t } = x
  if (!query.trim()) return { rows: suggestions(x), more: 0 }
  const noModel = x.models.length ? undefined : t('needs.model')
  const answers: Row[] = []
  const answer = (key: string, label: string, hint: string, action: SearchAction, blocked?: string): void => {
    answers.push({ key, group: 'answer', icon: 'answer', label, hint, action, ...(blocked ? { blocked } : {}) })
  }
  for (const i of readIntents(query)) {
    if (i.type === 'url') {
      answer('url', t(i.target === 'ifc' ? 'row.urlIfc' : i.target === 'layer' ? 'row.urlLayer' : 'row.urlMap'), i.url, { type: 'openUrl', target: i.target, url: i.url })
      return { rows: answers, more: 0 }
    }
    if (i.type === 'place') answer('place', t('row.place', { where: `${i.lat.toFixed(5)}, ${i.lon.toFixed(5)}` }), t('commands.placeAt.desc'), { type: 'place', lat: i.lat, lon: i.lon }, noModel)
    if (i.type === 'sun') answer('sun', t('row.sun', { when: when(i.date, i.time, x.lang) }), t('commands.sun.desc'), { type: 'sun', date: i.date, time: i.time }, noModel)
    if (i.type === 'rename') {
      answer('rename', t('row.rename', { from: x.selected?.name ?? '…', to: i.name }), t('commands.rename.desc'), { type: 'rename', name: i.name }, noModel ?? (x.selected ? undefined : t('needs.selection')))
    }
  }
  const elements = elementAnswers(query, x)
  const hits = search(commandsIn(x), query)
  // Weak matches only fill the list when nothing better is there.
  const top = hits[0]?.score ?? 0
  const commands = hits.filter((h) => h.score >= Math.max(0.45, top * 0.6)).slice(0, 6).map((h) => commandRow(h.item, 'commands', x))
  const maps = search(buildIndex(x.basemaps.map((b) => ({ item: b, label: b.name, keywords: b.words }))), query, 0.6).slice(0, 3)
    .map(({ item }): Row => ({ key: `map:${item.id}`, group: 'maps', icon: 'basemap', label: item.name, hint: t('commands.basemap.label'), action: { type: 'basemap', id: item.id }, ...(noModel ? { blocked: noModel } : {}) }))
  const layers = search(buildIndex(x.layers.map((l) => ({ item: l, label: l.name }))), query, 0.5).slice(0, 3)
    .map(({ item }): Row => ({ key: `layer:${item.id}`, group: 'layers', icon: 'layer', label: item.name, hint: t('groups.layers'), action: { type: 'layer', id: item.id } }))

  const byRule = new Map<string, ValidationIssue[]>()
  for (const i of x.issues ?? []) { const l = byRule.get(i.ruleId); if (l) l.push(i); else byRule.set(i.ruleId, [i]) }
  const issues = search(buildIndex([...byRule.keys()].map((id) => ({ item: id, label: getRuleLabel(id, x.lang), keywords: `${getRuleLabel(id, 'en')} ${id.replace(/_/g, ' ')}` }))), query, 0.5).slice(0, 4)
    .map(({ item }): Row => {
      const own = byRule.get(item)!
      const request = fixFor(item, own, null)
      return {
        key: `rule:${item}`, group: 'issues', icon: 'issue', label: getRuleLabel(item, x.lang),
        hint: t(request ? 'row.canFix' : 'row.issue', { total: own.length.toLocaleString(x.lang) }),
        action: request ? { type: 'fix', request } : { type: 'issues', ruleIds: [item] },
      }
    })
  const found = x.models.length ? findElements(modelIndex(x.trees), query) : { hits: [], total: 0 }
  const named = found.hits.map((e) => elementRow(e, x))
  // "Light mode" is not about lamps: "none in the model" only when nothing else fits.
  const kinds = elements.asked || (elements.rows[0]?.key === 'count' && commands.length) ? [] : elements.rows.map((r) => ({ ...r, group: 'elements' as const }))
  // Asked outright ("hide the doors"): that first. Only named ("doors"): after the tools.
  const rows = [
    ...answers, ...(elements.asked ? elements.rows : []),
    ...commands, ...issues,
    // "North wall" names one element; "walls" names a kind.
    ...(tokens(query).length > 1 ? [...named, ...kinds] : [...kinds, ...named]),
    ...layers, ...maps,
  ]
  return { rows, more: found.total - found.hits.length }
}
