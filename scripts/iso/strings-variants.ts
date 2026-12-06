// Words of the explainer VARIANTS (scripts/iso/variants.ts): other ways of
// drawing the same four ideas, so two pages never show the same picture.
// {n}, {mm}, {pass}, {fail}, {untested}, {pct} are filled in from the geometry.
// The drawing carries only numbers; every sentence lives here.

import { VARIANT_I18N } from './strings-variants-i18n'
import type { IsoLang } from './strings'

export interface VariantText { title: string; desc: string; kicker: string; notes: string[] }

export interface VariantStrings {
  clashVoid: VariantText
  clashReroute: VariantText & { before: [string, string]; after: [string, string] }
  clashLayers: VariantText
  idsSieve: VariantText
  idsInspector: VariantText & { card: string; lines: string[] }
  idsHeatmap: VariantText & { band: [string, string, string] }
  bcfViewpoints: VariantText
  bcfLifecycle: VariantText & { steps: [string, string][]; tag: string }
  bcfRoundtrip: VariantText
  flowVersions: VariantText
  flowGate: VariantText
}

const en: VariantStrings = {
  clashVoid: {
    title: 'A clash measured inside the ceiling void',
    desc: 'Section through the ceiling void of floor 2: concrete beam, supply duct, sprinkler pipe and suspended ceiling. The duct enters the beam by {mm} mm; the hatched band is the clearance the coordination rules ask for.',
    kicker: 'Clash detection · section',
    notes: [
      'Concrete beam under the slab: the fixed element.',
      'Supply duct: {mm} mm into the beam. A hard clash.',
      'Clearance band under the beam ({tol} mm). Entering it is a soft clash, even without touching.',
      'Sprinkler pipe: clear of the beam and of the band.',
      'Suspended ceiling: everything has to fit above this line.',
    ],
  },
  clashReroute: {
    title: 'Before and after: the duct rerouted under the beams',
    desc: 'The same bay twice. Before, a supply duct runs straight through {n} beams. After, the duct drops below the beam soffits and the clash group closes.',
    kicker: 'Clash detection · fix',
    notes: [],
    before: ['Before: {n} clashes', 'The duct runs at beam height. Every crossing is red and grouped into one issue.'],
    after: ['After: 0 clashes', 'The duct drops {mm} mm under the soffits. The re-check comes back clean.'],
  },
  clashLayers: {
    title: 'Three disciplines, pulled apart',
    desc: 'Floor 2 split into its three models: structure on top, ductwork in the middle, walls and fit-out below. Dashed lines run through every place where two layers occupy the same space.',
    kicker: 'Clash detection · disciplines',
    notes: [
      'Structural model: beams and column heads.',
      'MEP model: the supply duct and its branches.',
      'Architectural model: walls, doors and windows.',
      'Duct × beam: {n} clashes, aligned through the layers.',
      'Branch × wall: {m} clashes, where the ducts pass through partitions.',
    ],
  },
  idsSieve: {
    title: 'An IDS rule works like two sieves',
    desc: 'Every element of floor 2 meets two gates. The first asks whether the rule applies (is it a wall?); the second checks the requirement (does it carry a fire rating?). Each element ends in one of three trays.',
    kicker: 'IDS · applicability and requirement',
    notes: [
      'Applicability gate: only IfcWall goes through.',
      'Requirement gate: Pset_WallCommon.FireRating must have a value.',
      'Passed: {pass} walls.',
      'Failed: {fail} walls without the property.',
      'Not tested: {untested} elements the rule does not cover. Never counted as passed.',
    ],
  },
  idsInspector: {
    title: 'One wall, property by property',
    desc: 'A single partition of floor 2 opened in the property inspector. Each property the IDS asks for is read from the model and compared with the requirement.',
    kicker: 'IDS · property check',
    notes: [
      'The wall being checked, selected in the model.',
      'The door in it is a different class: this rule does not test it.',
      'One missing value is enough to fail the wall.',
    ],
    card: 'IfcWall · partition',
    lines: [
      '✓ Pset_WallCommon.FireRating = EI 60',
      '✓ Pset_WallCommon.IsExternal = false',
      '✓ Pset_WallCommon.AcousticRating = 45 dB',
      '✗ Pset_WallCommon.LoadBearing: missing',
    ],
  },
  idsHeatmap: {
    title: 'Compliance across a whole storey',
    desc: 'Floor 2 of the whole building, flat by flat. Each zone is coloured by the share of its elements that pass the IDS rules, so the areas that need work stand out before anyone opens a report.',
    kicker: 'IDS · coverage map',
    notes: [
      'Best zone: {pct}% of its elements pass.',
      'Worst zone: {low}% pass. One team, one set of missing properties.',
      'Across the storey: {pct2}% pass.',
    ],
    band: ['90–100 %', '60–90 %', 'Under 60 %'],
  },
  bcfViewpoints: {
    title: 'Three issues, three saved cameras',
    desc: 'Each BCF issue saves where the reviewer was standing and what they were looking at. Three issues on floor 2, each with its own numbered camera and view cone.',
    kicker: 'BCF · viewpoints',
    notes: [
      'Issue 1: duct across the beam, seen from the corridor.',
      'Issue 2: the same duct, seen along the wing.',
      'Issue 3: a branch duct through a partition, seen from above.',
    ],
  },
  bcfLifecycle: {
    title: 'The life of one BCF issue',
    desc: 'The same duct and beam through the four states of an issue: found, assigned, fixed in the model, verified and closed.',
    kicker: 'BCF · lifecycle',
    notes: [],
    steps: [
      ['Open', 'The clash is found and saved with its camera and the two elements.'],
      ['Assigned', 'The issue goes to the MEP team, with a due date.'],
      ['Fixed', 'The duct is lowered in the next model version.'],
      ['Closed', 'The same viewpoint is opened again; the check is clean, so the issue is closed.'],
    ],
    tag: 'MEP',
  },
  bcfRoundtrip: {
    title: 'One issue, two teams, two tools',
    desc: 'The coordinator raises the issue in one program; the MEP engineer opens it in another, at the same camera, with the same elements selected. The reply travels back the same way.',
    kicker: 'BCF · round trip',
    notes: [
      'Coordinator: the issue is raised with a camera and the clashing elements.',
      'The BCF file carries the camera, the element GUIDs, the snapshot and the comments.',
      'MEP engineer: a different program opens the same view.',
      'The answer (fixed, with a comment) returns to the coordinator.',
    ],
  },
  flowVersions: {
    title: 'Four versions of the same model',
    desc: 'Floor 2 as delivered four times. Each version is checked against the same rules; the failures fall and the score rises until the model is accepted.',
    kicker: 'Delivery · versions',
    notes: [
      'v1: first internal check. Score {s1}.',
      'v2: naming and properties fixed. Score {s2}.',
      'v3: a few walls still fail. Score {s3}.',
      'v4: everything passes. Score {s4}, accepted.',
    ],
  },
  flowGate: {
    title: 'A gate between contractor and client',
    desc: 'The client sets the bar; the contractor checks the model against it before sending. The gate opens only when the model is green, so the client never receives a delivery that is already known to fail.',
    kicker: 'Delivery · acceptance gate',
    notes: [
      'Contractor side: the model is checked before it leaves.',
      'Gate closed: {fail} elements still fail. The delivery waits.',
      'Gate open: every rule passes.',
      'Client side: the delivery arrives already checked.',
    ],
  },
}

export const VARIANT_STRINGS: Record<IsoLang, VariantStrings> = { en, ...VARIANT_I18N }

export function variantStrings(lang: string): VariantStrings {
  return VARIANT_STRINGS[lang as IsoLang] ?? en
}
