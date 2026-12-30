// Writes a new issue, with the next number.

import { newIssue, type Draft } from '../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../lib/workspace/issues/store'

export async function createIssue(d: Draft, by: string): Promise<number | null> {
  let n: number | null = null
  const ok = await changeIssues((l, next) => {
    const i = newIssue(d, next(), by)
    if (i) n = i.n
    return { issues: i ? [...l, i] : l }
  })
  return ok ? n : null
}
