// ─── The page a link opens ───────────────────────────────────────────────────
// For somebody without an account, on a phone, on site. An entry of its own
// (round/index.html) that brings neither the app nor React: a few kilobytes, no
// analytics and no request but its own files, because the list is in the address
// and must not leave it. Everything is written as text, never as HTML.

import { canPack, openSheet } from '../../lib/workspace/round-send/link-open'
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { CHOICES, type Answers } from './answer'
import { el } from './dom'
import { showList, type Around, type Guide } from './list'
import { versionOf } from './named'
import { readerLang, sayWith, wordsIn } from './words'

/** What a mail or a chat leaves stuck to the end of an address (a full stop, a space, its own tracking) is not part of the list. */
export function packedFrom(hash: string): string { return /^#(?:[lk]=)?([\w-]+)(?:$|[.,;:!?)\]}>'"…»]|&|%[0-9A-F]{2}|\s*$)/i.exec(hash)?.[1] ?? '' }

/** #k: what a project asks for, to check a file before sending it (./check). Without anything after it, the rules come in a file. */
export const isCheck = (hash: string): boolean => /^#k(?!\w)/.test(hash)

function message(root: HTMLElement, title: string, body = ''): void {
  root.replaceChildren(el('main', { class: 'alone' }, el('h1', {}, title), !!body && el('p', {}, body)))
}

/** An answer that was never copied is forgotten after this. */
const KEEP_MS = 90 * 86_400_000, KEY = 'ifc:round-answer:'
/** Kept in this browser, under a number made from the link: another list is another answer. Some are answered over days, and a phone closes what is not in sight. */
export function keeper(packed: string, now = Date.now()): Around['keep'] {
  let h = 0x811c9dc5
  for (let i = 0; i < packed.length; i++) h = Math.imul(h ^ packed.charCodeAt(i), 0x01000193) >>> 0
  const key = `${KEY}${h.toString(36)}`
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && k !== key && !(Math.max(0, ...Object.values(JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, { at?: number }>).map((x) => x.at ?? 0)) > now - KEEP_MS)) localStorage.removeItem(k) } catch { /* another day */ }
  const read = (): Answers => {
    const out: Answers = {}
    try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, { choice?: unknown; note?: unknown; at?: unknown }>)) if (Number(k) > 0) { const choice = CHOICES.find((c) => c === v.choice); out[Number(k)] = { ...(choice ? { choice } : {}), note: typeof v.note === 'string' ? v.note.slice(0, 500) : '', ...(typeof v.at === 'number' ? { at: v.at } : {}) } } } catch { /* asked again */ }
    return out
  }
  return {
    read,
    // Over what is kept now, that another tab may have changed: a whole copy of this one would take away its answers. The newest of each issue stays, also when it was emptied.
    write: (n, a) => { const all = read(); if ((all[n]?.at ?? 0) > (a.at ?? 0)) return; try { localStorage.setItem(key, JSON.stringify({ ...all, [n]: a })) } catch { /* only this page */ } },
    watch: (told) => { addEventListener('storage', (e) => { if ((e as StorageEvent).key === key) told() }); document.addEventListener('visibilitychange', () => { if (!document.hidden) told() }) },
  }
}

/** The person who opens it does not have the switch of the one who sent it: the build says it, or the link does. */
export const isPageOpen = (search: string, build = import.meta.env.VITE_FEATURE_ROUND as string | undefined): boolean => build === 'true' || build === '1' || new URLSearchParams(search).get('round') === '1'

const guide = async (): Promise<Guide> => (await import('../../i18n/rule-remediation')).getRuleRemediation

/** The names of the rules are only looked for when they came in another language: they are heavier than the page. */
async function titles(s: LinkSheet, lang: string): Promise<Around['title']> {
  if (!s.lang || s.lang === lang || !s.items.some((i) => i.std)) return undefined
  try {
    const [{ RULE }, { sendT }] = await Promise.all([import('../../lib/workspace/round-send/rule-words'), import('../../lib/workspace/round-send/strings')])
    return (rule) => (RULE[rule] ? sendT(lang, RULE[rule]) : null)
  } catch { return undefined }
}

let turn: AbortController | undefined
export async function start(root: HTMLElement): Promise<void> {
  // Another link in the same tab: what the one before was doing stops, and does not write over it.
  turn?.abort()
  const mine = (turn = new AbortController()).signal
  let stored: string | null = null
  try { stored = localStorage.getItem('ifc-locale') } catch { /* the browser's */ }
  const lang = readerLang(location.search, stored, navigator.languages ?? [navigator.language]), open = isPageOpen(location.search), check = isCheck(location.hash), packed = check && !location.hash.startsWith('#k=') ? '' : packedFrom(location.hash)
  document.documentElement.lang = lang
  if (check && open) {
    const { showCheck } = await import('./check')
    if (!mine.aborted) await showCheck(root, packed, { lang, gone: mine, guide, message: (title, body) => { document.title = title; message(root, title, body) } })
    return
  }
  const words = await wordsIn(lang), say = sayWith(words)
  if (mine.aborted) return
  if (!open) { document.title = say('This page is not available'); message(root, document.title); return }
  if (packed && !canPack()) { document.title = say('This browser is too old to open the list'); message(root, document.title, say('The link is fine. Update the browser or open it in another one.')); return }
  const s = packed ? await openSheet(packed) : null
  if (mine.aborted) return
  if (!s) { document.title = say('This link is not complete'); message(root, document.title, say('Some mail programs cut long links. Ask for it again, or copy it whole from the message.')); return }
  document.title = `${s.project} · ${versionOf(s, say)}`
  const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const title = await titles(s, lang)
  if (!mine.aborted) showList(root, s, lang, today, { words, keep: keeper(packed), guide, title })
}
