// ─── Tender Compliance: unmet requirements → BCF issues ──────────────────────
// One topic per not-met requirement, so the supplier sees in their own tool
// which clause failed, on which file, and (for IDS requirements) which
// elements: the viewpoint selects their IFC GlobalIds.

import type { BcfTopic } from '../../types'
import { currentEvidence, deriveStatus, isMachineVerified } from './status'
import type { RequirementRegister } from './types'

export interface RegisterBcfStrings { author: string; clause: string; page: string; failedOn: string }

const uuid = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16) }))

export function registerBcfTopics(reg: RequirementRegister, s: RegisterBcfStrings, now: Date = new Date()): BcfTopic[] {
  const docs = new Map(reg.sources.map((d) => [d.id, d.name]))
  const topics: BcfTopic[] = []
  for (const r of reg.records) {
    if (r.origin === 'proposed' || deriveStatus(r) !== 'not_met') continue
    const failed = currentEvidence(r.evidence, isMachineVerified(r)).filter((e) => e.passed === false)
    const guids = [...new Set(failed.flatMap((e) => e.failing ?? []))].slice(0, 500)
    const where = [
      r.ref ? `${s.clause} ${r.ref}` : '',
      r.source ? [docs.get(r.source.doc) ?? r.source.doc, r.source.page ? `${s.page} ${r.source.page}` : ''].filter(Boolean).join(', ') : '',
    ].filter(Boolean).join(' · ')
    const lines = [
      r.text,
      where,
      r.source?.quote ? `“${r.source.quote}”` : '',
      ...failed.map((e) => `${s.failedOn}: ${e.kind === 'signoff' ? e.by : e.fileName}${e.detail ? ` (${e.detail})` : ''}`),
    ].filter(Boolean)
    topics.push({
      guid: uuid(),
      title: `[${r.id}] ${r.text}`.slice(0, 250),
      description: lines.join('\n'),
      status: 'Open', topicType: 'Error', priority: 'High',
      creationDate: now.toISOString(), creationAuthor: s.author,
      ...(r.owner ? { assignedTo: r.owner } : {}),
      ...(r.due && /^\d{4}-\d{2}-\d{2}/.test(r.due) ? { dueDate: r.due.slice(0, 10) } : {}),
      labels: ['Requirement', r.id, ...(r.ref ? [r.ref] : [])],
      viewpoints: guids.length ? [{ guid: uuid(), componentGuids: guids }] : [],
      comments: [],
      source: 'generated',
    })
  }
  return topics
}
