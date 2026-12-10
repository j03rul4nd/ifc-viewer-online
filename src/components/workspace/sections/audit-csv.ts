// T8: the audit log as CSV, for the person who has to hand it to someone else.
import type { ApiAuditEvent } from '../../../lib/cloud/paid-client'

const cell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)
  // Quote everything; neutralise spreadsheet formulas (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return `"${safe.replace(/"/g, '""')}"`
}

export function auditCsv(events: ApiAuditEvent[]): string {
  const head = ['at', 'type', 'actor_id', 'from', 'to', 'details'].map(cell).join(',')
  return [head, ...events.map((e) => [e.at, e.type, e.actor_id, e.from, e.to, e.details].map(cell).join(','))].join('\r\n') + '\r\n'
}
