// ─── Tender Compliance TC-3: checked submissions → register evidence ─────────
// Every finished check is offered to the stored register. Only the records the
// check really measured get evidence (measuredBy), so files checked against
// another package leave it untouched. Re-checking the same file replaces its
// entry; a newer revision of the model supersedes the old one in the status.

import { useEffect, useRef } from 'react'
import type { IdsResult } from '../../lib/ids/ids-types'
import type { SubmissionReport } from '../../lib/delivery/submission'
import { evaluateGate } from '../../lib/quality-gate/gate'
import { loadPolicy, loadWaivers } from '../../lib/quality-gate/policy-store'
import { loadClashEvidence } from '../../lib/quality-gate/clash-scan'
import { modelKey } from '../../lib/quality-gate/history'
import { applyEvidence, measuredBy } from '../../lib/tender'
import { loadCompiled, loadRegister, REGISTER_EVENT, saveRegister } from '../../lib/tender/register-store'

export interface CheckedRow { report?: SubmissionReport; ids?: IdsResult | null; fromReport?: boolean }

export function useRegisterEvidence(rows: readonly CheckedRow[], pkgId: string): void {
  const seen = useRef(new Set<string>())
  useEffect(() => {
    if (!pkgId) return
    const fresh = rows.filter((r) => r.report && !r.fromReport && !seen.current.has(`${pkgId}:${r.report.file.sha256}`))
    if (!fresh.length) return
    for (const r of fresh) seen.current.add(`${pkgId}:${r.report!.file.sha256}`)
    void (async () => {
      let reg = loadRegister()
      const compiled = loadCompiled()
      if (!reg || !compiled.size) return
      let changed = false
      for (const row of fresh) {
        const report = row.report!
        const clash = loadClashEvidence(pkgId, report.file.sha256)
        const gate = await evaluateGate(loadPolicy(pkgId, undefined, report.score?.min), { report, clashes: clash ? { open: clash.open } : null }, loadWaivers(pkgId, report.file.sha256))
        const file = { at: report.checkedAt, fileName: report.file.name, fileSha256: report.file.sha256, modelKey: modelKey(report), report, ids: row.ids ?? null, gate }
        const hit = measuredBy(file, compiled)
        if (!hit.size) continue
        reg = applyEvidence(reg, file, hit)
        changed = true
      }
      if (changed) { saveRegister(reg); window.dispatchEvent(new Event(REGISTER_EVENT)) }
    })()
  }, [rows, pkgId])
}
