// ─── A message in the person's own mail program ──────────────────────────────
// Pure. Nothing is sent from here: the address opens a draft.

/** Longer than this and Windows does not open it. */
export const MAX_MAILTO = 1900
export const mailto = (subject: string, body: string): string => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`
