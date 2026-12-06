// Words of the isometric explainers, per language. Short on purpose: the
// drawing carries numbers and markers, the notes beside it carry the sentences.
// {n} and {mm} are filled in from the scene's own geometry.

import { ISO_I18N } from './strings-i18n'

export type IsoLang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

export interface IsoStrings {
  model: string
  legend: { structure: string; duct: string; walls: string; cut: string; clash: string; pass: string; fail: string; untested: string; context: string }
  clash: { title: string; desc: string; kicker: string; group1: string; group2: string; zoom: string; notes: [string, string, string] }
  ids: { title: string; desc: string; kicker: string; rule: string; applies: string; requires: string; notes: [string, string] }
  bcf: { title: string; desc: string; kicker: string; issue: string; status: string; assignee: string; camera: string; notes: [string, string] }
  flow: { title: string; desc: string; steps: [string, string][]; issue: string }
}

const en: IsoStrings = {
  model: 'Wukang Mansion, floor 2, main wing',
  legend: { structure: 'Structure', duct: 'Ductwork', walls: 'Walls and fit-out', cut: 'Section cut', clash: 'Clash', pass: 'Passed', fail: 'Failed', untested: 'Not tested', context: 'Floors above and below' },
  clash: {
    title: 'Clash detection on a revealed floor',
    desc: 'Exploded cutaway of floor 2, lifted off the floor below. A supply duct crosses {n} beams; each crossing is marked with its overlap in millimetres and grouped into one issue.',
    kicker: 'Clash detection',
    group1: 'Duct × beams: {n} clashes, one group',
    group2: 'Branch ducts × walls: {n}',
    zoom: 'Overlap {mm} mm',
    notes: [
      'Structure and MEP are compared as separate layers, element against element.',
      'Crossings of the same duct are grouped, so the team fixes one route, not {n} tickets.',
      'Each clash keeps its depth in mm, so a 5 mm touch and a 170 mm hit are not the same issue.',
    ],
  },
  ids: {
    title: 'An IDS requirement checked element by element',
    desc: 'One IDS rule applies to the walls of floor 2. Walls that carry the required property are green, walls missing it are red, elements the rule does not cover stay grey.',
    kicker: 'IDS requirement',
    rule: 'Walls need a fire rating',
    applies: 'Applies to: IfcWall',
    requires: 'Requires: Pset_WallCommon.FireRating',
    notes: [
      'The rule picks its own elements. Everything else is reported as not tested, never as passed.',
      'Failures sit together: here, the partitions of two flats modelled by one team.',
    ],
  },
  bcf: {
    title: 'A BCF issue: the problem, the camera and the status',
    desc: 'A BCF issue stores a viewpoint: the camera position and direction, the elements involved and a snapshot. Opening it puts the reviewer at the same spot in their own software.',
    kicker: 'BCF issue',
    issue: 'Duct crosses beam on gridline 4',
    status: 'Open',
    assignee: 'Assigned to: MEP',
    camera: 'Viewpoint',
    notes: [
      'The camera cone shows what the snapshot sees; the failed elements travel with it, selected.',
      'When the fix comes back, the same viewpoint is opened again and the issue is closed.',
    ],
  },
  flow: {
    title: 'Delivery control in four steps',
    desc: 'The same floor across a delivery: untested when the requirements are written, mostly red at the first internal check, nearly green at handover, all green once the returned issues are fixed.',
    steps: [
      ['The client writes the requirements', 'IDS rules, a minimum Health Score and the file naming convention, set once.'],
      ['The team checks before handover', 'Every model is checked against the same rules. Failures show on the elements.'],
      ['The client checks the delivery', 'Same rules, same result. What still fails is clear at a glance.'],
      ['Failures return as BCF issues', 'Each issue carries its viewpoint. Fixed, re-checked, accepted.'],
    ],
    issue: 'BCF',
  },
}

export const ISO_STRINGS: Record<IsoLang, IsoStrings> = { en, ...ISO_I18N }

export function isoStrings(lang: string): IsoStrings {
  return ISO_STRINGS[lang as IsoLang] ?? en
}
