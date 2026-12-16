// ─── Quality Gate: printable report and BCF of failing checks ────────────────
// Pure. The caller resolves every string (labels for checks, outcomes, states)
// so this file stays language-neutral like delivery/submission.ts. The logo is
// a raster data URL only (png/jpeg/webp): never SVG, which can carry script.

import { escapeHtml } from '../delivery/submission'
import type { BcfTopic } from '../../types'
import type { GateCheckResult, GateResult } from './gate'

export interface GateBrand { org?: string; logo?: string }

export interface GateReportStrings {
  title: string
  outcome: string
  file: string
  sha: string
  policy: string
  evaluated: string
  check: string
  result: string
  measured: string
  severity: string
  fingerprint: string
  disclaimer: string
  /** Per check id: its human label. */
  checkLabel: Record<string, string>
  state: Record<GateCheckResult['outcome'], string>
  sev: Record<GateCheckResult['severity'], string>
  /** Contains {{reason}}. */
  waived: string
}

const RASTER = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/

/** Only small raster data URLs are accepted as a logo. */
export function isSafeLogo(s: string | undefined, maxBytes = 300_000): s is string {
  return !!s && s.length <= maxBytes && RASTER.test(s)
}

// theme-allow-color: printed report, outside the app theme
const TONE: Record<GateResult['outcome'], string> = {
  approved: '#0b6b33', // theme-allow-color: printed report
  approved_with_observations: '#8a5a00', // theme-allow-color: printed report
  rejected: '#a32020', // theme-allow-color: printed report
  pending_review: '#8a5a00', // theme-allow-color: printed report
  processing_error: '#555555', // theme-allow-color: printed report
}

const CSS = [
  'body{font:13px/1.45 system-ui,sans-serif;color:#1a1a1a;margin:32px;max-width:820px}', // theme-allow-color: printed report
  'header{display:flex;align-items:center;gap:16px;border-bottom:1px solid #ddd;padding-bottom:12px;margin-bottom:16px}', // theme-allow-color: printed report
  '.logo{max-height:48px;max-width:180px}.org{font-weight:600}h1{font-size:18px;margin:0}',
  '.badge{display:inline-block;padding:4px 10px;border:1.5px solid currentColor;border-radius:999px;font-weight:600;margin:4px 0 12px}',
  'dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;margin:0 0 16px}dt{color:#666}dd{margin:0;word-break:break-all}', // theme-allow-color: printed report
  'table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eee;vertical-align:top}', // theme-allow-color: printed report
  'th{font-size:12px;color:#666}.n{font-variant-numeric:tabular-nums}.fail td:nth-child(2){color:#a32020;font-weight:600}.pass td:nth-child(2){color:#0b6b33}', // theme-allow-color: printed report
  '.w{font-size:12px;color:#555;margin-top:2px}footer{margin-top:20px;font-size:11.5px;color:#666}', // theme-allow-color: printed report
].join('\n')

export function buildGateReportHtml(r: GateResult, s: GateReportStrings, brand: GateBrand = {}, lang = 'en'): string {
  const e = escapeHtml
  const logo = isSafeLogo(brand.logo) ? `<img class="logo" src="${brand.logo}" alt="">` : ''
  const org = brand.org?.trim() ? `<div class="org">${e(brand.org.trim())}</div>` : ''
  const rows = r.checks.map((c) => {
    const measured = c.actual === null ? '—' : c.expected === null ? String(c.actual) : `${c.actual} / ${c.expected}`
    const waiver = c.waiver ? `<div class="w">${e(s.waived.replace('{{reason}}', c.waiver.reason))}</div>` : ''
    return `<tr class="${c.outcome}"><td>${e(s.checkLabel[c.id] ?? c.id)}${waiver}</td><td>${e(s.state[c.outcome])}</td><td class="n">${e(measured)}</td><td>${e(s.sev[c.severity])}</td></tr>`
  }).join('')
  return `<!DOCTYPE html><html lang="${e(lang)}"><head><meta charset="utf-8"><title>${e(s.title)} · ${e(r.file?.name ?? '')}</title>
<style>${CSS}</style></head><body>
<header>${logo}<div>${org}<h1>${e(s.title)}</h1></div></header>
<div class="badge" style="color:${TONE[r.outcome]}">${e(s.outcome)}</div>
<dl>
<dt>${e(s.file)}</dt><dd>${e(r.file?.name ?? '—')}</dd>
<dt>${e(s.sha)}</dt><dd><code>${e(r.file?.sha256 ?? '—')}</code></dd>
<dt>${e(s.policy)}</dt><dd>${e(r.policy.id)} · v${r.policy.version} · <code>${e(r.policy.fingerprint.slice(0, 16))}</code></dd>
<dt>${e(s.evaluated)}</dt><dd>${e(r.evaluatedAt)}</dd>
</dl>
<table><thead><tr><th>${e(s.check)}</th><th>${e(s.result)}</th><th>${e(s.measured)}</th><th>${e(s.severity)}</th></tr></thead><tbody>${rows}</tbody></table>
<footer><div>${e(s.fingerprint)}: <code>${e(r.fingerprint)}</code></div><p>${e(s.disclaimer)}</p></footer>
</body></html>`
}

/** Stable UUID-shaped id from hex, so re-exports update the same topic. */
function uuidFrom(hex: string): string {
  const h = (hex.replace(/[^0-9a-f]/gi, '0') + '0'.repeat(32)).slice(0, 32).toLowerCase()
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

/** One topic per check that failed (not waived) or had no evidence. */
export function gateBcfTopics(r: GateResult, s: Pick<GateReportStrings, 'checkLabel' | 'state'>, at = r.evaluatedAt): BcfTopic[] {
  const base = (r.file?.sha256 ?? r.fingerprint).slice(0, 16)
  return r.checks
    .filter((c) => c.outcome === 'fail' || c.outcome === 'missing')
    .map((c) => {
      const idx = r.checks.indexOf(c).toString(16).padStart(4, '0')
      const label = s.checkLabel[c.id] ?? c.id
      const measured = c.actual === null ? '' : ` (${c.actual}${c.expected === null ? '' : ` / ${c.expected}`})`
      return {
        guid: uuidFrom(base + idx + r.fingerprint.slice(0, 12)),
        title: `${r.file?.name ?? ''} · ${label}`,
        description: `${s.state[c.outcome]}${measured} · policy ${r.policy.id} v${r.policy.version}`,
        status: 'Open',
        topicType: c.severity === 'blocking' ? 'Error' : 'Warning',
        priority: c.severity === 'blocking' ? 'High' : 'Normal',
        creationDate: at,
        labels: ['quality-gate', c.kind],
        viewpoints: [],
        comments: [],
        source: 'generated' as const,
      }
    })
}
