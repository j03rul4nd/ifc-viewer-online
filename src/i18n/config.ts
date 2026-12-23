import i18n from 'i18next'

import { DEFAULT_LOCALE } from './registry'
import { loadLocaleNamespace } from './lazyLoader'
import { initI18n } from './init'

// ── Re-export everything callers need (single import surface) ─────────────────
export { SUPPORTED_LOCALES, DEFAULT_LOCALE, LOCALE_REGISTRY } from './registry'
export type { SupportedLocale, LocaleDefinition }             from './registry'
export { LOCALE_LABELS, LOCALE_SHORT, LOCALE_MAP }            from './registry'

// ── Intl helpers ──────────────────────────────────────────────────────────────
export function formatNumber(value: number, lng = 'en'): string {
  return new Intl.NumberFormat(lng).format(value)
}
export function formatDate(value: Date, lng = 'en', opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(lng, opts).format(value)
}

// ── Eagerly bundle the DEFAULT locale (EN) ────────────────────────────────────
// This guarantees all keys are available on the very first synchronous render,
// preventing "t(...).map is not a function" crashes from returnObjects calls.
// All OTHER locales (es, fr, de, …) are loaded on-demand via the backend below.

import enCommon      from '../locales/en/common.json'
import enToolbar     from '../locales/en/toolbar.json'
import enValidation  from '../locales/en/validation.json'
import enViewer      from '../locales/en/viewer.json'
import enSidebar     from '../locales/en/sidebar.json'
import enLanding     from '../locales/en/landing.json'
import enMeasurement from '../locales/en/measurement.json'
import enEditor      from '../locales/en/editor.json'
import enErrors      from '../locales/en/errors.json'
import enToasts      from '../locales/en/toasts.json'
import enTree        from '../locales/en/tree.json'
import enBlog        from '../locales/en/blog.json'
import enGeo         from '../locales/en/geo.json'
import enSolar       from '../locales/en/solar.json'
import enTour        from '../locales/en/tour.json'
import enMeeting     from '../locales/en/meeting.json'
import enClient      from '../locales/en/client.json'
import enIds         from '../locales/en/ids.json'
import enEir         from '../locales/en/eir.json'
import enInvite      from '../locales/en/invite.json'
import enCapture     from '../locales/en/capture.json'
import enVerify      from '../locales/en/verify.json'
import enPro         from '../locales/en/pro.json'
import enPointCloud  from '../locales/en/pointcloud.json'
import enMesh        from '../locales/en/mesh.json'
import enLayers      from '../locales/en/layers.json'
import enVideo       from '../locales/en/video.json'
import enDrawings    from '../locales/en/drawings.json'
import enLoading     from '../locales/en/loading.json'
import enCompare     from '../locales/en/compare.json'
import enHoneyCompare from '../locales/en/honey-compare.json'
import enHoneySend from '../locales/en/honey-send.json'
import enHoneyJobs from '../locales/en/honey-jobs.json'
import enSite        from '../locales/en/site.json'
import enAutofixGeo   from '../locales/en/autofix-geo.json'
import enAutofixProxy from '../locales/en/autofix-proxy.json'
import enAutofixQto   from '../locales/en/autofix-qto.json'

const EN_RESOURCES = {
  common:      enCommon,
  toolbar:     enToolbar,
  validation:  enValidation,
  viewer:      enViewer,
  sidebar:     enSidebar,
  landing:     enLanding,
  measurement: enMeasurement,
  editor:      enEditor,
  errors:      enErrors,
  toasts:      enToasts,
  tree:        enTree,
  blog:        enBlog,
  geo:         enGeo,
  ids:         enIds,
  eir:         enEir,
  invite:      enInvite,
  capture:     enCapture,
  verify:      enVerify,
  pro:         enPro,
  solar:       enSolar,
  tour:        enTour,
  meeting:     enMeeting,
  client:      enClient,
  pointcloud:  enPointCloud,
  mesh:        enMesh,
  layers:      enLayers,
  video:       enVideo,
  drawings:    enDrawings,
  loading:     enLoading,
  compare:     enCompare,
  'honey-compare': enHoneyCompare,
  'honey-send': enHoneySend,
  'honey-jobs': enHoneyJobs,
  site:        enSite,
  'autofix-geo':   enAutofixGeo,
  'autofix-proxy': enAutofixProxy,
  'autofix-qto':   enAutofixQto,
} as const

// The init guard for DEFAULT_LOCALE exists purely to prevent a Rollup
// "static + dynamic import of same file" warning: EN namespaces are already in
// EN_RESOURCES, so the backend is only asked for the ones named below.
initI18n(EN_RESOURCES, (language, namespace) => {
  // The paid workspace namespace is never bundled, not even in EN: it loads with its route.
  if (language === DEFAULT_LOCALE && namespace !== 'workspace' && namespace !== 'search' && namespace !== 'sketch' && namespace !== 'delivery' && namespace !== 'ski' && namespace !== 'reality' && namespace !== 'lidar' && namespace !== 'addmedia' && namespace !== 'context-why' && namespace !== 'project' && namespace !== 'billing') return Promise.resolve({}) // already bundled; guard for Rollup
  return loadLocaleNamespace(language, namespace)
})

export default i18n
