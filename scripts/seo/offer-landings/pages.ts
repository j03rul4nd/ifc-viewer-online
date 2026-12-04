// The two paid-direction pages written by scripts/seo/generate-offer-landings.ts
// (docs/business-growth/07 §2–4): IFC delivery control (Project plan) and the
// one-off IFC compliance report. Where each lives, what it shows, which plan
// price it quotes and what the demo videos are.

import type { Lang, Offer } from './types'
import { DELIVERY_DEMO } from '../delivery-demo'

export const SITE = 'https://www.ifcvieweronline.eu'
export const LANGS: Lang[] = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const OFFERS: Offer[] = ['delivery', 'report']
export const LASTMOD = '2026-12-04'

/**
 * Path of each page, without slashes at the ends. Deliberately not the buyer
 * pages (/for-contractors/, /es/para-constructoras/…), which talk about the
 * buyer; these talk about the offer, and both link to each other.
 */
export const SLUGS: Record<Offer, Record<Lang, string>> = {
  delivery: { en: 'ifc-delivery-control', es: 'es/control-entregas-ifc', de: 'de/ifc-lieferkontrolle', fr: 'fr/controle-livraisons-ifc', pt: 'pt/controlo-entregas-ifc', it: 'it/controllo-consegne-ifc', ca: 'ca/control-lliuraments-ifc', zh: 'zh/ifc-delivery-control', ja: 'ja/ifc-delivery-control', th: 'th/ifc-delivery-control' },
  report: { en: 'ifc-compliance-report', es: 'es/certificado-ifc', de: 'de/ifc-pruefbericht', fr: 'fr/rapport-conformite-ifc', pt: 'pt/relatorio-conformidade-ifc', it: 'it/report-conformita-ifc', ca: 'ca/certificat-ifc', zh: 'zh/ifc-compliance-report', ja: 'ja/ifc-compliance-report', th: 'th/ifc-compliance-report' },
}

/** The plan each page opens on /pricing/ (?role=). */
export const ROLE: Record<Offer, string> = { delivery: 'receive', report: 'solo' }

/** Pricing (docs/business-growth/SPINE.md, D-370). Euros, VAT excluded. */
export const PRICE = { project: 149, projectAnnual: 119, report: 19, pack5: 69, pro: 29 } as const

/** The live demo of delivery control (T-372, English only). */
export const LIVE_DEMO: string | null = DELIVERY_DEMO

// ── Captures ────────────────────────────────────────────────────────────────
export interface Shot { path: string; width: number; height: number; webp: [number, string][] }

export const HERO: Record<Offer, Shot> = {
  delivery: {
    path: '/images/solutions/reception-review-queue-before-after.jpg', width: 1600, height: 1406,
    webp: [[800, '/images/solutions/reception-review-queue-before-after-800.webp'], [1600, '/images/solutions/reception-review-queue-before-after-1600.webp']],
  },
  report: {
    path: '/images/home/ifc-validation-health-score-issues-in-3d.jpg', width: 1600, height: 900,
    webp: [[800, '/images/home/ifc-validation-health-score-issues-in-3d-800.webp'], [1600, '/images/home/ifc-validation-health-score-issues-in-3d-1600.webp']],
  },
}

// ── Demo videos ─────────────────────────────────────────────────────────────
// Real screen recordings of the viewer (scripts/video/record-offer-demos.mjs),
// no sound, captions per language written from the copy's `video.cues`.

export const VIDEO_DIR = '/videos/offer/'
export interface Video { id: string; duration: number; cues: [number, number][] }
export const VIDEO: Record<Offer, Video> = {
  delivery: { id: 'delivery', duration: 84, cues: [[0, 24], [24, 37], [37, 49], [49, 59], [59, 71], [71, 84]] },
  report: { id: 'report', duration: 63, cues: [[0, 20], [20, 26], [26, 32], [32, 43], [43, 49], [49, 63]] },
}

/** The model in every capture and video (scripts/video/record-offer-demos.mjs). */
export const SAMPLE_MODEL = { file: 'Ifc2x3_Duplex_Architecture.ifc', size: '2.3 MB', schema: 'IFC2X3' } as const

/**
 * Numbered callouts on each step capture, as [x %, y %] of the 1280×720 frame,
 * pointing at real UI elements. Labels per language in details.ts.
 */
export const CALLOUTS: Record<Offer, [[number, number], [number, number]][]> = {
  delivery: [
    [[36.6, 44.6], [53.8, 44.6]], // IDS file chip, "5 specs"
    [[32.3, 60.4], [44, 60.4]], // score ring, "1 fail"
    [[24, 76.8], [44, 81.2]], // failing rule row, GUID + missing property
    [[81.3, 75.5], [80.5, 79.6]], // HTML, BCF in the export menu
  ],
  report: [
    [[42.3, 3.2], [57, 57.6]], // Validate button, file chip with size
    [[47.1, 3.2], [27.2, 77.6]], // score + issue count, top rule
    [[27.9, 84.9], [95.9, 89.4]], // duplicate-name rule, "Fix all 4"
    [[37.3, 49.6], [38.3, 61.4]], // Certificate tile, Delivery report tile
  ],
}

/** [text](key) targets. */
export const LINK_KEYS = ['viewer', 'validator', 'pricing', 'delivery', 'report', 'contractors', 'engineering', 'privacy'] as const
