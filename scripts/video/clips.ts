// The launch clips. Each one is a short, honest walk through a real screen of
// the workspace preview (/workspace with the pricing preview on) or the free
// delivery tools. Captions live in copy/<lang>.json under clips.<id>.beats.
import type { Clip } from './types.ts'

// A tender requirement register as a BIM manager keeps it: clauses from an
// EIR, how each is verified, evidence from checked models. Same data as the
// landing captures (scripts/seo/core-landings/capture.cjs), in Spanish for es.
const tender = (es: boolean) => {
  const T = (en: string, sp: string) => (es ? sp : en)
  const at = '2026-12-09T10:00:00.000Z'
  const gid = (i: number) => ('2O2Fr$t4X7Zf8NOew3FL' + 'ABCDEFGHIJ'[i] + 'k').slice(0, 22)
  const ids = (id: string, entity: string, property: string, pset?: string) => ({ kind: 'ids', rule: { id, type: 'requiredProperty', entity, property, ...(pset ? { pset } : {}), severity: 'error' } })
  const ev = (passed: boolean, detail: string, extra = {}) => [{ at, kind: 'ids', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed, detail, ...extra }]
  return {
    format: 'ifc-requirement-register', version: 1, id: 'hn-eir', title: T('Hospital Norte: EIR rev C', 'Hospital Norte: EIR rev. C'),
    sources: [{ id: 'eir', name: 'EIR_Hospital_Norte_revC.pdf' }], updatedAt: at,
    records: [
      { id: 'R-001', ref: '4.2.1', source: { doc: 'eir', page: 12, quote: T('All walls shall carry a fire rating in Pset_WallCommon.', 'Todos los muros indicarán su resistencia al fuego en Pset_WallCommon.') }, text: T('Walls carry a fire rating (Pset_WallCommon.FireRating)', 'Los muros tienen resistencia al fuego (Pset_WallCommon.FireRating)'), category: 'model_data', method: ids('w', 'IfcWall', 'FireRating', 'Pset_WallCommon'), owner: T('Architecture', 'Arquitectura'), due: '2026-12-20', status: 'not_met', evidence: ev(false, T('9 of 57 walls fail', '9 de 57 muros fallan'), { failing: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(gid) }) },
      { id: 'R-002', ref: '4.2.3', source: { doc: 'eir', page: 12 }, text: T('Doors carry a fire rating', 'Las puertas tienen resistencia al fuego'), category: 'model_data', method: ids('d', 'IfcDoor', 'FireRating', 'Pset_DoorCommon'), owner: T('Architecture', 'Arquitectura'), status: 'met', evidence: ev(true, T('14 of 14 doors pass', '14 de 14 puertas cumplen')) },
      { id: 'R-003', ref: '4.3.2', source: { doc: 'eir', page: 13 }, text: T('Every space has a name and a number', 'Cada espacio tiene nombre y número'), category: 'model_data', method: ids('s', 'IfcSpace', 'Name'), owner: T('Architecture', 'Arquitectura'), status: 'met', evidence: ev(true, T('21 of 21 spaces pass', '21 de 21 espacios cumplen')) },
      { id: 'R-004', ref: '5.1', source: { doc: 'eir', page: 15 }, text: T('File names follow ISO 19650-2 (project-originator-volume-level-type-role-number)', 'Los nombres de archivo siguen ISO 19650-2 (proyecto-autor-volumen-nivel-tipo-rol-número)'), category: 'naming', method: { kind: 'naming' }, owner: T('All disciplines', 'Todas las disciplinas'), status: 'met', evidence: [{ at, kind: 'naming', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed: true }] },
      { id: 'R-005', ref: '6.2', source: { doc: 'eir', page: 18 }, text: T('Models are delivered in IFC 4 Reference View', 'Los modelos se entregan en IFC 4 Reference View'), category: 'delivery', method: { kind: 'manual' }, owner: 'BIM manager', status: 'met', evidence: [{ at, kind: 'signoff', passed: true, by: 'L. Méndez' }] },
      { id: 'R-006', ref: '6.4', source: { doc: 'eir', page: 19 }, text: T('No duplicate GlobalIds in any model', 'Ningún modelo tiene GlobalId duplicados'), category: 'quality', method: { kind: 'manual' }, owner: T('All disciplines', 'Todas las disciplinas'), due: '2026-12-15', status: 'open', evidence: [] },
      { id: 'R-007', ref: '7.1', source: { doc: 'eir', page: 22 }, text: T('A BIM execution plan is submitted within 30 days of award', 'El plan de ejecución BIM se entrega en 30 días desde la adjudicación'), category: 'document', method: { kind: 'document' }, owner: T('Contractor', 'Constructora'), due: '2027-01-15', status: 'open', evidence: [] },
      { id: 'R-008', ref: '7.3', source: { doc: 'eir', page: 23 }, text: T('COBie handover for maintainable assets', 'Entrega COBie de los activos mantenibles'), category: 'delivery', method: { kind: 'manual' }, owner: T('Contractor', 'Constructora'), status: 'not_applicable', override: { status: 'not_applicable', reason: T('Stage 3 delivery: COBie is due at handover', 'Entrega de fase 3: COBie se entrega al final'), by: 'L. Méndez', at }, evidence: [] },
    ],
  }
}

const CDE_FRESH = { 'ifc:workspace-cde:v1': null }

export const CLIPS: Clip[] = [
  {
    id: 'files',
    film: ['drop', 'unpacked', 'assign', 'preview'],
    url: '/workspace/files',
    ready: 'Hospital Comarcal',
    local: CDE_FRESH,
    steps: [
      { do: 'drop', target: { css: '[data-testid="cde-dropzone"]' }, file: 'zip', say: 'drop', hold: 200 },
      { do: 'waitText', text: 'HCA_Delivery_R4', timeout: 20000, hold: 300 },
      { do: 'spot', target: { css: 'tr', has: 'HCA_Delivery_R4' }, ms: 1300, hold: 200 },
      { do: 'click', target: { css: 'tr', has: 'HCA_Delivery_R4' }, hold: 1, only: 'v' },
      { do: 'click', target: { css: 'tr:has-text("HCA_Delivery_R4") button[aria-label="Colour and icon"]' }, say: 'colour', only: 'h', hold: 400 },
      { do: 'click', target: { role: ['radio', 'Blue'] }, only: 'h', hold: 300 },
      { do: 'click', target: { css: '[role="dialog"] button', has: 'Save', nth: 'last' }, only: 'h', hold: 500 },
      { do: 'click', target: { text: 'HCA_Delivery_R4' }, say: 'unpacked', hold: 900 },
      { do: 'click', target: { css: 'tr:has-text("A-0004") button[aria-label="Pin to top"]' }, say: 'pin', hold: 800 },
      { do: 'click', target: { css: 'tr:has-text("A-0004") button[aria-label="Assign"]' }, say: 'assign', hold: 400 },
      { do: 'select', target: { css: '[role="dialog"] select' }, value: 'm4', hold: 200 },
      { do: 'type', target: { css: '[role="dialog"] textarea' }, input: '@assignNote', hold: 300 },
      { do: 'click', target: { css: '[role="dialog"] button', has: 'Assign', nth: 'last' }, hold: 900 },
      { do: 'click', target: { text: 'HCA-NOR-ZZ-XX-M3-A-0004.ifc' }, say: 'preview', hold: 100 },
      { do: 'waitText', text: 'Schema', timeout: 60000, hold: 2600 },
    ],
  },
  {
    id: 'workflow',
    film: ['files', 'propose', 'proposed', 'saved'],
    url: '/workspace/workflows/clients',
    ready: 'Client templates',
    local: { 'ifc-ws-client-templates': [] },
    steps: [
      { do: 'click', target: { role: ['button', 'New client template'] }, say: 'bring', hold: 500 },
      { do: 'type', target: { css: '[role="dialog"] input:not([type=file])' }, input: '@client', hold: 400 },
      { do: 'upload', css: '[role="dialog"] input[type=file]', files: ['ids', 'csv'], say: 'files', hold: 1200 },
      { do: 'click', target: { role: ['button', 'Propose'] }, say: 'propose', hold: 400 },
      { do: 'waitText', text: 'Proposed workflow', timeout: 30000 },
      { do: 'spot', target: { css: '[role="dialog"]', has: 'Proposed workflow' }, say: 'proposed', ms: 2600, hold: 300 },
      { do: 'click', target: { role: ['button', 'Save template'] }, say: 'saved', hold: 1200 },
      { do: 'spot', target: { role: ['button', 'Start a project'] }, say: 'start', ms: 1800 },
    ],
  },
  {
    id: 'tender',
    film: ['register', 'evidence', 'bcf'],
    url: '/delivery/',
    ready: 'R-008',
    density: 2.2,
    local: (lang) => ({ 'ifc-tender-register': tender(lang === 'es') }),
    steps: [
      { do: 'spot', target: { text: '8 requirements' }, say: 'register', ms: 2200 },
      { do: 'click', target: { text: 'Walls carry a fire rating' }, say: 'evidence', hold: 600 },
      { do: 'scroll', target: { text: '9 of 57 walls fail' }, hold: 300 },
      { do: 'spot', target: { text: '9 of 57 walls fail' }, ms: 2000 },
      { do: 'scroll', target: { text: '8 requirements' }, hold: 200 },
      { do: 'hover', target: { role: ['button', 'Matrix (Excel)'] }, say: 'matrix', hold: 300 },
      { do: 'spot', target: { role: ['button', 'Matrix (Excel)'] }, ms: 1500, hold: 300 },
      { do: 'hover', target: { role: ['button', 'BCF'] }, say: 'bcf', hold: 300 },
      { do: 'spot', target: { role: ['button', 'BCF'] }, ms: 1800 },
    ],
  },
  {
    id: 'gate',
    film: ['every', 'minimum', 'audit'],
    url: '/workspace/quality',
    plan: 'team',
    ready: 'Model versions',
    steps: [
      { do: 'spot', target: { css: 'table', has: 'HCA_ARQ_v6.ifc' }, say: 'every', ms: 2200, only: 'h' },
      { do: 'spot', target: { text: 'HCA_ARQ_v6.ifc' }, say: 'every', ms: 2200, only: 'v' },
      { do: 'spot', target: { text: 'Minimum Health Score to publish' }, say: 'minimum', ms: 2000 },
      { do: 'spot', target: { text: 'A reviewer must approve' }, say: 'reviewer', ms: 1800 },
      { do: 'spot', target: { css: 'tr', has: 'Blocked HCA_EST_v4.ifc: score 71 below 80' }, say: 'audit', ms: 2400, only: 'h' },
      { do: 'spot', target: { text: 'Blocked HCA_EST_v4.ifc: score 71 below 80' }, say: 'audit', ms: 2400, only: 'v' },
    ],
  },
  {
    id: 'search',
    film: ['open', 'files', 'jump'],
    url: '/workspace',
    plan: 'team',
    ready: 'Overview',
    steps: [
      { do: 'press', keys: 'Control+k', badge: ['Ctrl', 'K'], say: 'open', hold: 500, only: 'h' },
      { do: 'click', target: { css: '[data-testid="ws-search-button"]' }, say: 'open', hold: 500, only: 'v' },
      { do: 'type', input: 'hca', say: 'files', hold: 1600 },
      { do: 'press', keys: 'Control+a', hold: 100 },
      { do: 'type', input: '@searchPerson', say: 'people', hold: 1500 },
      { do: 'press', keys: 'Control+a', hold: 100 },
      { do: 'type', input: '@searchFeature', say: 'features', hold: 900 },
      { do: 'hover', target: { css: '[role="dialog"] input' }, hold: 200 },
      { do: 'press', keys: 'Enter', hold: 2200, say: 'jump' },
    ],
  },
  {
    id: 'brand',
    film: ['logo', 'colour', 'preview'],
    url: '/workspace/settings',
    plan: 'team',
    ready: 'Profile',
    steps: [
      { do: 'click', target: { role: ['tab', 'Brand'] }, say: 'once', hold: 900, only: 'h' },
      { do: 'select', target: { css: 'select[data-tour="tabs"]' }, value: 'brand', say: 'once', hold: 900, only: 'v' },
      { do: 'type', target: { label: 'Company name' }, input: 'Estudio Norte BIM', hold: 400 },
      { do: 'upload', css: 'input[type=file]', files: ['logo'], say: 'logo', hold: 900 },
      { do: 'fill', target: { css: 'input[type=color]' }, value: '#1d4ed8', say: 'colour', hold: 900 },
      { do: 'zoom', target: { css: 'img[alt="Your logo"]' }, scale: 1.8, say: 'preview', ms: 2400 },
      { do: 'click', target: { role: ['button', 'Save'] }, say: 'everywhere', hold: 1600 },
    ],
  },
  {
    id: 'roles',
    film: ['create', 'free', 'toggle'],
    url: '/workspace/team',
    density: 1.5, // the role builder needs the room in longer languages
    plan: 'team',
    ready: 'Paid seats',
    steps: [
      { do: 'click', target: { role: ['tab', 'Roles'] }, say: 'roles', hold: 1400, only: 'h' },
      { do: 'select', target: { css: 'select[data-tour="tabs"]' }, value: 'roles', say: 'roles', hold: 1400, only: 'v' },
      { do: 'click', target: { role: ['button', 'Create a role'] }, say: 'create', hold: 700 },
      { do: 'type', target: { css: '[role="dialog"] input' }, input: '@roleName', hold: 400 },
      { do: 'select', target: { css: '[role="dialog"] select' }, value: 'reviewer', say: 'free', hold: 900 },
      { do: 'spot', target: { css: '[role="dialog"] aside' }, say: 'plain', ms: 2400 },
      { do: 'click', target: { role: ['switch', 'Files: Can edit'] }, say: 'toggle', hold: 1800 },
    ],
  },
]

/** Clip order in the launch film. */
export const FILM = ['files', 'workflow', 'tender', 'gate', 'search', 'brand', 'roles']
