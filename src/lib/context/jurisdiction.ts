// Jurisdiction guess (E-CONTEXT C-3, D-445). Weighted vote, every point carries evidence:
// postal country 0.5 > geo (EPSG / site lat-lon) 0.3 > classification system 0.2 > room-name language 0.1.

import type { ContextSummaryV1, ModelContext } from './types'

const POSTAL: [RegExp, string][] = [
  [/^(es|esp|spain|espa[nñ]a|espanya)$/i, 'ES'],
  [/^(uk|gb|gbr|united kingdom|great britain|england|scotland|wales|northern ireland)$/i, 'UK'],
  [/^(nl|nld|netherlands|the netherlands|nederland|holland)$/i, 'NL'],
  [/^(de|deu|germany|deutschland)$/i, 'DE'],
  [/^(fr|fra|france)$/i, 'FR'],
  [/^(sg|sgp|singapore)$/i, 'SG'],
  [/^(us|usa|united states|united states of america)$/i, 'US'],
  [/^(se|swe|sweden|sverige|no|nor|norway|norge|dk|dnk|denmark|danmark|fi|fin|finland|suomi|is|iceland)$/i, 'NORDIC'],
]

const EPSG: [number, number, string][] = [
  [25829, 25831, 'ES'], [23029, 23031, 'ES'], [4258, 4258, 'ES'],
  [27700, 27700, 'UK'], [7405, 7405, 'UK'],
  [28992, 28992, 'NL'], [7415, 7415, 'NL'],
  [25832, 25833, 'DE'], [31466, 31469, 'DE'], [5677, 5677, 'DE'],
  [2154, 2154, 'FR'], [3942, 3950, 'FR'],
  [3414, 3414, 'SG'],
  [2225, 2290, 'US'], [26901, 26923, 'US'], [32100, 32166, 'US'], [6339, 6360, 'US'],
  [3006, 3018, 'NORDIC'], [5105, 5130, 'NORDIC'], [3067, 3067, 'NORDIC'], [25834, 25835, 'NORDIC'],
]

// Rough bounding boxes [latMin, latMax, lonMin, lonMax]; order matters for overlaps.
const BOXES: [number, number, number, number, string][] = [
  [1.1, 1.5, 103.6, 104.1, 'SG'],
  [50.7, 53.6, 3.3, 7.3, 'NL'],
  [49.9, 60.9, -8.7, 1.8, 'UK'],
  [27.6, 43.8, -18.2, 4.4, 'ES'],
  [47.2, 55.1, 5.8, 15.1, 'DE'],
  [41.3, 51.1, -5.2, 8.3, 'FR'],
  [54.5, 71.2, 4.5, 31.6, 'NORDIC'],
  [24.5, 49.4, -125, -66.9, 'US'],
]

const CLASSIFICATION: [RegExp, string][] = [
  [/uniclass/i, 'UK'],
  [/nl[-\s]?sfb|stabu/i, 'NL'],
  [/omniclass|uniformat|masterformat/i, 'US'],
  [/coclass|ccs|bsab|talo\s?2000/i, 'NORDIC'],
  [/gubimclass/i, 'ES'],
  [/din\s?276/i, 'DE'],
]

const LANG: Record<string, string> = { es: 'ES', nl: 'NL', de: 'DE', fr: 'FR' }

export function countryFromPostal(raw?: string): string | undefined {
  const s = raw?.trim()
  if (!s) return undefined
  return POSTAL.find(([re]) => re.test(s))?.[1]
}

export function countryFromEpsg(code?: number): string | undefined {
  if (!code) return undefined
  return EPSG.find(([a, b]) => code >= a && code <= b)?.[2]
}

export function countryFromLatLon(ll?: [number, number]): string | undefined {
  if (!ll) return undefined
  const [lat, lon] = ll
  return BOXES.find(([a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d)?.[4]
}

// Localised Archicad builds name their market in the header ("ARCHICAD-64 20.0.0 GER FULL").
const ARCHICAD_LOCALE: Record<string, string> = {
  GER: 'DE', NED: 'NL', NLD: 'NL', UKI: 'UK', FRA: 'FR', SPA: 'ES', ESP: 'ES', USA: 'US',
  NOR: 'NORDIC', SWE: 'NORDIC', FIN: 'NORDIC', DEN: 'NORDIC',
}

export function countryFromToolLocale(h: ContextSummaryV1['header']): string | undefined {
  const all = `${h.originatingSystem ?? ''} ${h.app ?? ''}`
  const m = /archicad[^,;]*?\b(GER|NED|NLD|UKI|FRA|SPA|ESP|USA|NOR|SWE|FIN|DEN)\b/i.exec(all)
  return m ? ARCHICAD_LOCALE[m[1].toUpperCase()] : undefined
}

export function guessJurisdiction(s: ContextSummaryV1): ModelContext['jurisdiction'] {
  const votes = new Map<string, number>()
  const evidence = new Map<string, string[]>()
  const vote = (cc: string | undefined, w: number, why: string) => {
    if (!cc) return
    votes.set(cc, (votes.get(cc) ?? 0) + w)
    evidence.set(cc, [...(evidence.get(cc) ?? []), why])
  }

  vote(countryFromPostal(s.postal.country), 0.5, `postal:${s.postal.country}`)
  const byEpsg = countryFromEpsg(s.geo.epsg)
  if (byEpsg) vote(byEpsg, 0.3, `epsg:${s.geo.epsg}`)
  else vote(countryFromLatLon(s.geo.siteLatLon), 0.3, `site:${s.geo.siteLatLon?.join(',')}`)

  const seen = new Set<string>()
  for (const name of Object.keys(s.classificationSystems)) {
    const cc = CLASSIFICATION.find(([re]) => re.test(name))?.[1]
    if (cc && !seen.has(cc)) { seen.add(cc); vote(cc, 0.2, `classification:${name}`) }
  }

  const langs = Object.entries(s.nameLangHints).filter(([l]) => LANG[l]).sort((a, b) => b[1] - a[1])
  if (langs[0] && langs[0][1] >= 2) vote(LANG[langs[0][0]], 0.1, `lang:${langs[0][0]}×${langs[0][1]}`)

  const loc = countryFromToolLocale(s.header)
  if (loc) vote(loc, 0.1, `tool-locale:${loc}`)

  const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]
  if (!top) return { confidence: 0, evidence: [] }
  const [country, w] = top
  // Language alone (e.g. Spanish names) never asserts a country: Spain vs Latin America.
  const confidence = Math.round(Math.min(1, w) * 100) / 100
  return { country, confidence, evidence: evidence.get(country) ?? [] }
}
