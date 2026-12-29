// Which issues went together in the last BCF: a file that comes back with some of
// them and not the others may have lost them on the way, and nobody would notice.

export const SENT_KEY = 'ifc:workspace-bcf-sent'
export interface LastSent { at: string; guids: string[] }
export function lastSent(): LastSent | null {
  try { const v = JSON.parse(localStorage.getItem(SENT_KEY) ?? 'null') as LastSent | null; return v && typeof v.at === 'string' && Array.isArray(v.guids) ? { at: v.at, guids: v.guids.filter((g) => typeof g === 'string') } : null } catch { return null }
}
export function saySentTogether(guids: readonly string[], at = new Date().toISOString()): void { try { localStorage.setItem(SENT_KEY, JSON.stringify({ at, guids })) } catch { /* no room: it is only not told */ } }
/** Those that went with some of these and are not among them. Nothing when none of these went. */
export function notBack(came: readonly string[], sent = lastSent()): string[] {
  const here = new Set(came.map((g) => g.toLowerCase())); return sent && sent.guids.some((g) => here.has(g.toLowerCase())) ? sent.guids.filter((g) => !here.has(g.toLowerCase())) : []
}
