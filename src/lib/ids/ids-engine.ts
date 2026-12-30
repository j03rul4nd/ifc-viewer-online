// ─── IDS engine ───────────────────────────────────────────────────────────────
// Pure checker: given a parsed IdsDocument and a list of normalized elements,
// evaluate applicability + requirements and produce a structured result.
// Worker-agnostic and fully unit-tested. Per-facet evaluation lives in
// ids-engine-facets.ts; failure reasons are machine-readable codes (ids-types).

import type {
  IdsDocument, IdsElement, IdsResult, IdsSpecResult, IdsFailure,
  IdsFacet, IdsReason, IdsSpecification,
} from './ids-types'
import { evalFacet, reasonFor } from './ids-engine-facets'
import { isLeftOut } from './ids-except'
import { MAX_FAILURES_PER_SPEC, MoreFailures } from './ids-failures'

/**
 * Collapse a schema identifier to its family for ifcVersion matching (P2-4):
 * IFC4X3_ADD2 → IFC4X3, IFC4_ADD2 → IFC4, IFC2X3_TC1 → IFC2X3. Order matters —
 * IFC4X3 must be tested before IFC4 (prefix overlap).
 */
export function ifcSchemaFamily(schema: string): string {
  const s = schema.toUpperCase().trim()
  if (s.startsWith('IFC4X3')) return 'IFC4X3'
  if (s.startsWith('IFC4')) return 'IFC4'
  if (s.startsWith('IFC2X3')) return 'IFC2X3'
  return s
}

function specTargetsSchema(spec: IdsSpecification, modelSchema: string | undefined): boolean {
  if (!spec.ifcVersions?.length || !modelSchema) return true // no constraint / unknown schema → applies
  const family = ifcSchemaFamily(modelSchema)
  return spec.ifcVersions.some((v) => ifcSchemaFamily(v) === family)
}

export interface IdsCheckOptions {
  /** Schema of the model being checked (from web-ifc GetModelSchema). */
  modelSchema?: string
  /**
   * Skip specs whose ifcVersions exclude the model schema (status na +
   * skippedReason). OFF by default: the official bSI testcases declare
   * ifcVersion="IFC2X3" on IFC4 fixtures and still expect evaluation —
   * ifctester mirrors this with an opt-in `should_filter_version`.
   */
  filterByIfcVersion?: boolean
  /** How many failures beyond the first 200 to keep, in columns (IdsSpecResult.more). Default 0. */
  moreLimit?: number
}

/** Is this element one that the specification is about? */
export function applies(el: IdsElement, applicability: IdsFacet[]): boolean {
  // Element applies if every supported applicability facet is satisfied.
  let anySupported = false
  for (const f of applicability) {
    const r = evalFacet(el, f)
    if (!r.supported) continue
    anySupported = true
    if (!(r.present && r.valueOk)) return false
  }
  return anySupported // require at least one supported (entity) facet to drive the set
}

/** Check a single specification against the elements. Pure. */
export function checkSpec(spec: IdsSpecification, elements: IdsElement[], options: IdsCheckOptions = {}): IdsSpecResult {
  // All six IDS 1.0 facets are evaluated since P3-4. The set stays in the result
  // shape for forward compatibility (a future IDS version may add facet kinds).
  const unsupported = new Set<string>([...(spec.unread?.applicability ?? []), ...(spec.unread?.requirements ?? [])])

  // ifcVersion gate (P2-4, OPT-IN — see IdsCheckOptions.filterByIfcVersion):
  // the spec targets other schemas → honest skip, never a silent pass/fail.
  // Score excludes it (0 applicable, 0 checks).
  if (options.filterByIfcVersion === true && !specTargetsSchema(spec, options.modelSchema)) {
    return {
      name: spec.name,
      description: spec.description,
      ...(spec.identifier ? { identifier: spec.identifier } : {}),
      status: 'na',
      skippedReason: 'ifcVersion',
      applicableCount: 0,
      passedCount: 0,
      failedCount: 0,
      failures: [],
      unsupported: [...unsupported],
    }
  }

  const notRead = (): IdsSpecResult => ({
    name: spec.name,
    description: spec.description,
    ...(spec.identifier ? { identifier: spec.identifier } : {}),
    status: 'na',
    skippedReason: 'unread',
    applicableCount: 0,
    passedCount: 0,
    failedCount: 0,
    failures: [],
    unsupported: [...unsupported],
  })
  // Which elements it is about is not known: anything said of them would be a guess.
  if (spec.unread?.applicability.length) return notRead()

  const cardinality = spec.cardinality ?? 'required'
  const rest = new MoreFailures(options.moreLimit ?? 0)
  let leftOut = 0
  const applicable = elements.filter((el) => {
    if (!applies(el, spec.applicability)) return false
    if (!spec.except || !isLeftOut(el, spec.except)) return true
    leftOut++
    return false
  })
  const out = leftOut ? { leftOut } : {}

  // Prohibited specification (P2-3): the model must contain NO applicable
  // elements — requirements play no role (the IDS schema forbids them here).
  if (cardinality === 'prohibited') {
    const prohibited = (el: IdsElement): IdsFailure => ({
      expressId: el.expressId,
      ifcClass: el.ifcClass,
      name: el.name ?? `#${el.expressId}`,
      ...(el.globalId != null ? { globalId: el.globalId } : {}),
      reasons: [{ code: 'specProhibitedButPresent' as const }],
    })
    const failures = applicable.slice(0, MAX_FAILURES_PER_SPEC).map(prohibited)
    const kept = Math.min(applicable.length, MAX_FAILURES_PER_SPEC + (options.moreLimit ?? 0))
    for (let i = MAX_FAILURES_PER_SPEC; i < kept; i++) rest.add(prohibited(applicable[i]))
    const more = rest.done()
    return {
      name: spec.name,
      description: spec.description,
      ...(spec.identifier ? { identifier: spec.identifier } : {}),
      status: applicable.length === 0 ? 'pass' : 'fail',
      applicableCount: applicable.length,
      passedCount: 0,
      failedCount: applicable.length,
      ...out,
      failures,
      ...(more ? { more } : {}),
      unsupported: [...unsupported],
    }
  }

  const failures: IdsFailure[] = []
  let passed = 0

  for (const el of applicable) {
    const reasons: IdsReason[] = []
    for (const req of spec.requirements) {
      const reason = reasonFor(el, req.facet, req.cardinality)
      if (reason) reasons.push(reason)
    }
    if (reasons.length === 0) passed++
    else {
      const failure: IdsFailure = {
        expressId: el.expressId, ifcClass: el.ifcClass, name: el.name ?? `#${el.expressId}`,
        ...(el.globalId != null ? { globalId: el.globalId } : {}), reasons,
      }
      if (failures.length < MAX_FAILURES_PER_SPEC) failures.push(failure)
      else rest.add(failure)
    }
  }

  // Required specification with nothing applicable (P2-3): "the model must
  // contain such elements" → synthetic failure row (expressId -1) that also
  // counts as one failed check in the score.
  // Left out on purpose, they are in the model all the same.
  if (applicable.length === 0 && !leftOut && cardinality === 'required') {
    return {
      name: spec.name,
      description: spec.description,
      ...(spec.identifier ? { identifier: spec.identifier } : {}),
      status: 'fail',
      applicableCount: 0,
      passedCount: 0,
      failedCount: 1,
      failures: [{ expressId: -1, ifcClass: '', name: '', reasons: [{ code: 'specRequiredButAbsent' }] }],
      unsupported: [...unsupported],
    }
  }

  const failedCount = applicable.length - passed
  // What could be read is met, and there is more that could not: not a pass.
  if (spec.unread?.requirements.length && failedCount === 0 && applicable.length > 0) return notRead()
  const more = rest.done()
  const status: IdsSpecResult['status'] = applicable.length === 0 ? 'na' : failedCount === 0 ? 'pass' : 'fail'
  return {
    name: spec.name,
    description: spec.description,
    status,
    applicableCount: applicable.length,
    passedCount: passed,
    failedCount,
    ...out,
    failures,
    ...(more ? { more } : {}),
    unsupported: [...unsupported],
  }
}

/** Aggregate per-spec results into the final IdsResult. Pure. */
export function summarizeResults(title: string | undefined, specs: IdsSpecResult[], modelSchema?: string): IdsResult {
  let totApplicable = 0, totPassed = 0
  let passedSpecs = 0, failedSpecs = 0, naSpecs = 0
  for (const s of specs) {
    // For normal specs applicable === passed + failed; the max() keeps the
    // required-but-absent synthetic check (0 applicable, 1 failed) in the
    // denominator so the score can't be 100 while a required spec failed.
    totApplicable += Math.max(s.applicableCount, s.passedCount + s.failedCount)
    totPassed += s.passedCount
    if (s.status === 'pass') passedSpecs++
    else if (s.status === 'fail') failedSpecs++
    else naSpecs++
  }
  return {
    title,
    ...(modelSchema ? { modelSchema } : {}),
    totalSpecs: specs.length,
    passedSpecs,
    failedSpecs,
    naSpecs,
    score: totApplicable > 0 ? Math.round((totPassed / totApplicable) * 100) : 100,
    specs,
  }
}

/** Run all specifications against the elements. Pure. */
export function runIdsChecks(doc: IdsDocument, elements: IdsElement[], options: IdsCheckOptions = {}): IdsResult {
  return summarizeResults(doc.title, doc.specifications.map((s) => checkSpec(s, elements, options)), options.modelSchema)
}
