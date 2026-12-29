import type { TFunction } from 'i18next'

// The validator writes its messages in English: they go into exports and stored
// reports, which must read the same everywhere. On screen, and in the BCF of the
// delivery control, the reader gets them in their own language: each known message has a pattern here and its
// translation under `message.*` in validation.json. Anything else stays as written.
const PATTERNS: [key: string, re: RegExp][] = [
  ['noName', /^Element has no Name$/],
  ['noLongName', /^(?<cls>\w+) has no LongName$/],
  ['duplicateName', /^Duplicate Name "(?<name>.*)" among siblings$/],
  ['namePattern', /^Name "(?<name>.*)" does not match pattern (?<pattern>.*)$/],
  ['noType', /^Element has no associated IfcTypeObject$/],
  ['duplicateGuid', /^Duplicate GlobalId "(?<guid>.*)" \(first seen at #(?<id>\d+)\)$/],
  ['badGuid', /^GlobalId "(?<guid>.*)" is not a valid IFC GUID\b/],
  ['missingPset', /^Missing required property set "(?<pset>.*)"$/],
  ['emptyPropertyMany', /^Property "(?<prop>.*)" in Pset "(?<pset>.*)" has an empty or null value \((?<n>\d+) elements\)\.$/],
  ['emptyProperty', /^Property "(?<prop>.*)" in Pset "(?<pset>.*)" has an empty or null value\.$/],
  ['noMaterial', /^(?<cls>\w+) has no associated material \(IfcRelAssociatesMaterial\)\.$/],
  ['directInBuilding', /^Element is directly contained in IfcBuilding\b/],
  ['orphan', /^Element is not contained in any spatial structure element$/],
  ['refOnly', /^Element is only referenced in (?<where>.+) — it should also be contained in exactly one spatial element$/],
  ['alignmentContained', /^IfcAlignment must not be contained in a spatial element\b/],
  ['siteNotBuilding', /^Element is directly contained in IfcSite while the model has a building\b/],
  ['siteNotFacility', /^Element is directly contained in IfcSite while the model has (?<facility>.+) — consider placing it in that facility\b/],
  ['brokenAggregate', /^Broken IfcRelAggregates: (?<role>\w+) expressId #(?<id>\d+) does not exist$/],
  ['circular', /^Circular reference detected — element #(?<id>\d+) \((?<cls>.*)\) is its own ancestor\b/],
  ['moreEmpty', /^(?<n>\d+) more distinct empty property fields? found — showing first (?<max>\d+)\.$/],
  ['moreFound', /^(?<n>\d+) more found — showing first (?<max>\d+)\.$/],
  ['booleanText', /^"(?<prop>.*)" in (?<pset>.*) is text "(?<value>.*)" — should be IfcBoolean (?<bool>TRUE|FALSE)\.$/],
  ['emptyPset', /^Property set "(?<pset>.*)" has no properties\.$/],
  ['noProject', /^The model contains no IfcProject entity\b/],
  ['noBuilding', /^The model contains no IfcBuilding entity\.$/],
  ['noStorey', /^IfcBuilding has no IfcBuildingStorey\b/],
  ['isoFields', /^IfcProject missing ISO 19650 required fields: (?<fields>.+)\.$/],
  ['filePattern', /^Filename "(?<file>.*)" does not match the ISO 19650 naming pattern "(?<pattern>.*)"\.$/],
  ['fileIso', /^Filename "(?<file>.*)" does not follow the ISO 19650 convention\b/],
  ['lodPsets', /^(?<cls>\w+) missing required Pset\(s\) for LOD (?<lod>\w+): (?<psets>.+)\.$/],
  ['lodQuantity', /^(?<cls>\w+) has no IfcElementQuantity — required at LOD (?<lod>\w+)\.$/],
  ['lodLayers', /^(?<cls>\w+) has no IfcMaterialLayerSetUsage — required at LOD (?<lod>\w+)\.$/],
  ['classificationFrom', /^(?<cls>\w+) has no classification reference from (?<systems>.+)\.$/],
  ['noSystems', /^The model has (?<n>\d+) distribution elements? \(.*\) but no IfcSystem\b/],
  ['offsetGeoref', /^Model geometry sits about (?<east>.+?) E, (?<north>.+?) N from the origin and the file is georeferenced\b/],
  ['offset', /^Model geometry is positioned approximately (?<east>.+?) E, (?<north>.+?) N from the WCS origin\b/],
  ['schemaUnknown', /^Could not determine the IFC schema version\b/],
  ['schemaOther', /^Unrecognised IFC schema version: "(?<schema>.*)"\./],
  ['fileSize', /^File is (?<mb>\S+) MB with (?<els>\d+) elements — (?<kb>\S+) KB per element\b/],
  ['unitNoFactor', /^Length unit "(?<unit>.*)" is a conversion-based unit without\b/],
  ['unitInfo', /^Model length unit is "(?<unit>.*)" \(1 unit = (?<factor>\S+) m\)/],
  ['noPortsAll', /^None of the (?<n>\d+) pipe\/duct segments? carries\b/],
  ['storeyOrder', /^IfcBuildingStorey "(?<name>.*)" \((?<elev>\S+) m\) has a lower elevation\b/],
  ['siteParent', /^IfcSite must be under IfcProject \(or a parent IfcSite\)\.$/],
  ['buildingParent', /^IfcBuilding must be under IfcSite, not directly under IfcProject\.$/],
  ['storeyParent', /^IfcBuildingStorey must be under IfcBuilding\.$/],
  ['spaceParent', /^IfcSpace must be under a Site, Building, Storey or another IfcSpace\.$/],
  ['facilityParent', /^(?<cls>\w+) must be under IfcSite \(or IfcProject \/ another facility\)\.$/],
  ['partParent', /^(?<cls>\w+) must be part of a facility \(or of another facility part\)\.$/],
  ['mepClash', /^MEP (?<a>\w+) "(?<aName>.*)" \(#\d+\) clashes with structural (?<b>\w+) "(?<bName>.*)" \(#\d+\)\.$/],
  ['clash', /^(?<a>\w+) "(?<aName>.*)" \(#\d+\) clashes with (?<b>\w+) "(?<bName>.*)" \(#\d+\)$/],
  ['emptyStorey', /^IfcBuildingStorey has no contained elements or spaces\.$/],
  ['headerDescription', /^IFC STEP header FILE_DESCRIPTION is empty\b/],
  ['headerAuthor', /^IFC STEP header FILE_NAME has no author specified\.$/],
  ['headerResponsible', /^IFC header has no author or organisation\b/],
  ['projectLongName', /^IfcProject has no LongName \(official project name\)/],
  ['storeyElevation', /^IfcBuildingStorey has no Elevation defined\b/],
  ['noClassification', /^(?<cls>\w+) has no classification reference\.$/],
  ['noSystem', /^(?<cls>\w+) is not assigned to any IfcSystem\.$/],
  ['proxy', /^Proxy element not converted to a proper IFC type \((?<pct>[\d.]+)% of model elements are proxies\)\./],
  ['oldSchema', /^File uses (?<schema>.+) schema\. Consider upgrading\b/],
  ['orphanOpening', /^IfcOpeningElement is not connected to any host element\b/],
  ['spaceArea', /^IfcSpace has no NetFloorArea quantity\b/],
  ['noPort', /^(?<cls>\w+) has no IfcDistributionPort connection\b/],
  ['sameElevation', /^IfcBuildingStorey shares elevation (?<elev>\S+) m with another storey\b/],
  ['noGeometryAll', /^No element in this file has a 3D shape \((?<n>\d+) checked\)/],
  ['noGeometry', /^(?<n>\d+) of (?<total>\d+) elements ha(?:s|ve) no 3D shape: (?<classes>[^.]+)\./],
]

/** The message in the language of `t` (the `validation` namespace). */
export function issueMessage(message: string, t: TFunction<'validation'>, /** The words of a company, only where the message names nothing of the file. */ own?: (key: string, said: string) => string): string {
  for (const [key, re] of PATTERNS) {
    const m = re.exec(message)
    if (m) { const said = t(`message.${key}`, { ...m.groups, defaultValue: message }); return own && !m.groups ? own(message, said) : said }
  }
  return message
}

export const ISSUE_MESSAGE_KEYS = PATTERNS.map(([k]) => k)
