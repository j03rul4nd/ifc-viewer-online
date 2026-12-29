// What somebody wrote, with its addresses to press. One of this same site
// opens here; another one, in its own tab and without saying where it was.

import { Fragment } from 'react'

const ADDRESS = /https?:\/\/[^\s<>"“”«»]+/g
/** The point or the bracket that closes the sentence is not of the address. */
const bare = (u: string): string => { let x = u.replace(/[.,;:!?…。，、]+$/, ''); while (x.endsWith(')') && x.split('(').length < x.split(')').length) x = x.slice(0, -1); return x }

export function piecesOf(text: string): Array<{ text: string; to?: string }> {
  const out: Array<{ text: string; to?: string }> = []; let at = 0
  for (const m of text.matchAll(ADDRESS)) {
    const to = bare(m[0]), i = m.index ?? 0
    try { new URL(to) } catch { continue }
    if (i > at) out.push({ text: text.slice(at, i) })
    out.push({ text: to, to }); at = i + to.length
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

export function Linked({ text }: { text: string }) {
  return <>{piecesOf(text).map((x, k) => (x.to
    ? <a key={k} href={x.to} {...(new URL(x.to).origin === location.origin ? {} : { target: '_blank', rel: 'noopener noreferrer nofollow' })} className="text-[var(--accent-text)] underline underline-offset-2 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{x.text}</a>
    : <Fragment key={k}>{x.text}</Fragment>))}</>
}
