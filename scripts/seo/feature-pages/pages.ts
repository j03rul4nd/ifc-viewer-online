// Facts behind the feature share pages: where each lives, which real captures
// it shows (public/screens/, made by plan-captures and proof-captures) and
// where its "try it" button goes.
//
// Figures in the copy come from these captures:
//   clash     clash-isolated.jpg  architecture × structure, 109 clashes in 93 groups,
//                                 1,987 elements, 3.7 s, ≈ 164,200 € rework (estimate),
//                                 free preview lists the first 20 of 93 issues
//             wukang-clash.jpg    Wukang Mansion, 64 clashes in 57 groups, 2,505 elements, 12 s
//   delivery  delivery-result-light.jpg  demo project, 1 of 4 deliveries accepted
//   report    wukang-health.jpg   Wukang Mansion, Health Score 83, 2,621 findings, ≈ 12 s
//             delivery-report.jpg report with each check and the file SHA-256
//   heavy     heavy-model-notice.jpg  89.9 MB tower rendering at about 1 FPS
//   autofix   auto-fix.jpg        score 88, 2 errors, "Fix them here for free, one by one"

import type { Feature, Lang } from './types'

export const SITE = 'https://www.ifcvieweronline.eu'
export const LANGS: Lang[] = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const FEATURES: Feature[] = ['clash', 'delivery', 'report', 'heavy', 'autofix']
export const LASTMOD = '2026-12-09'

/** One English slug per feature; other languages live under /<lang>/. Short enough to paste in a thread. */
export const SLUG: Record<Feature, string> = {
  clash: 'ifc-clash-check-rework-cost',
  delivery: 'subcontractor-ifc-delivery-check',
  report: 'verifiable-ifc-quality-report',
  heavy: 'open-large-ifc-files',
  autofix: 'fix-ifc-globalid-and-names',
}

/** Paid part not on sale yet (billing opens January 2027): the page says early access. */
export const EARLY: Record<Feature, boolean> = { clash: true, delivery: true, report: true, heavy: true, autofix: false }

/** Hero capture (also og:image) and second capture, as paths under public/. */
export const MEDIA: Record<Feature, [string, string]> = {
  clash: ['/screens/proof/clash-isolated.jpg', '/screens/plans/wukang-clash.jpg'],
  delivery: ['/screens/proof/delivery-result-light.jpg', '/screens/proof/ids-editor.jpg'],
  report: ['/screens/plans/wukang-health.jpg', '/screens/proof/delivery-report.jpg'],
  heavy: ['/screens/proof/heavy-model-notice.jpg', '/screens/plans/wukang-hero.jpg'],
  autofix: ['/screens/proof/auto-fix.jpg', '/screens/proof/validation-crop.jpg'],
}

/** Where "try it free" goes. `{app}` is the viewer in the page's language. */
export const TRY: Record<Feature, string> = {
  clash: '{app}',
  delivery: '/delivery/?demo=1',
  report: '{app}',
  heavy: '{app}',
  autofix: '{app}',
}

/** Source tag of the email form: feature:<id>:<utm_source|direct>. */
export const SOURCE_PREFIX = 'feature:'

/** Channels the distribution kits link with, as utm_source values. */
export const UTM_SOURCES = ['reddit', 'linkedin', 'medium', 'forum'] as const
