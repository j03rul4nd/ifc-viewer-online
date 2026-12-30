// ─── The list of one person ──────────────────────────────────────────────────
// It answers "what do I have to fix, and where is it?", and what is done with it
// is to answer. All of it on one page, in one order: with five issues nobody
// has to go in and out of them, and what is looked for in the page is found.

import { fixGuidePath } from '../../lib/fix-guide-url'
import { mailto, MAX_MAILTO } from '../../lib/workspace/round-send/mail'
import type { LinkSheet, Program } from '../../lib/workspace/round-send/types'
import { answered, answerText, CHOICES, SAID, type Answers } from './answer'
import { el, type Kid } from './dom'
import { TRADE, versionOf } from './named'
import { covered, forRevit, numbersOf, placesOf, type Kind } from './place'
import { className, sayWith, type Say, type Words } from './words'

type Item = LinkSheet['items'][number]
/** Lines in sight before asking for the rest, and numbers written of each. */
const FEW = 4, NUMBERS = 6
/** One more in sight takes no more room than a button that says "1 more". */
const cutAt = (n: number, max: number): number => (n > max + 1 ? max : n)
const PROGRAM: Record<Program, string> = { revit: 'Revit', archicad: 'Archicad', tekla: 'Tekla', allplan: 'Allplan', civil3d: 'Civil 3D' }
export const dayText = (d: string, lang: string): string => new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })

/** What the guides say of a rule: as heavy as ten of these pages, so it comes after, or when it is asked for. */
export type Guide = (rule: string, lang: string) => { summary: string; tools: Partial<Record<Program, string>> } | undefined
export interface Around {
  words: Words
  /** What was answered, so a phone that closes the page does not lose it. */
  keep: { read: () => Answers; /** Only the issue that changed: the others may have been answered in another tab. */ write: (n: number, a: Answers[number]) => void; /** Something changed in another tab. */ watch?: (told: () => void) => void }
  guide?: () => Promise<Guide>
  /** The name of a rule in the language of the reader. */
  title?: (rule: string) => string | null
}

type Copy = (what: string, called: string, tell: (t: string) => void, then: string) => Promise<void>
/**
 * What one issue says of itself: what is asked for and where it is, and what
 * helps to fix it. Also for who checks a file before sending it (./check).
 */
export function piecesOf({ s, lang, words, guide, copy }: { s: Pick<LinkSheet, 'models'>; lang: string; words: Words; guide?: Around['guide']; copy: Copy }): { modelName: (k: number, file?: boolean) => string; about: (i: Item) => Kid[]; tools: (i: Item) => Kid[] } {
  const say = sayWith(words)
  const modelName = (k: number, file = true): string => { const m = s.models?.[k]; return m ? [TRADE[m.t] && say(TRADE[m.t]), m.p, m.v, file && m.file].filter(Boolean).join(' · ') : '' }
  function kindLine(k: Kind): HTMLElement {
    const cls = k.cls && className(k.cls, words), nums = k.nums.slice(0, cutAt(k.nums.length, NUMBERS)).join(', '), more = k.nums.length - cutAt(k.nums.length, NUMBERS)
    return el('li', {}, el('span', { class: 'name' }, k.name || cls || say('Element'), k.times > 1 && el('b', {}, ` ×\u00a0${k.times.toLocaleString(lang)}`)),
      el('span', { class: 'dim' }, [k.name && cls, ...k.facts.map((f) => factText(f, say))].filter(Boolean).join(' · ')),
      !!nums && el('span', { class: 'dim id' }, more > 0 ? `${nums} +${more.toLocaleString(lang)}` : nums),
      // Without a name nor a number, its identifier is the only way to find it.
      !nums && !k.name && k.ids.length > 0 && el('span', { class: 'dim id' }, k.ids.slice(0, 3).join(', ')))
  }
  /** What crosses what, one line for each: four names in a list do not say it. */
  function crossed(i: Item, cross: ReadonlyArray<readonly [number, number]>): Kid[] {
    const one = (k: number): HTMLElement[] => { const [name, cls, storey, g] = i.els[k], num = i.nums?.[k], c = cls && className(cls, words); return [el('span', { class: 'name' }, name || c || say('Element')), el('span', { class: 'dim' }, [name && c, storey, num ? String(num) : !name && g].filter(Boolean).join(' · '))] }
    const lines = cross.map(([a, b]) => el('li', { class: 'cross' }, ...one(a), el('span', { class: 'dim', 'aria-hidden': 'true' }, '×'), ...one(b))), list = el('ul', {}, ...lines.slice(0, cutAt(lines.length, FEW))), few = cutAt(lines.length, FEW)
    const more = el('button', { type: 'button', class: 'link', click: () => { list.append(...lines.slice(few)); lines[few].tabIndex = -1; lines[few].focus(); more.remove() } }, say('See {{n}} more', { n: lines.length - few }))
    return [el('div', { class: 'where' }, list), lines.length > few && more]
  }
  function where(i: Item): Kid[] {
    if (i.cross) return crossed(i, i.cross)
    const places = placesOf(i), flat = places.flatMap((p) => p.kinds.map((k) => ({ p, k }))), box = el('div', { class: 'where' })
    const lines = flat.map(({ p, k }, x) => { const head = !x || flat[x - 1].p !== p; return { head: head && (p.storey || flat.some((f) => f.p.storey)) ? el('h3', {}, p.storey || say('Without a storey in the file')) : null, line: kindLine(k) } })
    const put = (from: number, to: number): void => { for (const l of lines.slice(from, to)) { if (l.head) box.append(l.head); const last = box.lastElementChild; if (last?.tagName === 'UL') last.append(l.line); else box.append(el('ul', {}, l.line)) } }
    const few = cutAt(lines.length, FEW)
    put(0, few)
    const left = i.more ? el('p', { class: 'dim' }, i.more === 1 ? say('1 more element did not fit in the link.') : say('{{n}} more elements did not fit in the link.', { n: i.more.toLocaleString(lang) })) : null
    if (lines.length === few) return [lines.length > 0 && box, left]
    const more = el('button', { type: 'button', class: 'link', click: () => { put(few, lines.length); const first = lines[few].line; first.tabIndex = -1; first.focus(); more.remove() } }, say('See {{n}} more', { n: lines.length - few }))
    return [box, more, left]
  }
  /** A building can lack two names, and each is another issue: without saying which, it reads as if it was asked for twice. */
  function field(i: Item): string {
    if (i.rule === 'RULE_EMPTY_LONGNAME') return say('What is missing is the full name (LongName). The short one (Name) is another piece of data and goes apart.')
    return i.rule === 'RULE_EMPTY_NAME' && i.els.some((e) => /^IFC(SITE|BUILDING|BUILDINGSTOREY|SPACE)$/i.test(e[1])) ? say('What is missing is the name (Name). Storeys, spaces and buildings also have a full name (LongName): it is another piece of data and goes apart.') : ''
  }
  /** What the list below does not name: who fixes only what is named would not be done. */
  function notAll(i: Item): Kid[] {
    const num = (n: number): string => n.toLocaleString(lang), sure = !!i.also || !!i.sum?.some(([, n]) => n > 1), few = sure || !!i.sum?.some(([, n]) => !n)
    return [
      !!i.sum && el('ul', { class: 'sum' }, ...i.sum.map(([field, n]) => el('li', {}, !n ? say('“{{field}}” is empty. In how many elements is not known.', { field }) : n === 1 ? say('“{{field}}” is empty in 1 element.', { field }) : say('“{{field}}” is empty in {{n}} elements.', { field, n: num(n) })))),
      !!i.also && el('p', {}, say('Other empty pieces of data that are not written here: {{n}}.', { n: num(i.also) })), !!i.whole && el('p', {}, say('It affects {{n}} elements, that are not listed one by one.', { n: num(i.whole) })),
      few && !i.every && i.els.length > 0 && el('p', {}, el('b', {}, sure ? say('The elements below are only examples. There are more.') : say('The elements below are only examples. There may be more.'))),
      !!i.part && el('p', {}, i.part[1] ? say('The check found {{of}} of these and only {{n}} were kept: this list may not have them all.', { n: num(i.part[0]), of: num(i.part[1]) }) : say('The check stops at {{n}} of these: there may be more.', { n: num(i.part[0]) })),
    ]
  }
  function revit(i: Item): Kid[] {
    const lists = numbersOf(i), part = lists.length === 1 ? covered(i) : null, some = part && { n: part.n.toLocaleString(lang), of: part.of.toLocaleString(lang) }
    return lists.map(({ model, nums }) => {
      const m = s.models?.[model], done = el('p', { role: 'status', class: 'dim done' }), label = lists.length > 1 ? say('Copy the numbers for Revit: {{model}}', { model: modelName(model, false) }) : !part || !some ? say('Copy the numbers for Revit') : !part.of ? say('Copy the numbers for Revit: only of the examples') : part.least ? say('Copy the numbers for Revit: {{n}} of at least {{of}} elements', some) : say('Copy the numbers for Revit: {{n}} of {{of}} elements', some)
      const then = say('Copied: {{n}}. In Revit, paste them in “Select by ID”, in the model that {{file}} comes from.', { n: nums.length.toLocaleString(lang), file: m?.file ?? '' })
      return el('div', { class: 'revit' }, el('button', { type: 'button', class: 'link', click: () => void copy(forRevit(nums), label, (t) => { done.textContent = t }, then) }, label), done)
    })
  }
  function how(i: Item): Kid {
    if (i.twice) return el('details', {}, el('summary', {}, say('How to fix it')), el('p', {}, say('Select the two and compare their data. Delete the one that is left over and keep the one with the right data.')))
    if (!i.rule || !guide) return null
    const rule = i.rule, app = i.in?.length === 1 ? s.models?.[i.in[0]]?.app : undefined, body = el('div', { role: 'status' })
    let asked = false
    const load = async (): Promise<void> => {
      body.replaceChildren(el('p', { class: 'dim' }, say('Loading…')))
      try {
        const g = (await guide())(rule, lang), steps = app && g?.tools[app]
        const kids: Array<HTMLElement | false | '' | undefined> = [!!g && el('p', {}, g.summary), !!steps && el('p', {}, el('b', {}, `${PROGRAM[app]}: `), steps), !!g && el('a', { href: `${import.meta.env.BASE_URL ?? '/'}${fixGuidePath(rule, lang)}`, target: '_blank', rel: 'noopener noreferrer' }, say('See the whole guide')), !g && el('p', { class: 'dim' }, say('There is no guide for this one.'))]
        body.replaceChildren(...kids.filter((x): x is HTMLElement => !!x))
      } catch { asked = false; body.replaceChildren(el('p', { class: 'dim' }, say('It could not be loaded. Open it again when there is a connection.'))) }
    }
    return el('details', { toggle: (e) => { if ((e.target as HTMLDetailsElement).open && !asked) { asked = true; void load() } } }, el('summary', {}, say('How to fix it')), body)
  }

  return {
    modelName, tools: (i) => [...revit(i), how(i)],
    about: (i) => [
      !!field(i) && el('p', { class: 'text' }, field(i)),
      !!i.twice && el('p', { class: 'text' }, say('The same class and the same size in the same place: one is on top of the other.')),
      !!(i.need || i.want) && el('p', { class: 'need' }, el('b', {}, `${say('What is asked for')}: `), [i.need?.join(', '), i.want].filter(Boolean).join('. ')),
      ...notAll(i), ...where(i)],
  }
}

export function showList(root: HTMLElement, sheet: LinkSheet, lang: string, today: string, { words, keep, guide, title }: Around): void {
  const say = sayWith(words), answers = keep.read(), s: LinkSheet = { ...sheet, items: sheet.items.map((i) => ({ ...i, title: (i.std && i.rule && title?.(i.rule)) || i.title })) }, n = s.items.length, all = n + (s.more ?? 0)

  /** With one there is nothing to tell it from. */
  const tag = (i: Item): string => (all > 1 ? `#${i.n} ` : '')
  // ── The answer ──
  const status = el('p', { role: 'status', class: 'status' }), count = el('p', { class: 'dim count' }), bar = el('div', { class: 'bar', hidden: true })
  const manual = el('textarea', { class: 'manual', readonly: true, rows: '6', hidden: true })
  const copy: Copy = async (what, called, tell, then) => {
    try { await navigator.clipboard.writeText(what); manual.hidden = true; tell(then) } catch {
      // Without permission, or in a browser inside another app: the text is there to be taken by hand.
      bar.hidden = false; manual.setAttribute('aria-label', called); manual.value = what; manual.hidden = false; manual.focus(); manual.select()
      status.textContent = say('It could not be copied. Select the text and copy it.')
    }
  }
  const tell = (t: string): void => { status.textContent = t }
  const give = (then: string): Promise<void> => { sync(); return copy(answerText(s, answers, say), say('Your answer'), tell, then) }
  const byMail = (): void => {
    sync()
    const to = mailto(`${s.project} · ${versionOf(s, say)}`, answerText(s, answers, say))
    if (to.length > MAX_MAILTO) void give(say('It is too long for a mail link, so it is copied. Paste it in the mail.')); else location.href = to
  }
  bar.append(el('div', {}, count, el('div', { class: 'actions' },
    el('button', { type: 'button', class: 'main', click: () => void give(s.from ? say('Copied. Paste it in a message to {{from}}.', { from: s.from }) : say('Copied. Paste it in a message to whoever sent you this list.')) }, say('Copy the answer')),
    el('button', { type: 'button', click: byMail }, say('Open in your mail'))), status, manual))
  /** Puts the newest answer of each issue in its form. */
  const forms = new Map<number, () => void>()
  /** The issue whose comment is being written: nothing is put over it until it is left. */
  let typing = 0
  const sync = (): void => { const now = keep.read(); let some = false; for (const i of s.items) { const a = now[i.n]; if (typing !== i.n && a && (a.at ?? 0) > (answers[i.n]?.at ?? 0)) { answers[i.n] = a; forms.get(i.n)?.(); some = true } } if (some) show() }
  const marks = new Map<number, HTMLElement>()
  const show = (): void => {
    const k = s.items.filter((i) => answered(answers[i.n])).length
    count.textContent = say('Answered: {{n}} of {{of}}', { n: k, of: n }); bar.hidden = !k; status.textContent = ''
    // What is under the text to take by hand would no longer be the answer.
    manual.hidden = true
    for (const i of s.items) { const c = answers[i.n]?.choice, m = marks.get(i.n); if (m) m.textContent = c ? say(c) : answered(answers[i.n]) ? '·' : '' }
  }

  function form(i: Item): HTMLElement {
    const inputs = CHOICES.map((c) => el('input', { type: 'radio', name: `i${i.n}`, value: c, change: () => { set(c) } }))
    // Three questions for each issue would be a form: the comment comes with the answer.
    const note = el('textarea', { rows: '2', maxlength: '500', 'aria-label': `${say('Comment (optional)')}: ${tag(i) || i.title}`, placeholder: say('Comment (optional)'), input: () => set(CHOICES[inputs.findIndex((x) => x.checked)]), focus: () => { typing = i.n }, blur: () => { typing = 0; sync() } })
    const set = (choice: (typeof CHOICES)[number] | undefined): void => { const a = { note: note.value, at: Math.max(Date.now(), (answers[i.n]?.at ?? 0) + 1), ...(choice ? { choice } : {}) }; answers[i.n] = a; note.hidden = false; keep.write(i.n, a); show() }
    const fill = (): void => { note.value = answers[i.n]?.note ?? ''; note.hidden = !answered(answers[i.n]); inputs.forEach((x, k) => { x.checked = answers[i.n]?.choice === CHOICES[k] }) }
    fill(); forms.set(i.n, fill)
    return el('fieldset', {}, el('legend', { class: 'sr' }, `${say('Your answer')}: ${tag(i)}${i.title}`), el('div', { class: 'choices' }, ...CHOICES.map((c, k) => el('label', {}, inputs[k], el('span', {}, say(c))))), note)
  }

  const pieces = piecesOf({ s, lang, words, guide, copy }), { modelName } = pieces
  const items = s.items.map((i) => {
    const now = i.in ? s.models?.[i.in[0]]?.v ?? s.version : s.version, late = !!i.due && i.due < today, facts = [i.news === 'new' ? say('New in your list') : i.news === 'back' ? say('Failing again') : '', !i.left ? '' : i.left[0] === 1 ? say('1 of {{of}} left in {{v}}', { of: i.left[1].toLocaleString(lang), v: i.left[2] ?? now }) : say('{{n}} of {{of}} left in {{v}}', { n: i.left[0].toLocaleString(lang), of: i.left[1].toLocaleString(lang), v: i.left[2] ?? now }), i.doubt ? say('in {{label}}, {{n}} of {{of}} still fail; {{x}} could not be checked', { label: i.doubt[3], n: i.doubt[0].toLocaleString(lang), of: i.doubt[1].toLocaleString(lang), x: i.doubt[2].toLocaleString(lang) }).replace(/^./u, (c) => c.toLocaleUpperCase(lang)) : '', i.priority === 'critical' ? say('Critical') : i.priority === 'high' ? say('High priority') : '', i.due ? (late ? say('It was due {{date}}', { date: dayText(i.due, lang) }) : say('Due {{date}}', { date: dayText(i.due, lang) })) : ''].filter(Boolean).join(' · ')
    const model = (s.models?.length ?? 0) > 1 && i.in ? [...new Set(i.in)].map((k) => modelName(k)) : []
    return el('li', { class: 'item', id: `n${i.n}` },
      el('div', { class: 'head' }, el('h2', { tabindex: '-1' }, !!tag(i) && el('span', { class: 'dim' }, tag(i)), i.title),
        !!i.reply && el('div', { class: 'reply' }, el('h3', {}, i.reply.by || s.from ? say('Reply from {{who}}', { who: i.reply.by || s.from }) : say('Reply')), el('p', {}, i.reply.text)),
        !!i.passed && el('div', { class: 'reply' }, el('h3', {}, say('{{who}} had it before and said', { who: i.passed.by })), el('p', {}, [say(SAID[i.passed.what]), i.passed.note].filter(Boolean).join('. '))),
        !!i.told && !i.said && el('p', { class: 'dim' }, say('In {{v}} you said: {{what}}', { v: i.told.v, what: [say(SAID[i.told.what]), i.told.note && `“${i.told.note}”`].filter(Boolean).join('. ') })),
        !!facts && el('p', { class: late ? 'late' : 'dim' }, facts), !!i.were && el('p', { class: 'dim' }, say('There were {{of}} in {{v}}. How many are left is not known.', { of: i.were[0].toLocaleString(lang), v: i.were[1] })), ...model.map((x) => el('p', { class: 'dim' }, x)),
        !!i.said && el('p', { class: 'said' }, i.said.still ? say('You said it was done in {{v}}. In {{now}} it is still there.', { v: i.said.v, now }) : say('You said it was done in {{v}}. The next version will confirm it.', { v: i.said.v })),
        !!i.fixed && el('p', { class: 'said' }, `${say('It is no longer found in {{v}}.', { v: i.fixed })} ${s.from ? say('It stays open until {{from}} closes it.', { from: s.from }) : say('It stays open until whoever sent you this closes it.')}`),
        !!i.gone && el('p', { class: 'said' }, `${say('Its elements are not in {{v}} any more. That does not say that it is fixed.', { v: i.gone })} ${s.from ? say('It stays open until {{from}} closes it.', { from: s.from }) : say('It stays open until whoever sent you this closes it.')}`),
        !!i.text && el('p', { class: 'text' }, i.text),
        !!i.files && el('p', { class: 'dim' }, [i.files[0] === 1 ? say('1 photo is not in this list.') : i.files[0] > 1 ? say('{{n}} photos are not in this list.', { n: i.files[0].toLocaleString(lang) }) : '', i.files[1] === 1 ? say('1 file is not in this list.') : i.files[1] > 1 ? say('{{n}} files are not in this list.', { n: i.files[1].toLocaleString(lang) }) : '', s.from ? say('If you did not get it, ask {{from}} for it.', { from: s.from }) : say('If you did not get it, ask whoever sent you this for it.')].filter(Boolean).join(' ')),
        ...pieces.about(i)),
      // What is asked of them goes first; what helps to fix it, after it.
      form(i), el('div', { class: 'tools' }, ...pieces.tools(i)))
  })

  // ── The page ──
  const from = versionOf(s, say)
  const people = s.from && s.who ? say('From {{from}} to {{who}}', { from: s.from, who: s.who }) : s.who ? say('For {{who}}', { who: s.who }) : s.from ? say('From {{from}}', { from: s.from }) : ''
  const index = n > 1 && el('nav', { 'aria-label': say('Issues') }, el('ol', {}, ...s.items.map((i) => { const m = el('span', { class: 'dim' }); marks.set(i.n, m); return el('li', {}, el('button', { type: 'button', click: () => go(i.n) }, el('span', { class: 'dim' }, `#${i.n}`), el('span', {}, i.title), m)) })))
  const go = (k: number): void => { const h = document.querySelector<HTMLElement>(`#n${k} h2`); h?.focus({ preventScroll: true }); h?.scrollIntoView({ block: 'start' }) }
  root.replaceChildren(
    el('main', { class: index ? 'wide' : '' },
      el('header', {}, el('h1', {}, s.project), el('p', {}, [from, people, dayText(s.date, lang)].filter(Boolean).join(' · ')),
        s.models?.length === 1 && el('p', { class: 'dim' }, s.models[0].file),
        el('p', { class: 'total' }, !all ? say('There is nothing open.') : all === 1 ? say('1 open issue') : say('{{n}} open issues', { n: all.toLocaleString(lang) })),
        n === 1 && el('p', {}, s.from ? say('Say how it is, copy the answer and give it to {{from}}.', { from: s.from }) : say('Say how it is, copy the answer and give it to whoever sent you this.')),
        n > 1 && el('p', {}, s.from ? say('Say how each one is, copy the answer and give it to {{from}}.', { from: s.from }) : say('Say how each one is, copy the answer and give it to whoever sent you this.')),
        index),
      el('div', {}, el('ol', { class: 'items' }, ...items),
        !!s.more && el('p', { class: 'dim rest' }, s.more === 1 ? say('1 more issue did not fit in the link. Ask for the full list.') : say('{{n}} more issues did not fit in the link. Ask for the full list.', { n: s.more.toLocaleString(lang) })),
        !!s.cut?.how && el('p', { class: 'dim rest' }, say('How each one is fixed did not fit in the link.')), !!s.cut?.ids && el('p', { class: 'dim rest' }, say('The identifiers of some elements did not fit in the link. They are in the BCF file: ask for it if you need them.')),
        el('p', { class: 'dim rest' }, `${say('The list is inside the link: nothing you see or write here is sent to IFC Viewer Online.')} ${say('This is the list from that day. It does not update by itself.')} ${say('Whoever sent you the link wrote it. IFC Viewer Online has not checked it.')}`))),
    ...(n ? [bar] : []),
  )
  show()
  keep.watch?.(sync)
}

function factText(f: string, say: Say): string {
  const x = f.slice(1)
  switch (f[0]) {
    case 's': return say('In the space {{x}}', { x })
    case 'w': return say('Set in {{x}}', { x })
    case 'p': return say('Part of {{x}}', { x })
    case 't': return say('Type {{x}}', { x })
    case 'k': return say('Mark {{x}}', { x })
    case 'b': return say('It was called {{x}}', { x })
    // One of a page newer than this one.
    default: return x
  }
}
