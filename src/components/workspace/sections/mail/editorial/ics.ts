// iCalendar (RFC 5545) file for a meeting or inspection, sent as an attachment
// with the mail so "add to calendar" works in Outlook, Apple Mail and Gmail
// without a link to a third-party calendar service.

export interface IcsEvent {
  /** Stable id, so a resend updates the same calendar entry. */
  uid: string
  /** UTC start and end as ISO strings: 2026-11-20T08:00:00Z. */
  start: string
  end: string
  summary: string
  location?: string
  description?: string
  organizer?: { name: string; email: string }
  /** When the file was made; defaults to the start so output is stable. */
  stamp?: string
}

const stamp = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) throw new Error(`ics: bad date ${iso}`)
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}
/** Escape TEXT values: backslash, semicolon, comma and newlines. */
export const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Fold lines longer than 75 octets, as the spec asks. */
function fold(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = '' }
    cur += ch
  }
  out.push(cur)
  return out.join('\r\n ')
}

export function buildIcs(e: IcsEvent): string {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IFC Viewer Online//Project mail//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${icsText(e.uid)}`,
    `DTSTAMP:${stamp(e.stamp ?? e.start)}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(e.end)}`,
    `SUMMARY:${icsText(e.summary)}`,
    ...(e.location ? [`LOCATION:${icsText(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${icsText(e.description)}`] : []),
    ...(e.organizer ? [`ORGANIZER;CN=${icsText(e.organizer.name).replace(/[":]/g, '')}:mailto:${e.organizer.email}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}
