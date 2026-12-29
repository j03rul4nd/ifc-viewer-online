// What the client of the example asks for: six rules, as a person writes them in
// Rules. Their words are marks (`§doors§`) that ./words puts in the language of
// whoever opens it.

import type { RuleSet } from '../../../../components/workspace/sections/rules/rules-lib'
import type { EirRule } from '../../../eir/eir-types'

/** A mark in the text of the example. Two of these signs, so that no text of a file looks like one. */
export const mark = (key: string): string => `§${key}§`
export const ASKS = ['doors', 'windows', 'rooms', 'columns', 'walls', 'ducts'] as const
export type AskId = (typeof ASKS)[number]

const of = (id: AskId, entity: string, pset: string, property: string, giver: string, more: Partial<EirRule> = {}): EirRule =>
  ({ id: `ex-${id}`, type: 'propertyNotEmpty', entity, pset, property, severity: 'error', optional: true, giver, message: mark(`ask.${id}`), quote: { file: mark('paper.asks'), page: 1, text: mark(`quote.${id}`) }, ...more }) as EirRule

export const RULES_ID = 'example-corner-asks'
export const askSet = (day: string): RuleSet => ({
  id: RULES_ID, name: mark('asks'), discipline: 'Architecture', comments: [],
  versions: [{ version: 1, author: 'Marta', date: day, status: 'approved', note: '', approvedBy: 'Jonas', rules: [
    of('doors', 'IfcDoor', 'Pset_DoorCommon', 'FireRating', 'A', { where: { pset: 'Pset_DoorCommon', property: 'FireExit', value: 'true' } }),
    of('windows', 'IfcWindow', 'Pset_WindowCommon', 'ThermalTransmittance', 'A'),
    of('rooms', 'IfcSpace', 'Pset_SpaceCommon', 'Reference', 'A'),
    of('columns', 'IfcColumn', 'Pset_ColumnCommon', 'FireRating', 'S'),
    of('walls', 'IfcWall', 'Pset_WallCommon', 'IsExternal', 'A'),
    of('ducts', 'IfcDuctSegment', 'Pset_DistributionFlowElementCommon', 'Reference', 'M'),
  ] }],
})
