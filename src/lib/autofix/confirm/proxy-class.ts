// ─── Proxy -> class confirm fixer (F4b, D-444) ────────────────────────────────
// suggestProxyClass reads one probed proxy and proposes a class from, in order:
//  1. its ObjectType / Name (multilingual keywords of proxy.ts) → high/medium;
//  2. the Revit category written in its psets → high (wins over the name; if
//     the two disagree the confidence drops to medium);
//  3. the shape of its bounding box → low, never preselected.
// Proxies are grouped by (label, suggested class); the user confirms per group
// and every confirmed proxy becomes one RECLASSIFY (same expressID, so the
// GlobalId and every relationship survive). Typed proxies are never offered.
// The tail written after the 8 shared attributes comes from tailFor (proxy.ts):
// PredefinedType NOTDEFINED where the target class has one in that schema
// (IFC2x3 doors/windows have none; IFC2x3 walls/beams/columns neither), which
// is valid whatever the proxy carried (USERDEFINED, NOTDEFINED or $).

import type { ConfirmFixer } from '../types'
import type { EditDiff } from '../../../types'
import { suggestTarget, tailFor, PROXY_TARGET_LABEL, type ProxyTarget } from '../proxy'
import type { ProxyProbeItem, ProxyProbeResult } from '../../../workers/probes/proxy'

export const PROXY_RULE = 'RULE_PROXY_OVERUSE'

export const PROXY_TARGETS: readonly ProxyTarget[] = [
  'IFCWALL', 'IFCSLAB', 'IFCBEAM', 'IFCCOLUMN', 'IFCMEMBER', 'IFCPLATE', 'IFCCOVERING',
  'IFCRAILING', 'IFCSTAIR', 'IFCROOF', 'IFCDOOR', 'IFCWINDOW', 'IFCFURNISHINGELEMENT',
]

export type ProxyConfidence = 'high' | 'medium' | 'low'
export type ProxySource = 'name' | 'category' | 'shape'

export interface ProxyClassSuggestion {
  target: ProxyTarget
  confidence: ProxyConfidence
  source: ProxySource
}

// Revit categories (EN + the localised exports we have seen: ES, CA, FR, DE, IT, PT).
// "Generic Models" maps to nothing on purpose: it is the bucket for "unknown".
const CATEGORY_MAP: [ProxyTarget | null, string[]][] = [
  [null, ['generic models', 'modelos genéricos', 'models genèrics', 'modèles génériques', 'allgemeines modell', 'modelli generici']],
  ['IFCWALL', ['walls', 'muros', 'murs', 'wände', 'muri', 'paredes', 'curtain panels']],
  ['IFCSLAB', ['floors', 'suelos', 'forjados', 'sols', 'geschossdecken', 'pavimenti', 'pisos', 'structural foundations']],
  ['IFCBEAM', ['structural framing', 'armazón estructural', 'ossature', 'skelettbau', 'telaio strutturale', 'caixilharia estrutural']],
  ['IFCCOLUMN', ['structural columns', 'columns', 'pilares estructurales', 'pilares', 'poteaux porteurs', 'poteaux', 'tragwerksstützen', 'stützen', 'pilastri strutturali', 'pilastri']],
  ['IFCDOOR', ['doors', 'puertas', 'portes', 'türen', 'porte', 'portas']],
  ['IFCWINDOW', ['windows', 'ventanas', 'finestres', 'fenêtres', 'fenster', 'finestre', 'janelas']],
  ['IFCRAILING', ['railings', 'barandillas', 'garde-corps', 'geländer', 'ringhiere', 'guarda-corpos']],
  ['IFCSTAIR', ['stairs', 'escaleras', 'escales', 'escaliers', 'treppen', 'scale', 'escadas']],
  ['IFCROOF', ['roofs', 'cubiertas', 'cobertes', 'toits', 'dächer', 'tetti', 'telhados']],
  ['IFCCOVERING', ['ceilings', 'techos', 'sostres', 'plafonds', 'decken', 'controsoffitti', 'forros']],
  ['IFCFURNISHINGELEMENT', ['furniture', 'furniture systems', 'mobiliario', 'mobiliari', 'mobilier', 'möbel', 'arredi', 'mobiliário']],
]

/** Target for a Revit category; null for Generic Models or unknown ones. */
export function categoryTarget(category: string | undefined): ProxyTarget | null {
  if (!category) return null
  const c = category.toLowerCase().normalize('NFC').replace(/^ost_/, '').replace(/_/g, ' ').trim()
  for (const [target, names] of CATEGORY_MAP) if (names.includes(c)) return target
  return null
}

/** Low-confidence class from the bounding box [x, y(up), z]. Ratios only (units vary). */
export function shapeTarget(bbox: readonly [number, number, number] | undefined): ProxyTarget | null {
  if (!bbox) return null
  const [x, h, z] = bbox
  const a = Math.max(x, z), b = Math.min(x, z)
  if (!(a > 0) || !(h > 0)) return null
  if (h > 3 * a) return 'IFCCOLUMN'                    // vertical, slender
  if (h < 0.2 * b && a * b > 4 * h * h) return 'IFCSLAB' // horizontal, thin, large area
  if (b < 0.2 * Math.min(a, h)) return 'IFCWALL'       // vertical, thin, long
  if (a > 3 * h && a > 3 * b) return 'IFCBEAM'         // horizontal, slender
  return null
}

const groupLabel = (p: Pick<ProxyProbeItem, 'name' | 'objectType'>): string =>
  (p.objectType || p.name).replace(/:\d+$/, '').trim()

export function suggestProxyClass(p: ProxyProbeItem): ProxyClassSuggestion | null {
  const byName = suggestTarget(groupLabel(p)) ?? (p.family ? suggestTarget(p.family) : null)
  const byCategory = categoryTarget(p.category)
  if (byCategory) {
    return { target: byCategory, confidence: byName && byName.target !== byCategory ? 'medium' : 'high', source: 'category' }
  }
  if (byName) return { target: byName.target, confidence: byName.confidence, source: 'name' }
  const byShape = shapeTarget(p.bbox)
  return byShape ? { target: byShape, confidence: 'low', source: 'shape' } : null
}

export interface ProxyGroup extends ProxyClassSuggestion {
  key: string
  label: string
  ids: number[]
  /** Up to 3 distinct element names, for the preview. */
  samples: string[]
}

export interface ProxyGrouping {
  groups: ProxyGroup[]
  /** Proxies with a type: never reclassified. */
  typed: number
  /** Proxies nothing explains. */
  unmatched: number
}

const RANK: Record<ProxyConfidence, number> = { high: 0, medium: 1, low: 2 }

export function groupProxies(probe: ProxyProbeResult): ProxyGrouping {
  const groups = new Map<string, ProxyGroup>()
  let typed = 0, unmatched = 0
  for (const p of probe.proxies) {
    if (p.typed) { typed++; continue }
    const s = suggestProxyClass(p)
    if (!s) { unmatched++; continue }
    const label = groupLabel(p) || p.category || '—'
    const key = `${label}|${s.target}`
    let g = groups.get(key)
    if (!g) { g = { key, label, ids: [], samples: [], ...s }; groups.set(key, g) }
    // One group mixes sources only if labels collide; keep the weakest confidence.
    if (RANK[s.confidence] > RANK[g.confidence]) { g.confidence = s.confidence; g.source = s.source }
    g.ids.push(p.id)
    if (p.name && g.samples.length < 3 && !g.samples.includes(p.name)) g.samples.push(p.name)
  }
  const list = [...groups.values()].sort((a, b) => RANK[a.confidence] - RANK[b.confidence] || b.ids.length - a.ids.length)
  return { groups: list, typed, unmatched }
}

export interface ProxySelection {
  /** Confirmed groups with the class the user kept or picked. */
  groups: { key: string; target: ProxyTarget }[]
}

/** The preview's initial selection: only high-confidence groups. */
export function defaultProxySelection(grouping: ProxyGrouping): ProxySelection {
  return { groups: grouping.groups.filter((g) => g.confidence === 'high').map((g) => ({ key: g.key, target: g.target })) }
}

export function planProxyFixes(probe: ProxyProbeResult, selection: ProxySelection): EditDiff[] {
  const { groups } = groupProxies(probe)
  const byKey = new Map(groups.map((g) => [g.key, g]))
  const diffs: EditDiff[] = []
  const seen = new Set<number>()
  for (const sel of selection.groups) {
    const g = byKey.get(sel.key)
    if (!g || !PROXY_TARGETS.includes(sel.target)) continue
    if (probe.schema === 'UNKNOWN' || !tailFor(sel.target, probe.schema)) continue
    for (const id of g.ids) {
      if (seen.has(id)) continue
      seen.add(id)
      diffs.push({ type: 'RECLASSIFY', expressId: id, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: sel.target })
    }
  }
  return diffs
}

export const proxyFixer: ConfirmFixer<ProxyProbeResult, ProxySelection> = {
  kind: 'proxy',
  ruleIds: [PROXY_RULE],
  // Free: one group at a time; Pro: "apply all high groups". Metadata only (D-437).
  paidCandidate: true,
  freeLimit: 1,
  probeIds: (issues) => issues.filter((i) => i.ruleId === PROXY_RULE && i.expressId > 0).map((i) => i.expressId),
  planConfirmed: (probe, selection) => {
    const diffs = planProxyFixes(probe, selection)
    return diffs.length ? [{ ruleId: PROXY_RULE, diffs }] : []
  },
}

export const PROXY_CONFIRM_FIXERS: readonly ConfirmFixer[] = [proxyFixer as ConfirmFixer]

export { PROXY_TARGET_LABEL }
