// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { TFunction } from 'i18next'
import { ISSUE_MESSAGE_KEYS, issueMessage } from './issue-message'
import en from '../locales/en/validation.json'
import es from '../locales/es/validation.json'

const asT = (f: (key: string, vars?: Record<string, string>) => string) => f as unknown as TFunction<'validation'>
const tOf = (dict: { message: Record<string, string> }) => asT((key, vars = {}) =>
  (dict.message[key.replace('message.', '')] ?? vars.defaultValue).replace(/\{\{(\w+)\}\}/g, (_m, k: string) => vars[k] ?? `MISSING ${k}`))

// Messages as validator.worker.ts writes them, one per pattern.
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
  it('leaves a message it does not know as written', () => {
    expect(issueMessage('Something new', asT((k) => k))).toBe('Something new')
  })
  it('still finds its fixed sentences in the validator', () => {
    const worker = readFileSync('src/workers/validator.worker.ts', 'utf8')
    for (const k of ['noName', 'noType', 'directInBuilding', 'emptyStorey', 'headerDescription', 'headerAuthor', 'headerResponsible', 'projectLongName', 'storeyElevation', 'orphanOpening', 'spaceArea']) expect(worker, k).toContain(SAMPLES[k])
  })
})
