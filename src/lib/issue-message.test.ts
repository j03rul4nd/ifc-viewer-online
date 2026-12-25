// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { TFunction } from 'i18next'
import { ISSUE_MESSAGE_KEYS, issueMessage } from './issue-message'
import { issuesToBcfTopics } from './bcf'
import type { ValidationIssue } from '../types'
import en from '../locales/en/validation.json'
import es from '../locales/es/validation.json'

const asT = (f: (key: string, vars?: Record<string, string>) => string) => f as unknown as TFunction<'validation'>
const tOf = (dict: { message: Record<string, string> }) => asT((key, vars = {}) =>
  (dict.message[key.replace('message.', '')] ?? vars.defaultValue).replace(/\{\{(\w+)\}\}/g, (_m, k: string) => vars[k] ?? `MISSING ${k}`))

// Messages as validator.worker.ts writes them, one per pattern.
const LOCALES = import.meta.glob('../locales/*/validation.json', { import: 'default', eager: true }) as Record<string, { message: Record<string, string> }>

const SAMPLES: Record<string, string> = {
  noName: 'Element has no Name',
  noLongName: 'IfcSpace has no LongName',
  duplicateName: 'Duplicate Name "Wall 1" among siblings',
  namePattern: 'Name "a" does not match pattern /^[A-Z]{3}-/',
  noType: 'Element has no associated IfcTypeObject',
  duplicateGuid: 'Duplicate GlobalId "2O2Fr$t4X7Zf8NOew3FLOH" (first seen at #12)',
  badGuid: 'GlobalId "x" is not a valid IFC GUID — must be exactly 22 characters from the set [0-9A-Za-z_$].',
  missingPset: 'Missing required property set "Pset_WallCommon"',
  emptyPropertyMany: 'Property "FireRating" in Pset "Pset_WallCommon" has an empty or null value (7 elements).',
  emptyProperty: 'Property "FireRating" in Pset "Pset_WallCommon" has an empty or null value.',
  noMaterial: 'IfcWall has no associated material (IfcRelAssociatesMaterial).',
  directInBuilding: 'Element is directly contained in IfcBuilding — it should be placed inside an IfcBuildingStorey.',
  mepClash: 'MEP IfcDuctSegment "D1" (#1) clashes with structural IfcBeam "B1" (#2).',
  clash: 'IfcWall "W1" (#1) clashes with IfcSlab "S1" (#2)',
  orphan: 'Element is not contained in any spatial structure element',
  refOnly: 'Element is only referenced in IfcRoadPart, IfcSite — it should also be contained in exactly one spatial element',
  alignmentContained: 'IfcAlignment must not be contained in a spatial element — aggregate it to IfcProject and reference it from the site or facility instead',
  siteNotBuilding: 'Element is directly contained in IfcSite while the model has a building — consider placing it in a Building or Storey',
  siteNotFacility: 'Element is directly contained in IfcSite while the model has IfcRoad "Main road" — consider placing it in that facility or one of its parts',
  brokenAggregate: 'Broken IfcRelAggregates: RelatedObject expressId #12 does not exist',
  circular: 'Circular reference detected — element #12 (IfcSpace) is its own ancestor in the aggregation tree.',
  moreEmpty: '7 more distinct empty property fields found — showing first 200.',
  moreFound: '7 more found — showing first 500.',
  booleanText: '"IsExternal" in Pset_WallCommon is text "Yes" — should be IfcBoolean TRUE.',
  emptyPset: 'Property set "Pset_WallCommon" has no properties.',
  noProject: 'The model contains no IfcProject entity — required root of every IFC file.',
  noBuilding: 'The model contains no IfcBuilding entity.',
  noStorey: 'IfcBuilding has no IfcBuildingStorey — elements cannot be organized by floor.',
  isoFields: 'IfcProject missing ISO 19650 required fields: LongName, Phase.',
  filePattern: 'Filename "a.ifc" does not match the ISO 19650 naming pattern "^[A-Z]+$".',
  fileIso: 'Filename "a.ifc" does not follow the ISO 19650 convention (expected ≥5 underscore/hyphen-separated fields).',
  lodPsets: 'IfcWall missing required Pset(s) for LOD 300: Pset_WallCommon, Pset_X.',
  lodQuantity: 'IfcWall has no IfcElementQuantity — required at LOD 300.',
  lodLayers: 'IfcWall has no IfcMaterialLayerSetUsage — required at LOD 300.',
  classificationFrom: 'IfcWall has no classification reference from Uniclass/OmniClass.',
  noSystems: "The model has 3 distribution elements (pipes, ducts, fittings…) but no IfcSystem / IfcDistributionSystem — group them into systems in the authoring tool's export settings.",
  offsetGeoref: 'Model geometry sits about 430.5 km E, 4,580 km N from the origin and the file is georeferenced. That is expected for civil and infrastructure models; some viewers lose precision.',
  offset: 'Model geometry is positioned approximately 430.5 km E, 4,580 km N from the WCS origin — large coordinates cause floating-point precision errors.',
  schemaUnknown: 'Could not determine the IFC schema version from the file header.',
  schemaOther: 'Unrecognised IFC schema version: "IFC5". Expected IFC2X3, IFC4, or IFC4X3.',
  fileSize: 'File is 120.5 MB with 300 elements — 411 KB per element. Typical IFC files are 20–80 KB/element.',
  unitNoFactor: 'Length unit "FOOT" is a conversion-based unit without a usable conversion factor — other tools cannot tell how long a model unit is.',
  unitInfo: 'Model length unit is "FOOT" (1 unit = 0.3048 m). This is valid IFC; if dimensions or quantities look off in another tool, check that it applies the unit conversion.',
  noPortsAll: 'None of the 3 pipe/duct segments carries IfcDistributionPort connections — the export has no network connectivity, so flow tracing and system checks are not possible.',
  storeyOrder: 'IfcBuildingStorey "L1" (3.000 m) has a lower elevation than an earlier storey in the same building — storeys should be listed in ascending elevation order.',
  siteParent: 'IfcSite must be under IfcProject (or a parent IfcSite).',
  buildingParent: 'IfcBuilding must be under IfcSite, not directly under IfcProject.',
  storeyParent: 'IfcBuildingStorey must be under IfcBuilding.',
  spaceParent: 'IfcSpace must be under a Site, Building, Storey or another IfcSpace.',
  facilityParent: 'IfcRoad must be under IfcSite (or IfcProject / another facility).',
  partParent: 'IfcRoadPart must be part of a facility (or of another facility part).',
  emptyStorey: 'IfcBuildingStorey has no contained elements or spaces.',
  headerDescription: 'IFC STEP header FILE_DESCRIPTION is empty — add a delivery description for traceability.',
  headerAuthor: 'IFC STEP header FILE_NAME has no author specified.',
  headerResponsible: 'IFC header has no author or organisation — ISO 19650 requires traceable information responsibility.',
  projectLongName: 'IfcProject has no LongName (official project name) — required for formal deliveries.',
  storeyElevation: 'IfcBuildingStorey has no Elevation defined — required for floor plans and energy analysis.',
  noClassification: 'IfcWall has no classification reference.',
  noSystem: 'IfcPipeSegment is not assigned to any IfcSystem.',
  proxy: 'Proxy element not converted to a proper IFC type (12.5% of model elements are proxies). Re-export from the source application or convert families to typed IFC elements.',
  oldSchema: 'File uses IFC2X3 schema. Consider upgrading to IFC4 or IFC4X3 for full feature support.',
  orphanOpening: 'IfcOpeningElement is not connected to any host element via IfcRelVoidsElement — orphan openings cause geometry errors in viewers and exporters.',
  spaceArea: 'IfcSpace has no NetFloorArea quantity — required for energy analysis, room schedules, and QS workflows.',
  noPort: 'IfcPipeSegment has no IfcDistributionPort connection — isolated MEP segments are excluded from system flow and energy calculations.',
  sameElevation: 'IfcBuildingStorey shares elevation 3.00 m with another storey in the same building — duplicate elevations indicate a misconfigured level.',
  noGeometryAll: 'No element in this file has a 3D shape (144 checked), so there is no element to draw. Export it again with 3D geometry, or ignore this if the file is meant to carry data only.',
  noGeometry: '12 of 340 elements have no 3D shape: 9 IfcFurnishingElement, 3 IfcCovering. Export again with their geometry, or ignore this if they are meant to carry data only.',
}

describe('issue messages on screen', () => {
  it('has a sample and an English and Spanish text for every pattern', () => {
    expect(Object.keys(SAMPLES).sort()).toEqual([...ISSUE_MESSAGE_KEYS].sort())
    for (const k of ISSUE_MESSAGE_KEYS) for (const d of [en, es]) expect((d.message as Record<string, string>)[k], k).toBeTruthy()
  })
  it('translates each one with its own pattern and every value filled in', () => {
    for (const [key, msg] of Object.entries(SAMPLES)) {
      expect(issueMessage(msg, asT((k) => k)), msg).toBe(`message.${key}`)
      const out = issueMessage(msg, tOf(es))
      expect(out).not.toMatch(/MISSING|\{\{/)
      expect(out).not.toBe(msg)
    }
    expect(issueMessage(SAMPLES.clash, tOf(es))).toBe('IfcWall «W1» colisiona con IfcSlab «S1»')
  })
  it('has every text, with the same values, in all ten languages', () => {
    const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join()
    for (const l of ['es', 'fr', 'de', 'pt', 'it', 'ca', 'zh', 'ja', 'th']) {
      const d = JSON.parse(readFileSync(`src/locales/${l}/validation.json`, 'utf8')) as Record<'message' | 'runError', Record<string, string>>
      for (const k of ISSUE_MESSAGE_KEYS) expect(vars(d.message[k] ?? ''), `${l} ${k}`).toBe(vars((en.message as Record<string, string>)[k]))
      for (const [k, v] of Object.entries(en.runError)) { expect(d.runError[k], `${l} ${k}`).toBeTruthy(); expect(vars(d.runError[k])).toBe(vars(v)) }
    }
  })
  it('leaves a message it does not know as written', () => {
    expect(issueMessage('Something new', asT((k) => k))).toBe('Something new')
  })
  it('still finds its fixed sentences in the validator', () => {
    const worker = readFileSync('src/workers/validator.worker.ts', 'utf8')
    for (const k of ['noName', 'noType', 'directInBuilding', 'emptyStorey', 'headerDescription', 'headerAuthor', 'headerResponsible', 'projectLongName', 'storeyElevation', 'orphanOpening', 'spaceArea', 'orphan', 'alignmentContained', 'siteNotBuilding', 'noProject', 'noBuilding', 'noStorey', 'schemaUnknown', 'siteParent', 'buildingParent', 'storeyParent', 'spaceParent']) expect(worker, k).toContain(SAMPLES[k])
  })
})

describe('BCF topics of the delivery control', () => {
  it('describe the issue in each of the ten languages and keep the rule in the title', () => {
    const issue: ValidationIssue = { id: 'i1', ruleId: 'RULE_EMPTY_NAME', severity: 'error', expressId: 1, globalId: 'g', ifcClass: 'IfcWall', elementName: 'W1', message: SAMPLES.missingPset, path: [], autoFixable: false }
    expect(Object.keys(LOCALES)).toHaveLength(10)
    for (const [path, dict] of Object.entries(LOCALES)) {
      const [topic] = issuesToBcfTopics([issue], undefined, (m) => issueMessage(m, tOf(dict)))
      expect(topic.title).toBe('[RULE_EMPTY_NAME] W1')
      expect(topic.description, path).toContain('Pset_WallCommon')
      if (!path.includes('/en/')) expect(topic.description, path).not.toBe(SAMPLES.missingPset)
    }
    expect(issuesToBcfTopics([issue])[0].description).toBe(SAMPLES.missingPset)
  })
})
