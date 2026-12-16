// ─── Tender Compliance TC-4: an IDS or EIR becomes register records ──────────
// Each representable IDS specification (via the EIR importer) becomes one
// record verified by that rule. They arrive as 'proposed': the coordinator
// accepts each one before it counts or goes into a package.

import { idsToEir } from '../eir'
import type { EirProfile } from '../eir'
import { parseIds } from '../ids/ids-parser'
import { nextRecordId } from './register'
import type { RequirementRecord, RequirementRegister } from './types'

const strip = (s: string) => s.replace(/^\[R-\d{3,4}\]\s*/, '')

export function recordsFromProfile(reg: RequirementRegister, profile: EirProfile, sourceDoc?: string): { register: RequirementRegister; added: number } {
  let next = reg
  for (const rule of profile.rules) {
    const id = nextRecordId(next)
    const text = strip(rule.message?.trim() || `${rule.entity}: ${'property' in rule && rule.property ? rule.property : 'pset' in rule && rule.pset ? rule.pset : rule.type}`)
    const rec: RequirementRecord = {
      id, text: text.slice(0, 2000), category: 'model_data', method: { kind: 'ids', rule: { ...rule, id } },
      status: 'open', evidence: [], origin: 'proposed', ...(sourceDoc ? { source: { doc: sourceDoc } } : {}),
    }
    next = { ...next, records: [...next.records, rec] }
  }
  return { register: next, added: next.records.length - reg.records.length }
}

/** Parses IDS XML; returns null when it is not an IDS. Warnings list what could not be represented. */
export function recordsFromIds(reg: RequirementRegister, xml: string, sourceDoc?: string): { register: RequirementRegister; added: number; warnings: string[] } | null {
  let doc
  try { doc = parseIds(xml) } catch { return null }
  const { profile, warnings } = idsToEir(doc)
  return { ...recordsFromProfile(reg, profile, sourceDoc), warnings }
}

/** Accepts a proposed record: it now counts and can go into a package. */
export function acceptRecord(reg: RequirementRegister, id: string): RequirementRegister {
  return { ...reg, records: reg.records.map((r) => (r.id === id && r.origin === 'proposed' ? { ...r, origin: 'imported' } : r)) }
}
