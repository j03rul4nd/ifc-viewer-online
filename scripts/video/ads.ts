// Short ads (15 s or less, one feature each) and persona stories stitched from
// them. Run with: npm run video -- --set ads
// Viewer ads open openly licensed third-party models (models.ts) served on
// localhost; workspace ads reuse the preview with its sample data.
// Captions live in copy/<lang>.json under clips.<ad id>; personas under personas.
import type { Clip, Step } from './types.ts'
import { MODELS } from './models.ts'

const CDE_FRESH = { 'ifc:workspace-cde:v1': null }
const viewer = (models: string[], extra = '') => `/?model=${models.map((m) => `{models}/${m}`).join(',')}&autoframe=1${extra}`
const loaded: Step = { do: 'waitText', text: 'All models loaded', timeout: 240000, hold: 1500 }
// The properties panel covers half the 3D view in a 16:9 frame: fold it away.
// Kiosk mode is the canvas only: no text to wait for, so give the model time.
const settle: Step = { do: 'wait', ms: 25000 }
const hidePanel: Step = { do: 'click', target: { role: ['button', 'Hide panel'] }, hold: 1200, only: 'h' }

export const ADS: Clip[] = [
  {
    id: 'ad-bridge',
    url: viewer(['chesapeake.ifc'], '&validate=0&ui=kiosk'),
    models: ['chesapeake.ifc'],
    credit: MODELS['chesapeake.ifc'].credit,
    ready: '',
    before: [settle],
    film: ['whole', 'closer'],
    steps: [
      { do: 'wait', ms: 1, say: 'whole', hold: 2000 },
      { do: 'wheel', at: [0.68, 0.465], dy: -120, n: 26, say: 'closer', hold: 300 },
      { do: 'drag', from: [0.5, 0.5], to: [0.38, 0.42], ms: 2400, say: 'orbit', hold: 1000 },
    ],
  },
  {
    id: 'ad-health', orients: ['h'],
    url: viewer(['clinic_arch.ifc']),
    models: ['clinic_arch.ifc'],
    credit: MODELS['clinic_arch.ifc'].credit,
    ready: 'Home',
    before: [{ do: 'waitText', text: 'Fix first to recover the most', timeout: 240000, hold: 1500 }, hidePanel],
    film: ['score', 'first'],
    steps: [
      { do: 'zoom', target: { text: 'Fix first to recover the most' }, scale: 1.7, say: 'score', ms: 1700, hold: 200 },
      { do: 'spot', target: { text: 'Missing type' }, say: 'first', ms: 2000, hold: 200 },
      { do: 'click', target: { role: ['button', 'Show in 3D'] }, say: 'show', hold: 1900 },
    ],
  },
  {
    id: 'ad-clash', orients: ['h'],
    url: viewer(['clinic_arch.ifc', 'clinic_hvac.ifc'], '&validate=0'),
    models: ['clinic_arch.ifc', 'clinic_hvac.ifc'],
    credit: MODELS['clinic_arch.ifc'].credit,
    ready: 'Home',
    before: [loaded, hidePanel],
    film: ['run', 'count'],
    steps: [
      { do: 'click', target: { role: ['button', 'Tools'] }, say: 'two', hold: 100 },
      { do: 'click', target: { text: 'Clash detection', exact: true }, hold: 400 },
      { do: 'click', target: { role: ['button', 'Run tests'] }, say: 'run', hold: 50 },
      { do: 'waitText', text: 'clashes in', timeout: 60000, hold: 300, cut: true },
      { do: 'spot', target: { css: '[data-testid="clash-issue-count"]' }, say: 'count', ms: 1800, hold: 100 },
      { do: 'click', target: { role: ['button', 'See-through'] }, say: 'see', hold: 1300 },
    ],
  },
  {
    id: 'ad-bcf', orients: ['h'],
    url: viewer(['clinic_arch.ifc', 'clinic_hvac.ifc'], '&validate=0'),
    models: ['clinic_arch.ifc', 'clinic_hvac.ifc'],
    credit: MODELS['clinic_arch.ifc'].credit,
    ready: 'Home',
    before: [loaded, hidePanel,
      { do: 'click', target: { role: ['button', 'Tools'] }, hold: 300 },
      { do: 'click', target: { text: 'Clash detection', exact: true }, hold: 600 },
      { do: 'click', target: { role: ['button', 'Run tests'] }, hold: 300 },
      { do: 'waitText', text: 'clashes in', timeout: 60000, hold: 500 }],
    film: ['issue', 'export'],
    steps: [
      { do: 'click', target: { css: '[data-testid="clash-list"] button', nth: 0 }, say: 'issue', hold: 2000 },
      { do: 'hover', target: { role: ['button', 'Export BCF'] }, say: 'export', hold: 300 },
      { do: 'spot', target: { role: ['button', 'Export BCF'] }, ms: 1800, hold: 300 },
      
    ],
  },
  {
    id: 'ad-ids', orients: ['h'],
    url: viewer(['clinic_arch.ifc'], '&validate=0'),
    models: ['clinic_arch.ifc'],
    credit: MODELS['clinic_arch.ifc'].credit,
    ready: 'Home',
    before: [loaded, hidePanel],
    film: ['load', 'result'],
    steps: [
      { do: 'click', target: { role: ['button', 'Check'] }, say: 'load', hold: 50 },
      { do: 'click', target: { text: 'Check against IDS…' }, hold: 350 },
      { do: 'click', target: { text: 'Walls fire rating', exact: true }, hold: 100 },
      { do: 'click', target: { role: ['button', 'Run check'] }, say: 'run', hold: 50 },
      { do: 'waitText', text: 'Validated', timeout: 90000, hold: 200, cut: true },
      { do: 'zoom', target: { text: 'Validated' }, scale: 1.5, say: 'result', ms: 1200, hold: 50 },
      { do: 'click', target: { role: ['button', 'View results'] }, say: 'see', hold: 1300 },
    ],
  },
  {
    id: 'ad-mep',
    url: viewer(['duplex_mep.ifc'], '&validate=0&ui=kiosk'),
    budget: 5 * 1024 * 1024,
    models: ['duplex_mep.ifc'],
    credit: MODELS['duplex_mep.ifc'].credit,
    ready: '',
    before: [settle],
    film: ['every', 'closer'],
    steps: [
      { do: 'wheel', at: [0.5, 0.4], dy: -200, n: 2, say: 'every', hold: 1400 },
      { do: 'drag', from: [0.55, 0.45], to: [0.4, 0.38], ms: 2200, say: 'closer', hold: 400 },
      { do: 'wheel', at: [0.48, 0.4], dy: -160, n: 1, hold: 700 },
    ],
  },
  {
    id: 'ad-files',
    url: '/workspace/files',
    ready: 'Hospital Comarcal',
    local: CDE_FRESH,
    film: ['drop', 'preview'],
    steps: [
      { do: 'drop', target: { css: '[data-testid="cde-dropzone"]' }, file: 'zip', say: 'drop', hold: 200 },
      { do: 'waitText', text: 'HCA_Delivery_R4', timeout: 20000, hold: 300 },
      { do: 'click', target: { css: 'tr', has: 'HCA_Delivery_R4' }, hold: 1, only: 'v' },
      { do: 'scroll', target: { text: 'HCA_Delivery_R4' }, hold: 200 },
      { do: 'click', target: { text: 'HCA_Delivery_R4' }, say: 'unpacked', hold: 900 },
      { do: 'click', target: { text: 'HCA-NOR-ZZ-XX-M3-A-0004.ifc' }, say: 'preview', hold: 100 },
      { do: 'waitText', text: 'Schema', timeout: 60000, hold: 2400 },
    ],
  },
  {
    id: 'ad-search',
    url: '/workspace',
    plan: 'team',
    ready: 'Overview',
    film: ['open', 'jump'],
    steps: [
      { do: 'press', keys: 'Control+k', badge: ['Ctrl', 'K'], say: 'open', hold: 500, only: 'h' },
      { do: 'click', target: { css: '[data-testid="ws-search-button"]' }, say: 'open', hold: 500, only: 'v' },
      { do: 'type', input: 'hca', say: 'files', hold: 1400 },
      { do: 'press', keys: 'Control+a', hold: 100 },
      { do: 'type', input: '@searchFeature', hold: 700 },
      { do: 'hover', target: { css: '[role="dialog"] input' }, hold: 200 },
      { do: 'press', keys: 'Enter', hold: 2000, say: 'jump' },
    ],
  },
  {
    id: 'ad-roles',
    url: '/workspace/team',
    density: 1.5,
    plan: 'team',
    ready: 'Paid seats',
    film: ['create', 'toggle'],
    steps: [
      { do: 'click', target: { role: ['tab', 'Roles'] }, hold: 400, only: 'h' },
      { do: 'select', target: { css: 'select[data-tour="tabs"]' }, value: 'roles', hold: 400, only: 'v' },
      { do: 'click', target: { role: ['button', 'Create a role'] }, say: 'create', hold: 500 },
      { do: 'type', target: { css: '[role="dialog"] input' }, input: '@roleName', hold: 300 },
      { do: 'select', target: { css: '[role="dialog"] select' }, value: 'reviewer', say: 'free', hold: 1200 },
      { do: 'click', target: { role: ['switch', 'Files: Can edit'] }, say: 'toggle', hold: 1800 },
    ],
  },
  {
    id: 'ad-brand',
    url: '/workspace/settings',
    plan: 'team',
    ready: 'Helps us order the tools you see first.',
    film: ['logo', 'preview'],
    steps: [
      { do: 'click', target: { role: ['tab', 'Brand'] }, hold: 400, only: 'h' },
      { do: 'select', target: { css: 'select[data-tour="tabs"]' }, value: 'brand', hold: 400, only: 'v' },
      { do: 'upload', css: 'input[type=file]', files: ['logo'], say: 'logo', hold: 800 },
      { do: 'fill', target: { css: 'input[type=color]' }, value: '#1d4ed8', say: 'colour', hold: 700 },
      { do: 'zoom', target: { css: 'img[alt="Your logo"]' }, scale: 1.8, say: 'preview', ms: 2200 },
    ],
  },
  {
    id: 'ad-tender',
    url: '/delivery/',
    ready: 'R-008',
    density: 2.2,
    local: (copy) => ({ 'ifc-tender-register': tenderSeed(copy.tender) }),
    film: ['register', 'evidence'],
    steps: [
      { do: 'spot', target: { text: '8 requirements' }, say: 'register', ms: 1600, hold: 300 },
      { do: 'click', target: { text: 'Walls carry a fire rating' }, say: 'evidence', hold: 500 },
      { do: 'scroll', target: { text: '9 of 57 walls fail' }, hold: 300 },
      { do: 'spot', target: { text: '9 of 57 walls fail' }, ms: 1600, hold: 300 },
      { do: 'spot', target: { role: ['button', 'BCF'] }, say: 'bcf', ms: 1400, hold: 300 },
    ],
  },
]

// Persona stories: a problem card, three ads' best beats, then the payoff on the end card.
// page = the landing each story belongs on.
export const PERSONAS: Array<{ id: string; page: string; clips: string[] }> = [
  { id: 'bim-coordinator', page: '/ifc-validator/', clips: ['ad-health', 'ad-ids', 'ad-clash'] },
  { id: 'studio-owner', page: '/lightweight-cde-bim-studio/', clips: ['ad-files', 'ad-brand', 'ad-roles'] },
  { id: 'contractor', page: '/for-contractors/', clips: ['ad-tender', 'ad-clash', 'ad-bcf'] },
  { id: 'mep-engineer', page: '/for-engineering/', clips: ['ad-mep', 'ad-clash', 'ad-bcf'] },
  { id: 'asset-owner', page: '/digital-twin-examples/', clips: ['ad-bridge', 'ad-mep', 'ad-search'] },
]

import { tender as tenderSeed } from './clips.ts'
