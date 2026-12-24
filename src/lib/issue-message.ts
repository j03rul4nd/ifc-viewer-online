import type { TFunction } from 'i18next'

// The validator writes its messages in English: they go into exports, BCF files
// and stored reports, which must read the same everywhere. On screen the reader
// gets them in their own language: each known message has a pattern here and its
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
  ['noGeometry', /^(?<cls>\w+) has no 3D shape \((?<n>\d+) of (?<total>\d+) elements in this file\)\./],
]

/** The message in the language of `t` (the `validation` namespace). */
export function issueMessage(message: string, t: TFunction<'validation'>): string {
  for (const [key, re] of PATTERNS) {
    const m = re.exec(message)
    if (m) return t(`message.${key}`, { ...m.groups, defaultValue: message })
  }
  return message
}

export const ISSUE_MESSAGE_KEYS = PATTERNS.map(([k]) => k)
