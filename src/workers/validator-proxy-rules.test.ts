import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RULES_CHECKING_PROXIES } from './validator-proxy-rules'

/** Rule ids emitted by top-level worker functions that touch proxy elements. */
function deriveFromWorker(): Set<string> {
  const src = readFileSync(resolve(__dirname, 'validator.worker.ts'), 'utf8')
  const chunks = src.split(/\n(?=(?:export )?(?:async )?function )/)
  const out = new Set<string>()
  for (const c of chunks) {
    if (!/^(?:export )?(?:async )?function /.test(c)) continue
    if (!/\bCONTAINMENT_ELEMENT_TYPES\b|\bIFCBUILDINGELEMENTPROXY\b/.test(c)) continue
    for (const m of c.matchAll(/ruleId:\s*'(RULE_\w+)'/g)) out.add(m[1])
  }
  return out
}

describe('RULES_CHECKING_PROXIES', () => {
  it('matches the validator rules that iterate proxy elements', () => {
    expect([...RULES_CHECKING_PROXIES].sort()).toEqual([...deriveFromWorker()].sort())
  })
})
