// Parser for the public Grandvalira status page HTML -> lift-status schema
// (src/lib/layers/connectors/lift-status.ts). Pure; used only by the local demo
// snapshot script. Not shipped in the app bundle.

const SECTION_RE = /<progress id="(facilities|slopes)-progress_([a-z0-9-]+)"/g
const BADGE_RE = /<span class="badge__label">([^<]*)<\/span>[\s\S]*?<span class="badge__icon[^"]*"[^>]*aria-label="([^"]*)"/g

function decode(s) {
  return s
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Telesquí - Previsió d'obertura" -> 'scheduled'. */
export function stateFromAria(aria) {
  const s = decode(aria).toLowerCase()
  const part = s.includes(' - ') ? s.slice(s.lastIndexOf(' - ') + 3) : s
  if (/previsi|program/.test(part)) return 'scheduled'
  if (/aturat|espera|hold/.test(part)) return 'hold'
  if (/^(parcialment )?(obert|oberta|habilitat|habilitada)/.test(part)) return 'open'
  return 'closed'
}

function slug(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/** Read the global and per-sector progress counters. */
export function parseCounters(html) {
  const out = {}
  for (const m of html.matchAll(/<progress id="([a-z0-9_-]+)"[^>]*max="(\d+)" value="(\d+)"/g)) {
    out[m[1]] = { open: Number(m[3]), total: Number(m[2]) }
  }
  return out
}

/** Parse the status page into { resortId, updatedAt, lifts, runs, counters }. */
export function parseGrandvaliraStatus(html, now = new Date()) {
  const marks = [...html.matchAll(SECTION_RE)].map((m) => ({ kind: m[1], sector: m[2], at: m.index }))
  const lifts = []
  const runs = []
  marks.forEach((mk, i) => {
    const nextAt = html.slice(mk.at + 10).search(/<progress id="/)
    const end = nextAt < 0 ? html.length : mk.at + 10 + nextAt
    const chunk = html.slice(mk.at, i + 1 < marks.length ? Math.min(end, marks[i + 1].at) : end)
    for (const b of chunk.matchAll(BADGE_RE)) {
      const name = decode(b[1])
      if (!name) continue
      const entry = { id: `${mk.sector}:${slug(name)}`, name, status: stateFromAria(b[2]) }
      ;(mk.kind === 'facilities' ? lifts : runs).push(entry)
    }
  })
  return { resortId: 'grandvalira', updatedAt: now.toISOString(), lifts, runs, counters: parseCounters(html) }
}
