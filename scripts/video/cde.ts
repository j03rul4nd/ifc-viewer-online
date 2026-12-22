// CDE explainers: how the paid workspace works, told in chapters, with music.
// Run with: npm run video -- --set cde   (then: npm run video:music)
// Each film is an opening card, a few chapters and an end card. A chapter is a
// clip of the workspace preview recorded whole; its hook is the chapter title.
// The clips are not published on their own: only the films are.
// Captions: copy/<lang>.json under clips.<clip id>; films under cde.<film id>.
// Where they play: blog articles that lead to the paid plans (src/lib/blog-scenes.ts).
import type { Clip } from './types.ts'

const CDE_FRESH = { 'ifc:workspace-cde:v1': null }
// The tour offers would cover the first lines of the page.
const TOURS = ['api-keys', 'billing', 'certificates', 'credentials', 'data', 'delivery', 'files', 'jobs', 'overview', 'privacy', 'project', 'projects', 'scene', 'scenes', 'settings', 'support', 'team', 'workflows', 'work']
const quiet = { 'ws-tours-seen': TOURS }

// Landscape only: they play inside articles, and the phone layout moves the controls they use.
export const CDE_CLIPS: Clip[] = [
  {
    id: 'cde-upload',
    url: '/workspace/files',
    plan: 'team', orients: ['h', 'v'],
    ready: 'Hospital Comarcal',
    local: { ...quiet, ...CDE_FRESH },
    steps: [
      { do: 'drop', target: { css: '[data-testid="cde-dropzone"]' }, file: 'zip', say: 'drop', hold: 200 },
      // The list settles after the unpacking: a click too soon opens nothing.
      { do: 'waitText', text: 'HCA_Delivery_R4', timeout: 20000, hold: 1800 },
      { do: 'click', target: { css: 'tr', has: 'HCA_Delivery_R4' }, dbl: false, say: 'unpacked', hold: 400 },
      { do: 'waitText', text: 'HCA-NOR-ZZ-XX-M3-A-0004.ifc', timeout: 15000, hold: 700 },
      { do: 'spot', target: { css: 'tr', has: 'HCA-NOR-ZZ-XX-M3-A-0004.ifc' }, say: 'named', ms: 2200, hold: 200 },
      { do: 'click', target: { text: 'HCA-NOR-ZZ-XX-M3-A-0004.ifc' }, say: 'preview', hold: 100 },
      { do: 'waitText', text: 'Schema', timeout: 60000, hold: 2400 },
    ],
  },
  {
    id: 'cde-gate',
    url: '/workspace/quality',
    plan: 'team', orients: ['h', 'v'],
    ready: 'HCA-NOR-ZZ-XX-M3-A-0001',
    local: quiet,
    steps: [
      { do: 'spot', target: { css: 'table', has: 'HCA-NOR-ZZ-XX-M3-A-0001' }, say: 'every', ms: 2400, only: 'h' },
      { do: 'spot', target: { text: 'HCA-NOR-ZZ-XX-M3-A-0001' }, say: 'every', ms: 2400, only: 'v' },
      { do: 'spot', target: { text: 'Minimum Health Score to publish' }, say: 'minimum', ms: 2200 },
      { do: 'spot', target: { text: 'A reviewer must approve' }, say: 'reviewer', ms: 2200 },
    ],
  },
  {
    id: 'cde-tasks',
    url: '/workspace/work',
    plan: 'team', orients: ['h', 'v'],
    ready: 'B-12',
    local: quiet,
    steps: [
      { do: 'type', target: { css: 'main input[type="text"], main input:not([type])', nth: 0 }, input: '@taskLine', say: 'write', hold: 500 },
      { do: 'press', keys: 'Enter', hold: 300 },
      { do: 'spot', target: { css: 'main ul > li', has: '#8' }, say: 'parsed', ms: 2200, hold: 200 },
      { do: 'click', target: { role: ['button', 'To approve'] }, say: 'approve', hold: 1800 },
    ],
  },
  {
    id: 'cde-client',
    url: '/workspace/pages',
    plan: 'team', orients: ['h', 'v'],
    ready: 'Hospital Comarcal',
    local: quiet,
    steps: [
      { do: 'click', target: { role: ['button', 'Progress'] }, say: 'layout', hold: 1400 },
      { do: 'spot', target: { css: 'main section, main article', has: 'Estudio Norte BIM', nth: 'last' }, say: 'brand', ms: 2600, hold: 200 },
      { do: 'click', target: { role: ['radio', 'Presentation'] }, say: 'model', hold: 2000 },
    ],
  },
  {
    id: 'cde-reception',
    // Reception has its own catalogue (rx), so its controls are found by place, not by text.
    url: '/workspace/reception/inbox',
    plan: 'team', orients: ['h', 'v'],
    ready: 'MDT-FAC-ZZ-XX-M3-X-01-S2-P03.ifc',
    local: quiet,
    steps: [
      { only: 'h', do: 'click', target: { css: 'main [role="tab"]', nth: 5 }, say: 'link', hold: 1600 },
      { only: 'h', do: 'click', target: { css: 'main button[aria-pressed]', nth: 1 }, say: 'fails', hold: 1800 },
      { only: 'h', do: 'click', target: { css: 'main [role="tab"]', nth: 1 }, say: 'inbox', hold: 1200 },
      { only: 'h', do: 'click', target: { css: 'main tr button', nth: 1 }, say: 'review', hold: 1200 },
      { only: 'h', do: 'spot', target: { css: '[role="dialog"]', has: 'P03' }, say: 'before', ms: 2000 },
      { only: 'h', do: 'press', keys: 'Escape', hold: 900 },
      { only: 'h', do: 'click', target: { css: 'main [role="tab"]', nth: 2 }, say: 'suppliers', hold: 900 },
      { only: 'h', do: 'spot', target: { css: 'main table' }, ms: 2000 },
      // On a phone the tabs are a select (ui Tabs), and lists are cards, not tables.
      { only: 'v', do: 'select', target: { css: 'main select[data-tour="tabs"]' }, value: 'supplier-view', say: 'link', hold: 1800 },
      { only: 'v', do: 'click', target: { css: 'main button[aria-pressed]', nth: 1 }, say: 'fails', hold: 1800 },
      { only: 'v', do: 'select', target: { css: 'main select[data-tour="tabs"]' }, value: 'inbox', say: 'inbox', hold: 1200 },
      { only: 'v', do: 'spot', target: { css: 'main li, main tr, main article', has: 'P03' }, say: 'review', ms: 2000 },
      { only: 'v', do: 'select', target: { css: 'main select[data-tour="tabs"]' }, value: 'suppliers', say: 'suppliers', hold: 1400 },
    ],
  },
  {
    id: 'cde-projects',
    url: '/workspace/projects',
    plan: 'team', orients: ['h', 'v'],
    ready: 'Hospital Comarcal',
    local: quiet,
    steps: [
      { do: 'spot', target: { css: 'table', has: 'Hospital Comarcal' }, say: 'score', ms: 2600, only: 'h' },
      { do: 'spot', target: { text: 'Hospital Comarcal' }, say: 'score', ms: 2600, only: 'v' },
    ],
  },
  {
    id: 'cde-mail',
    // Client updates have their own catalogue (mx): controls by place, not by text.
    url: '/workspace/mail',
    plan: 'team', orients: ['h', 'v'],
    ready: 'MDT',
    local: quiet,
    steps: [
      { do: 'click', target: { css: 'main div.flex.flex-col.gap-2 > button', nth: 1 }, say: 'weekly', hold: 1400 },
      { do: 'scroll', target: { css: 'main iframe' }, hold: 300 },
      { do: 'spot', target: { css: 'main iframe' }, say: 'real', ms: 2200 },
      { do: 'scroll', target: { css: 'main div.flex.flex-wrap.gap-2.mt-3 > button' }, hold: 300 },
      { do: 'click', target: { css: 'main div.flex.flex-wrap.gap-2.mt-3 > button' }, say: 'approve', hold: 2000 },
    ],
  },
]

/** The films: the clips each one joins, in order. `page`: where the reader comes from. */
export const CDE_FILMS: Array<{ id: string; clips: string[]; page: string }> = [
  { id: 'cde-how-it-works', clips: ['cde-upload', 'cde-gate', 'cde-tasks', 'cde-client'], page: '/blog/iso-19650-cde-small-studio/' },
  { id: 'cde-supplier-reception', clips: ['cde-reception', 'cde-gate'], page: '/blog/supplier-ifc-upload-page-no-account/' },
  { id: 'cde-client-updates', clips: ['cde-projects', 'cde-client', 'cde-mail'], page: '/blog/weekly-bim-client-update/' },
]
