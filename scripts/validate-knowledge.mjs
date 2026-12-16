// ─── knowledge pack validator ────────────────────────────────────────────────
// Build-time check for src/knowledge/ (E-CONTEXT, D-445). Fails on:
//  - pack shape (kind, id, packVersion, reviewedAt, per-kind required fields)
//  - ruleIds that the validator worker does not emit
//  - source ids missing from sources.json; malformed source dates
//  - i18n keys missing in en or es (other languages fall back to en)
//  - multipliers outside [0.25, 3]; factor > 1 without a verified source
//  - unverified catalogue entries with severity above info
//  - staleness: reviewedAt / checkedAt older than 548 days (warning after 400)
//  - size budget: each pack ≤ 25 KB, total ≤ 200 KB, signatures ≤ 6 KB, disciplines/expectations ≤ 8 KB (minified)
//  - disciplines: one per role code, known disciplines; expectations: known types, info-level unless verified
// Usage: node scripts/validate-knowledge.mjs   (exit 1 on errors)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DAY = 86_400_000
export const STALE_WARN_DAYS = 400
export const STALE_FAIL_DAYS = 548
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const SEVERITIES = new Set(['E', 'W', 'I'])
const GROUPS = ['R', 'S', 'M', 'I', 'H']
const KINDS = new Set(['index', 'signatures', 'catalogue', 'sources', 'type', 'national', 'tool', 'disciplines', 'project-expectations'])

export function readRuleIds(workerSource) {
  return new Set([...workerSource.matchAll(/'(RULE_[A-Z0-9_]+)'/g)].map((m) => m[1]))
}

function lookup(obj, key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj)
}

/** Collect every *.json under dir as { rel, text }. */
export function readPacks(dir) {
  const out = []
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.json')) out.push({ rel: path.relative(dir, p).replace(/\\/g, '/'), text: fs.readFileSync(p, 'utf8') })
    }
  }
  walk(dir)
  return out
}

/**
 * Pure validator. files: [{ rel, text }]; ruleIds: Set; locales: { en, es }; now: Date.
 * Returns { errors: string[], warnings: string[], stats }.
 */
export function validateKnowledge({ files, ruleIds, locales, now = new Date() }) {
  const errors = []
  const warnings = []
  const err = (f, m) => errors.push(`${f}: ${m}`)
  const packs = new Map()
  let total = 0

  for (const { rel, text } of files) {
    let data
    try { data = JSON.parse(text) } catch (e) { err(rel, `invalid JSON (${e.message})`); continue }
    const size = JSON.stringify(data).length
    total += size
    if (size > 25_000) err(rel, `pack ${size} B > 25 KB budget`)
    if (rel === 'signatures.json' && size > 6_000) err(rel, `signatures ${size} B > 6 KB budget`)
    if ((rel === 'disciplines.json' || rel === 'project-expectations.json') && size > 8_000) err(rel, `${size} B > 8 KB budget`)
    packs.set(rel, data)
  }
  if (total > 200_000) errors.push(`total ${total} B > 200 KB budget`)

  const sourcesPack = packs.get('sources.json')
  const sources = sourcesPack?.sources ?? {}
  if (!sourcesPack) errors.push('sources.json missing')

  const age = (d) => (now.getTime() - Date.parse(`${d}T00:00:00Z`)) / DAY
  const checkDate = (f, label, d, { stale, future } = {}) => {
    if (typeof d !== 'string' || !ISO_DATE.test(d) || Number.isNaN(Date.parse(d))) { err(f, `${label} "${d}" is not YYYY-MM-DD`); return }
    if (!future && age(d) < -1) err(f, `${label} ${d} is in the future`)
    if (stale) {
      if (age(d) > STALE_FAIL_DAYS) err(f, `${label} ${d} is older than 18 months — review the pack`)
      else if (age(d) > STALE_WARN_DAYS) warnings.push(`${f}: ${label} ${d} older than ${STALE_WARN_DAYS} days`)
    }
  }
  const isVerified = (ids) => (ids ?? []).some((id) => sources[id]?.verified === true)
  const checkSources = (f, where, ids) => {
    if (!Array.isArray(ids) || ids.length === 0) { err(f, `${where}: needs at least one source`); return }
    for (const id of ids) if (!sources[id]) err(f, `${where}: unknown source "${id}"`)
  }
  const checkVerifiedFlag = (f, where, entry) => {
    if (typeof entry.verified !== 'boolean') { err(f, `${where}: verified flag missing`); return }
    checkSources(f, where, entry.sources)
    if (entry.verified && !isVerified(entry.sources)) err(f, `${where}: verified=true but no verified source`)
  }
  const checkRule = (f, where, id) => { if (!ruleIds.has(id)) err(f, `${where}: ruleId ${id} not emitted by validator.worker.ts`) }
  const checkKey = (f, where, key) => {
    if (typeof key !== 'string' || !key) { err(f, `${where}: i18n key missing`); return }
    for (const [lng, dict] of Object.entries(locales)) if (typeof lookup(dict, key) !== 'string') err(f, `${where}: i18n key "${key}" missing in ${lng}`)
  }
  const checkMultipliers = (f, list) => {
    for (const [i, m] of (list ?? []).entries()) {
      const w = `multipliers[${i}]`
      checkRule(f, w, m.ruleId)
      if (typeof m.factor !== 'number' || m.factor < 0.25 || m.factor > 3) err(f, `${w}: factor ${m.factor} outside [0.25, 3]`)
      checkVerifiedFlag(f, w, m)
      if (m.factor > 1 && !(m.verified && isVerified(m.sources))) err(f, `${w}: factor > 1 needs a verified source`)
    }
  }

  // sources
  for (const [id, s] of Object.entries(sources)) {
    const w = `source ${id}`
    if (!/^https:\/\//.test(s.url ?? '')) err('sources.json', `${w}: url must be https`)
    if (!s.title || !s.publisher) err('sources.json', `${w}: title/publisher missing`)
    if (typeof s.verified !== 'boolean') err('sources.json', `${w}: verified flag missing`)
    if (!['published', 'checked'].includes(s.dateKind)) err('sources.json', `${w}: dateKind must be published|checked`)
    checkDate('sources.json', `${w} date`, s.date)
    checkDate('sources.json', `${w} checkedAt`, s.checkedAt, { stale: true })
  }

  const catalogue = packs.get('catalogue.json')
  const kIds = new Set((catalogue?.entries ?? []).map((e) => e.id))
  const stats = { types: 0, countries: 0, tools: 0, kMapped: 0, kAdvisory: 0, verified: 0, unverified: 0, totalBytes: total }
  const count = (e) => { if (e.verified) stats.verified++; else stats.unverified++ }

  for (const [rel, p] of packs) {
    if (!KINDS.has(p.kind)) { err(rel, `unknown kind "${p.kind}"`); continue }
    if (typeof p.id !== 'string' || !p.id) err(rel, 'id missing')
    if (!/^\d{4}\.\d{1,2}\.\d+$/.test(p.packVersion ?? '')) err(rel, `packVersion "${p.packVersion}" is not CalVer YYYY.M.N`)
    checkDate(rel, 'reviewedAt', p.reviewedAt, { stale: true })
    const expectDir = { type: 'types/', national: 'national/', tool: 'tools/' }[p.kind]
    if (expectDir && rel !== `${expectDir}${p.id}.json`) err(rel, `file name must be ${expectDir}${p.id}.json`)

    if (p.kind === 'signatures') {
      for (const t of p.types ?? []) {
        if (!['R', 'S', 'M', 'I', 'H'].includes(t.group)) err(rel, `${t.id}: bad group`)
        if (!packs.has(`types/${t.id}.json`)) err(rel, `${t.id}: no types/${t.id}.json pack`)
        checkKey(rel, t.id, t.nameKey)
        checkVerifiedFlag(rel, t.id, t)
        for (const s of [...(t.strong ?? []), ...(t.supporting ?? []), ...(t.negative ?? [])]) {
          for (const k of ['spaceNameRegex', 'profileNameRegex', 'materialNameRegex', 'nameRegex']) {
            if (s[k] !== undefined) { try { new RegExp(s[k], 'i') } catch { err(rel, `${t.id}: bad regex ${s[k]}`) } }
          }
          if (s.classGroupShareAbove && !p.classGroups?.[s.classGroupShareAbove[0]]) err(rel, `${t.id}: unknown class group ${s.classGroupShareAbove[0]}`)
        }
      }
    }
    if (p.kind === 'catalogue') {
      for (const e of p.entries ?? []) {
        const w = e.id
        if (!/^K\d{2}$/.test(e.id)) err(rel, `bad id ${e.id}`)
        checkKey(rel, w, e.titleKey)
        if (e.noteKey) checkKey(rel, w, e.noteKey)
        checkVerifiedFlag(rel, w, e)
        for (const r of e.ruleIds ?? []) checkRule(rel, w, r)
        if (e.advisory !== ((e.ruleIds ?? []).length === 0)) err(rel, `${w}: advisory must be true iff no ruleIds`)
        for (const g of GROUPS) {
          const v = e.severityByGroup?.[g]
          if (v !== null && !SEVERITIES.has(v)) err(rel, `${w}: severity ${g}="${v}"`)
          if (!e.verified && v !== null && v !== 'I') err(rel, `${w}: unverified entry may only be info-level (group ${g}="${v}")`)
        }
        if (e.advisory) stats.kAdvisory++; else stats.kMapped++
        count(e)
      }
    }
    if (p.kind === 'type') {
      stats.types++
      checkKey(rel, 'nameKey', p.nameKey)
      checkVerifiedFlag(rel, 'pack', p)
      checkMultipliers(rel, p.multipliers)
      for (const [i, r] of (p.requiredData ?? []).entries()) { checkVerifiedFlag(rel, `requiredData[${i}]`, r); count(r) }
      for (const [rule, key] of Object.entries(p.whyLines ?? {})) { checkRule(rel, `whyLines.${rule}`, rule); checkKey(rel, `whyLines.${rule}`, key) }
      for (const m of p.multipliers ?? []) count(m)
    }
    if (p.kind === 'national') {
      stats.countries++
      checkKey(rel, 'nameKey', p.nameKey)
      checkVerifiedFlag(rel, 'pack', p)
      checkMultipliers(rel, p.multipliers)
      for (const [i, c] of (p.classificationSystems ?? []).entries()) {
        checkVerifiedFlag(rel, `classificationSystems[${i}]`, c)
        if (c.codeRegex) { try { new RegExp(c.codeRegex) } catch { err(rel, `bad regex ${c.codeRegex}`) } }
        count(c)
      }
      for (const h of p.hooks ?? []) {
        checkVerifiedFlag(rel, `hook ${h.id}`, h)
        checkKey(rel, `hook ${h.id}`, h.adviceKey)
        for (const k of h.kIds ?? []) if (!kIds.has(k)) err(rel, `hook ${h.id}: unknown ${k}`)
        if (h.effectiveFrom) checkDate(rel, `hook ${h.id} effectiveFrom`, h.effectiveFrom, { future: true })
        count(h)
      }
      for (const m of p.multipliers ?? []) count(m)
    }
    if (p.kind === 'tool') {
      stats.tools++
      checkKey(rel, 'nameKey', p.nameKey)
      try { new RegExp(p.appRegex, 'i') } catch { err(rel, 'bad appRegex') }
      for (const q of p.quirks ?? []) {
        checkVerifiedFlag(rel, `quirk ${q.id}`, q)
        checkKey(rel, `quirk ${q.id}`, q.adviceKey)
        for (const k of q.kIds ?? []) if (!kIds.has(k)) err(rel, `quirk ${q.id}: unknown ${k}`)
        const { min, max } = q.range ?? {}
        if ((min !== undefined && typeof min !== 'number') || (max !== undefined && typeof max !== 'number') || (min !== undefined && max !== undefined && min > max)) err(rel, `quirk ${q.id}: bad range`)
        count(q)
      }
    }
    if (p.kind === 'disciplines') {
      const ids = new Set()
      for (const d of p.disciplines ?? []) {
        if (ids.has(d.id)) err(rel, `duplicate discipline ${d.id}`)
        ids.add(d.id)
        checkVerifiedFlag(rel, d.id, d)
        const share = d.entityMix?.minShare
        if (typeof share !== 'number' || share <= 0 || share > 1) err(rel, `${d.id}: entityMix.minShare must be in (0, 1]`)
        for (const c of [...(d.ownedClasses ?? []), ...(d.entityMix?.classes ?? [])]) if (!/^Ifc[A-Z]\w+$/.test(c)) err(rel, `${d.id}: bad class ${c}`)
        for (const ps of d.psets ?? []) if (!/^(Pset|Qto)_\w+$/.test(ps)) err(rel, `${d.id}: bad pset ${ps}`)
        count(d)
      }
      for (const [code, r] of Object.entries(p.roleCodes ?? {})) {
        if (!/^[A-Z]$/.test(code)) err(rel, `role code ${code} must be one letter`)
        if (!ids.has(r.discipline)) err(rel, `role code ${code}: unknown discipline ${r.discipline}`)
        checkVerifiedFlag(rel, `role code ${code}`, r)
        count(r)
      }
      for (const d of p.disciplines ?? []) for (const code of d.roleCodes ?? []) if (p.roleCodes?.[code]?.discipline !== d.id) err(rel, `${d.id}: role code ${code} maps elsewhere`)
    }
    if (p.kind === 'project-expectations') {
      const known = new Set((packs.get('disciplines.json')?.disciplines ?? []).map((d) => d.id))
      if (!packs.has('disciplines.json')) err(rel, 'disciplines.json missing')
      for (const [type, list] of Object.entries(p.projectTypes ?? {})) {
        if (!packs.has(`types/${type}.json`)) err(rel, `${type}: no types/${type}.json pack`)
        for (const [i, x] of (list ?? []).entries()) {
          const w = `${type}[${i}]`
          if (!known.has(x.discipline)) err(rel, `${w}: unknown discipline ${x.discipline}`)
          if (typeof x.required !== 'boolean') err(rel, `${w}: required flag missing`)
          if (!SEVERITIES.has(x.severity)) err(rel, `${w}: severity "${x.severity}"`)
          checkVerifiedFlag(rel, w, x)
          if (x.severity !== 'I' && !(x.verified && isVerified(x.sources))) err(rel, `${w}: unverified expectation may only be info-level`)
          count(x)
        }
      }
    }
    if (p.kind === 'index') {
      for (const e of p.packs ?? []) if (!packs.has(e.file)) err(rel, `manifest points at missing ${e.file}`)
      const listed = new Set((p.packs ?? []).map((e) => e.file))
      for (const f of packs.keys()) if (/^(types|national|tools)\//.test(f) && !listed.has(f)) err(rel, `${f} not listed in manifest`)
    }
  }
  return { errors, warnings, stats }
}

export function runFromRepo(root, now = new Date()) {
  const files = readPacks(path.join(root, 'src/knowledge'))
  const ruleIds = readRuleIds(fs.readFileSync(path.join(root, 'src/workers/validator.worker.ts'), 'utf8'))
  const loc = (l) => JSON.parse(fs.readFileSync(path.join(root, `src/locales/${l}/context-why.json`), 'utf8'))
  return validateKnowledge({ files, ruleIds, locales: { en: loc('en'), es: loc('es') }, now })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const { errors, warnings, stats } = runFromRepo(root)
  for (const w of warnings) console.warn(`warn  ${w}`)
  for (const e of errors) console.error(`error ${e}`)
  console.log(`knowledge: ${JSON.stringify(stats)}`)
  if (errors.length) { console.error(`${errors.length} error(s)`); process.exit(1) }
}
