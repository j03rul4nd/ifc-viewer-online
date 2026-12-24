// How a request reaches us: from the person's own email, so they keep a copy
// and see the answer where they read everything else. Nothing leaves this page.

export const SUPPORT_EMAIL = 'hola@ifcvieweronline.eu'

/** Some email programs cut or refuse a longer address. */
const MAX_HREF = 1900

export const mailText = (body: string, details: Readonly<Record<string, string>>): string => {
  const rows = Object.entries(details).map(([k, v]) => `${k}: ${v}`)
  return [body.trim(), ...(rows.length ? ['--', ...rows] : [])].join('\n')
}

/** `cut`: it did not fit whole, and the person has to paste the text. */
export function mailHref(subject: string, text: string): { href: string; cut: boolean } {
  const to = (t: string): string => `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(t.replace(/\n/g, '\r\n'))}`
  if (to(text).length <= MAX_HREF) return { href: to(text), cut: false }
  const letters = [...text]
  let lo = 0, hi = letters.length
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (to(`${letters.slice(0, mid).join('')}…`).length <= MAX_HREF) lo = mid; else hi = mid - 1 }
  return { href: to(`${letters.slice(0, lo).join('')}…`), cut: true }
}
