// What a client asks, in a few words. Keys of `rules-i18n`.

import type { Topic } from '../../../../lib/requirements/annex/mentions'

export const TITLES: Record<string, string> = {
  code: 'Classification code', storeys: 'Storeys with a name', project: 'Project, site and building with a name', kind: 'No generic elements', names: 'Every element with a name',
  rooms: 'Rooms with a number and a name', areas: 'Area of each room', zones: 'Rooms grouped in zones',
  outside: 'Which elements are outside', bearing: 'Which elements are load-bearing', fire: 'Fire resistance', heat: 'Thermal transmittance of the envelope', escape: 'Exit doors and accessible doors',
  quantities: 'Quantities to measure', budget: 'Budget item of each element', material: 'Material of each element',
  own: 'The client’s own group of data', phase: 'New, existing or to demolish', systems: 'Services grouped in systems', upkeep: 'Manufacturer and model of the equipment', certified: 'What is built and certified',
}
/** What no IDS can check: it is asked of the files, not of the elements. */
export const BEYOND: Partial<Record<Topic, string>> = {
  files: 'Names of the files', position: 'Position on the map', size: 'Size of the files', schema: 'IFC version', clashes: 'Clashes between disciplines', issues: 'Problems sent as BCF',
}
export const TOPIC_NAMES = { ...TITLES, ...BEYOND } as Record<Topic | 'project', string>
