// The two paid-direction pages written by scripts/seo/generate-offer-landings.ts
// (docs/business-growth/07 §2–4): IFC delivery control (Project plan) and the
// one-off IFC compliance report. Where each lives, what it shows, which plan
// price it quotes and what the demo videos are.

import recorded from './recorded.json'
import type { Lang, Offer } from './types'
import { DELIVERY_DEMO } from '../delivery-demo'

export const SITE = 'https://www.ifcvieweronline.eu'
export const LANGS: Lang[] = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const OFFERS: Offer[] = ['delivery', 'report']
export const LASTMOD = '2026-12-04'
/** The delivery page was given new pictures later. */
export const DELIVERY_LASTMOD = '2027-01-02'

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

/** Pricing (docs/business-growth/SPINE.md, D-370). Euros, VAT included. */
export const PRICE = { project: 149, projectAnnual: 119, report: 19, pack5: 69, pro: 29 } as const

/** The live demo of delivery control (T-372). */
export const LIVE_DEMO: string | null = DELIVERY_DEMO

// ── Captures ────────────────────────────────────────────────────────────────
export interface Shot { path: string; width: number; height: number; webp: [number, string][]; /** The same screen on a phone, a .webp. */ phone?: string }

export const HERO: Record<Offer, Shot> = {
  delivery: {
    // Proof captures: scripts/seo/proof-captures/capture.cjs (real run of the /delivery/ demo).
    path: '/screens/proof/delivery-result-light.jpg', width: 2080, height: 961,
    webp: [[2080, '/screens/proof/delivery-result-light.webp']], phone: '/screens/proof/delivery-result-phone.webp',
  },
  report: {
    path: '/screens/proof/delivery-report.jpg', width: 1616, height: 1072,
    webp: [[1616, '/screens/proof/delivery-report.webp']],
  },
}

// ── Demo videos ─────────────────────────────────────────────────────────────
// Real screen recordings of the viewer (scripts/video/record-offer-demos.mjs),
// no sound, captions per language written from the copy's `video.cues`.

export const VIDEO_DIR = '/videos/offer/'
export interface Video { id: string; duration: number; cues: [number, number][] }
type Point = [number, number]
interface Take { duration?: number; cues?: Point[]; callouts?: Point[][]; calloutsLight?: Point[][] }
/** What each recording measured: the app's text has another length in every language. */
const TAKES = recorded as unknown as Record<Offer, Partial<Record<Lang, Take>>>
/** The language of the demo a page shows: its own once both themes are recorded, else the English one. */
export const demoLang = (o: Offer, l: Lang): Lang => (TAKES[o]?.[l]?.callouts && TAKES[o]?.[l]?.calloutsLight ? l : 'en')
const take = (o: Offer, lang: Lang, key: keyof Take) => {
  const l = demoLang(o, lang)
  const v = TAKES[o]?.[l]?.[key]
  if (v === undefined) throw new Error(`recorded.json has no ${key} for ${o} ${l}: run scripts/video/record-offer-demos.mjs ${o} ${l}`)
  return v
}
export const video = (o: Offer, l: Lang): Video => ({ id: o, duration: take(o, l, 'duration') as number, cues: take(o, l, 'cues') as Point[] })

/** The model in every capture and video (scripts/video/record-offer-demos.mjs). */
export const SAMPLE_MODEL = { file: 'Ifc2x3_Duplex_Architecture.ifc', size: '2.3 MB', schema: 'IFC2X3' } as const

/**
 * Numbered callouts on each step capture, as [x %, y %] of the 1280×720 frame,
 * measured on the real UI elements while recording. Labels per language in details.ts.
 */
export const callouts = (o: Offer, l: Lang, light = false): Point[][] => take(o, l, light ? 'calloutsLight' : 'callouts') as Point[][]

/** [text](key) targets. */
export const LINK_KEYS = ['viewer', 'validator', 'pricing', 'delivery', 'report', 'contractors', 'engineering', 'privacy'] as const
