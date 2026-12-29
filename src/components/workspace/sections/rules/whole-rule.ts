// ─── A rule that is a whole IDS specification ────────────────────────────────
// Our own rules (EirRule) cover one class, one condition and one requirement:
// what the editor can show. What clients publish asks for more at once, or asks
// for a material, a system or "none of this". Those are kept exactly as they
// came, in the same list, and are checked and exported untouched.
//
// It travels as an EirRule with a type of its own, so sets, versions, notes,
// backups and shared projects carry it without knowing.

import type { EirRule, EirSeverity } from '../../../../lib/eir/eir-types'
import { ruleToSpec } from '../../../../lib/eir/eir-compiler'
import type { IdsSpecification } from '../../../../lib/ids/ids-types'
import { ifcClassNameFromUpper } from '../../../../lib/ifc-class-names'

interface WholeRule { id: string; type: 'ids'; entity: string; severity: EirSeverity; spec: IdsSpecification }

const isSpec = (v: unknown): v is IdsSpecification => {
  const s = v as IdsSpecification | null
  return !!s && typeof s === 'object' && typeof s.name === 'string' && Array.isArray(s.applicability) && Array.isArray(s.requirements)
}
export const isWhole = (r: EirRule): boolean => (r.type as string) === 'ids' && isSpec((r as unknown as WholeRule).spec)

/** The first class it is about, for the places that show one. */
function entityOf(s: IdsSpecification): string {
  const e = s.applicability.find((f) => f.kind === 'entity')
  if (!e || e.kind !== 'entity') return 'IfcElement'
  const n = 'simpleValue' in e.name ? e.name.simpleValue : e.name.restriction.enumeration?.[0] ?? 'IfcElement'
  return ifcClassNameFromUpper(n) ?? n
}

export const wholeRule = (id: string, { except, ...spec }: IdsSpecification, severity: EirSeverity = 'error'): EirRule =>
  ({ id, type: 'ids', entity: entityOf(spec), severity, spec, ...(except?.length ? { except } : {}) } satisfies WholeRule & Pick<EirRule, 'except'>) as unknown as EirRule

/** What the engine runs for a rule of the library, ours or whole. Null when it is muted or cannot be understood. */
export function specOf(rule: EirRule): IdsSpecification | null {
  if ((rule.type as string) !== 'ids') return ruleToSpec(rule)
  if (rule.severity === 'ignored' || !isWhole(rule)) return null
  const { severity } = rule, own = (rule as unknown as WholeRule).spec
  // What it leaves out is kept with the rule, the same as in ours, so one editor changes both.
  const spec = rule.except?.length ? { ...own, except: rule.except } : own
  // The number its author gave it stays, unless the severity has to be told: with none, a failure is an error.
  return severity === 'error' && spec.identifier ? spec : { ...spec, identifier: `eir:${severity}` }
}
