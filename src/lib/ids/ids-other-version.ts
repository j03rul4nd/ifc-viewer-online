// ─── A rule written for another version of IFC ───────────────────────────────
// IFC2x3 has one class for every pipe, duct and cable (IfcFlowSegment) and says
// which one in its type; IFC4 has a class for each. A rule for IFC2x3 looked at
// with an IFC4 file found nothing, and the other way round, and it was said that
// the model had none. The workspace asks for this; the viewer checks an IDS to
// the letter, as the official test cases want.

import type { IdsFacet, IdsSpecification } from './ids-types'
import { IFC_PARENT, isSubtypeOf } from './ifc-hierarchy'

const family = (v: string): string => { const s = v.toUpperCase(); return s.startsWith('IFC4X') ? 'IFC4X3' : s.startsWith('IFC4') ? 'IFC4' : s.startsWith('IFC2X') ? 'IFC2X3' : s }

/** The classes of IFC2x3 that IFC4 divides. */
const WIDE = ['IFCFLOWSEGMENT', 'IFCFLOWFITTING', 'IFCFLOWTERMINAL', 'IFCFLOWCONTROLLER', 'IFCFLOWMOVINGDEVICE', 'IFCFLOWSTORAGEDEVICE', 'IFCFLOWTREATMENTDEVICE', 'IFCENERGYCONVERSIONDEVICE', 'IFCDISTRIBUTIONCONTROLELEMENT', 'IFCDISTRIBUTIONFLOWELEMENT', 'IFCDISTRIBUTIONELEMENT', 'IFCFURNISHINGELEMENT']
/** Who names all of these is asking for all the services, not for some of them. */
const ALL_SERVICES = ['IFCPIPESEGMENT', 'IFCPIPEFITTING', 'IFCDUCTSEGMENT', 'IFCDUCTFITTING', 'IFCCABLESEGMENT', 'IFCVALVE', 'IFCPUMP', 'IFCAIRTERMINAL', 'IFCSANITARYTERMINAL', 'IFCLIGHTFIXTURE']

let inside: Map<string, string[]> | null = null
/** What each wide class holds since IFC4. */
function divided(): Map<string, string[]> {
  return (inside ??= new Map(WIDE.map((w) => [w, [...new Set((['IFC4', 'IFC4X3'] as const).flatMap((v) => Object.keys(IFC_PARENT[v]).filter((c) => c !== w && isSubtypeOf(c, w, v))))]])))
}

const namesOf = (f: IdsFacet): string[] | null => (f.kind !== 'entity' || f.predefinedType ? null : 'simpleValue' in f.name ? [f.name.simpleValue.toUpperCase()] : f.name.restriction.enumeration?.map((x) => x.toUpperCase()) ?? null)
const only2x3 = (s: IdsSpecification): boolean => !!s.ifcVersions?.length && s.ifcVersions.every((v) => family(v) === 'IFC2X3')
const without2x3 = (s: IdsSpecification): boolean => !!s.ifcVersions?.length && s.ifcVersions.every((v) => family(v) !== 'IFC2X3')

/** The same rule with the names its classes have in the other versions. The very same object when there is nothing to add. */
export function acrossVersions(spec: IdsSpecification): IdsSpecification {
  const older = only2x3(spec), newer = without2x3(spec)
  if (!older && !newer) return spec
  let changed = false
  const applicability = spec.applicability.map((f): IdsFacet => {
    const names = namesOf(f)
    if (!names || f.kind !== 'entity') return f
    const had = new Set(names)
    const more = older ? names.flatMap((n) => divided().get(n) ?? []) : ALL_SERVICES.every((n) => had.has(n)) ? WIDE.filter((w) => w !== 'IFCFURNISHINGELEMENT' || had.has('IFCFURNITURE')) : []
    const all = [...new Set([...names, ...more])]
    if (all.length === had.size) return f
    changed = true
    return { ...f, name: { restriction: { base: 'xs:string', enumeration: all } } }
  })
  return changed ? { ...spec, applicability } : spec
}

/**
 * A rule for IFC4 about pipes alone, and a file of IFC2x3: there a pipe is an
 * IfcFlowSegment, the same as a duct. It cannot be told whether the model has
 * any, so "it has none" would be a guess.
 */
export function cannotTell(spec: IdsSpecification, modelSchema: string | undefined): boolean {
  if (!modelSchema || family(modelSchema) !== 'IFC2X3' || !without2x3(spec)) return false
  return spec.applicability.some((f) => { const names = namesOf(f); return !!names && !names.some((n) => WIDE.includes(n)) && names.some((n) => !(n in IFC_PARENT.IFC2X3) && [...divided().values()].some((l) => l.includes(n))) })
}
