// ─── The page a link opens: the list of one person ───────────────────────────
// For somebody without an account, on a phone, on site. An entry of its own
// (round/index.html) that brings neither the app nor React: a few kilobytes, no
// analytics and no request but its own files, because the list is in the address
// and must not leave it. Everything is written as text, never as HTML.

import { canPack, openSheet } from '../../lib/workspace/round-send/link-open'
import { mailto, MAX_MAILTO } from '../../lib/workspace/round-send/mail'
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { answered, answerText, CHOICES, type Answers } from './answer'
import { className } from './classes'
import { readerLang, sayIn, type Say } from './strings'

type Kid = Node | string | false | null | undefined
/** An element with its text: a string is always text. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Record<string, string | boolean | ((e: Event) => void)>>, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (typeof v === 'function') e.addEventListener(k, v); else if (v === true) e.setAttribute(k, ''); else if (typeof v === 'string') e.setAttribute(k, v)
  e.append(...kids.filter((k): k is Node | string => !!k))
  return e
}
const dayText = (d: string, lang: string): string => new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })
/** Elements in sight before asking for the rest. */
const FEW = 4

/** What a mail or a chat leaves stuck to the end of an address (a full stop, a space, its own tracking) is not part of the list. */
export function packedFrom(hash: string): string { return /^#(?:l=)?([\w-]+)(?:$|[.,;:!?)\]}>'"…»]|&|%[0-9A-F]{2}|\s*$)/i.exec(hash)?.[1] ?? '' }

function message(root: HTMLElement, title: string, body = ''): void {
  root.replaceChildren(el('main', { class: 'alone' }, el('h1', {}, title), !!body && el('p', {}, body)))
}

function elementsOf(i: LinkSheet['items'][number], say: Say, lang: string): Kid[] {
  const row = ([n, c, s, g]: [string, string, string, string]): HTMLElement => {
    const kind = c && className(c, lang), rest = [n && kind, s].filter(Boolean).join(' · ')
    // Without a name, its identifier is the only way to find it in their program.
    return el('li', {}, n || kind || say('Element'), !!rest && el('span', { class: 'dim' }, rest), !n && !!g && el('span', { class: 'dim id' }, g))
  }
  const list = el('ul', { class: 'els' }, ...i.els.slice(0, FEW).map(row)), hidden = i.els.slice(FEW)
  const left = i.more ? el('p', { class: 'dim' }, i.more === 1 ? say('1 more element did not fit in the link.') : say('{{n}} more elements did not fit in the link.', { n: i.more.toLocaleString(lang) })) : null
  if (!hidden.length) return [i.els.length > 0 && list, left]
  const more = el('button', { type: 'button', class: 'link', click: () => {
    const rows = hidden.map(row)
    list.append(...rows); if (left) left.hidden = false
    rows[0].tabIndex = -1; rows[0].focus(); more.remove()
  } }, say('See {{n}} more', { n: hidden.length }))
  if (left) left.hidden = true
  return [list, more, left]
}

/** `keep`: what was answered, so a phone that closes the tab does not lose it. */
export function showList(root: HTMLElement, s: LinkSheet, lang: string, today: string, keep: { read: () => Answers; write: (a: Answers) => void }): void {
  const say = sayIn(lang), answers = keep.read(), n = s.items.length
  const status = el('p', { role: 'status', class: 'status' }), count = el('p', { class: 'dim count' })
  const manual = el('textarea', { class: 'manual', readonly: true, rows: '6', 'aria-label': say('Your answer'), hidden: true })
  const text = (): string => answerText(s, answers, say)
  const copy = async (then: string): Promise<void> => {
    try { await navigator.clipboard.writeText(text()); manual.hidden = true; status.textContent = then } catch {
      // Without permission, or in a browser inside another app: the text is there to be taken by hand.
      manual.value = text(); manual.hidden = false; manual.focus(); manual.select()
      status.textContent = say('It could not be copied. Select the text and copy it.')
    }
  }
  const byMail = (): void => {
    const to = mailto(`${s.project} · ${s.version}`, text())
    if (to.length > MAX_MAILTO) void copy(say('It is too long for a mail link, so it is copied. Paste it in the mail.')); else location.href = to
  }
  const copyIt = el('button', { type: 'button', class: 'main', click: () => void copy(s.from ? say('Copied. Paste it in a message to {{from}}.', { from: s.from }) : say('Copied. Paste it in a message to whoever sent you this list.')) }, say('Copy the answer'))
  const mail = el('button', { type: 'button', click: byMail }, say('Open in your mail'))
  const changed = (): void => {
    const k = s.items.filter((i) => answered(answers[i.n])).length
    count.textContent = say('Answered: {{n}} of {{of}}', { n: k, of: n }); copyIt.disabled = mail.disabled = !k; status.textContent = ''
    // What is under the text to take by hand would no longer be the answer.
    manual.hidden = true
    keep.write(answers)
  }

  const forms: HTMLElement[] = []
  const items = s.items.map((i) => {
    const late = !!i.due && i.due < today, id = `i${i.n}`
    const note = el('textarea', { rows: '2', maxlength: '500', 'aria-label': `${say('Comment (optional)')}: #${i.n}`, placeholder: say('Comment (optional)'), input: () => { answers[i.n] = { ...answers[i.n], note: note.value }; changed() } })
    note.value = answers[i.n]?.note ?? ''
    const form = el('fieldset', { hidden: true }, el('legend', { class: 'sr' }, `${say('Your answer')}: #${i.n} ${i.title}`),
      el('div', { class: 'choices' }, ...CHOICES.map((c) => {
        const input = el('input', { type: 'radio', name: id, change: () => { answers[i.n] = { note: note.value, choice: c }; changed() } })
        input.checked = answers[i.n]?.choice === c
        return el('label', {}, input, el('span', {}, say(c)))
      })), note)
    forms.push(form)
    const facts = [i.priority === 'critical' ? say('Critical') : i.priority === 'high' ? say('High priority') : '', i.due ? (late ? say('It was due {{date}}', { date: dayText(i.due, lang) }) : say('Due {{date}}', { date: dayText(i.due, lang) })) : '']
    return el('li', { class: 'item' }, el('h2', {}, el('span', { class: 'dim' }, `#${i.n} `), i.title),
      facts.some(Boolean) && el('p', { class: late ? 'late' : 'dim' }, facts.filter(Boolean).join(' · ')), !!i.text && el('p', { class: 'text' }, i.text), ...elementsOf(i, say, lang), form)
  })

  const start = el('button', { type: 'button', class: 'main', click: () => open(true) }, say('Answer'))
  const actions = el('div', { class: 'actions', hidden: true }, copyIt, mail)
  const open = (move: boolean): void => {
    for (const f of forms) f.hidden = false
    start.hidden = true; actions.hidden = false; count.hidden = false
    changed()
    if (move) { const first = forms[0].querySelector('input')!; first.focus({ preventScroll: true }); forms[0].parentElement!.scrollIntoView({ block: 'start' }) }
  }
  count.hidden = true
  const people = s.from && s.who ? say('From {{from}} to {{who}}', { from: s.from, who: s.who }) : s.who ? say('For {{who}}', { who: s.who }) : s.from ? say('From {{from}}', { from: s.from }) : ''
  const all = n + (s.more ?? 0)
  root.replaceChildren(
    el('main', {},
      el('header', {}, el('h1', {}, s.project), el('p', {}, say('Version {{version}} · {{date}}', { version: s.version, date: dayText(s.date, lang) })), !!people && el('p', {}, people), el('p', { class: 'dim' }, `${say('This is the list from that day. It does not update by itself.')} ${say('Whoever sent you the link wrote it. IFC Viewer Online has not checked it.')}`)),
      el('p', { class: 'total' }, !all ? say('There is nothing open.') : all === 1 ? say('1 open issue') : say('{{n}} open issues', { n: all.toLocaleString(lang) })),
      el('ol', {}, ...items),
      !!s.more && el('p', { class: 'dim rest' }, s.more === 1 ? say('1 more issue did not fit in the link. Ask for the full list.') : say('{{n}} more issues did not fit in the link. Ask for the full list.', { n: s.more.toLocaleString(lang) }))),
    ...(n ? [el('div', { class: 'bar' }, el('div', {}, count, start, actions, status, manual))] : []),
  )
  if (Object.values(answers).some(answered)) open(false)
}

/** Kept in the tab, under a number made from the link: another list is another answer. */
function keeper(packed: string): Parameters<typeof showList>[4] {
  let h = 0x811c9dc5
  for (let i = 0; i < packed.length; i++) h = Math.imul(h ^ packed.charCodeAt(i), 0x01000193) >>> 0
  const key = `ifc:round-answer:${h.toString(36)}`
  return {
    read: () => {
      const out: Answers = {}
      try { for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem(key) ?? '{}') as Record<string, { choice?: unknown; note?: unknown }>)) if (Number(k) > 0) out[Number(k)] = { ...(CHOICES.find((c) => c === v.choice) ? { choice: CHOICES.find((c) => c === v.choice) } : {}), note: typeof v.note === 'string' ? v.note.slice(0, 500) : '' } } catch { /* asked again */ }
      return out
    },
    write: (a) => { try { sessionStorage.setItem(key, JSON.stringify(a)) } catch { /* only this page */ } },
  }
}

/** The person who opens it does not have the switch of the one who sent it: the build says it, or the link does. */
export const isPageOpen = (search: string, build = import.meta.env.VITE_FEATURE_ROUND as string | undefined): boolean => build === 'true' || build === '1' || new URLSearchParams(search).get('round') === '1'

export async function start(root: HTMLElement): Promise<void> {
  let stored: string | null = null
  try { stored = localStorage.getItem('ifc-locale') } catch { /* the browser's */ }
  const lang = readerLang(location.search, stored, navigator.languages ?? [navigator.language]), say = sayIn(lang), packed = packedFrom(location.hash)
  document.documentElement.lang = lang
  if (!isPageOpen(location.search)) { document.title = say('This page is not available'); message(root, document.title); return }
  if (packed && !canPack()) { document.title = say('This browser is too old to open the list'); message(root, document.title, say('The link is fine. Update the browser or open it in another one.')); return }
  const s = packed ? await openSheet(packed) : null
  if (!s) { document.title = say('This link is not complete'); message(root, document.title, say('Some mail programs cut long links. Ask for it again, or copy it whole from the message.')); return }
  document.title = `${s.project} · ${s.version}`
  const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  showList(root, s, lang, today, keeper(packed))
}
