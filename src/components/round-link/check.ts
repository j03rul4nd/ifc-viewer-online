// ─── "Will this file pass?" ──────────────────────────────────────────────────
// The page of whoever is going to send a model. It answers one question, with
// the rules that came in the address, where the file is: nothing is sent and
// nothing is kept. What it weighs until a file is chosen is a few kilobytes; the
// engines (./check-run) come then.

import { canPack } from '../../lib/workspace/round-send/link-open'
import { openRules, openRulesText, rulesOn, type OpenedRules, type RulesSheet } from '../../lib/workspace/round-send/rules-open'
import type { Checked, Step, Trouble } from './check-run'
import { el, type Kid } from './dom'
import { dayText, piecesOf, type Around } from './list'
import { sayWith, wordsIn } from './words'

const STEPS: Record<Step, string> = { read: 'Reading the file…', rules: 'Checking the rules…', ids: 'Checking the requirements…', places: 'Finding where each thing is…' }
const WHY: Record<Trouble | 'load', [string, string]> = {
  'not-ifc': ['This is not an IFC', 'Choose the .ifc that your program exports. If it is compressed, unpack it first.'],
  cut: ['The file is not complete', 'A part is missing: it was cut while it was saved or copied. Export it or copy it again.'],
  'too-big': ['This device does not have enough memory for this file', 'Open this same link on a computer, with nothing else open.'],
  unread: ['The file could not be read', 'It may have changed, be open in another program or be still in the cloud. Choose it again.'],
  failed: ['The check could not finish', 'This says nothing about your file. Choose it again, or open the link in another browser.'],
  load: ['The check could not be loaded', 'Choose the file again when there is a connection.'],
}
type Message = (title: string, body: string) => void

/** English is in the code, as in ./words. */
async function checkWords(lang: string): Promise<Record<string, string>> { try { return ((await import(`./check-words/${lang}.json`)) as { default: Record<string, string> }).default } catch { return {} } }

/** `gone`: another link was opened in the same tab, and nothing of this one may be written over it. */
export async function showCheck(root: HTMLElement, packed: string, { lang, gone, guide, message }: { lang: string; gone: AbortSignal; guide: Around['guide']; message: Message }): Promise<void> {
  const said = await checkWords(lang), say = sayWith({ said, classes: {} }), num = (n: number): string => n.toLocaleString(lang)
  const many = (one: string, some: string, n: number): string => (n === 1 ? say(one) : say(some, { n: num(n) }))
  const broken = async (why: 'damaged' | 'newer' | 'old'): Promise<void> => {
    if (why === 'newer') return message(say('This link was made with a newer version of the page'), say('Reload the page. Nothing is checked with other rules.'))
    // What the page of a person says of a link that does not open.
    const list = sayWith(await wordsIn(lang))
    if (gone.aborted) return
    if (why === 'old') message(list('This browser is too old to open the list'), list('The link is fine. Update the browser or open it in another one.')); else message(list('This link is not complete'), list('Some mail programs cut long links. Ask for it again, or copy it whole from the message.'))
  }
  if (packed && !canPack()) return broken('old')
  const opened: OpenedRules | null = packed ? await openRules(packed) : null
  if (gone.aborted) return
  if (opened && !opened.ok) return broken(opened.why)
  let rules: RulesSheet | null = opened?.rules ?? null, held: File | null = null, run: AbortController | null = null
  gone.addEventListener('abort', () => run?.abort())

  // ── Choosing the file ──
  const input = el('input', { type: 'file', hidden: true, change: () => { const files = [...(input.files ?? [])]; input.value = ''; void take(files) } })
  // Without a list of kinds: a phone does not know what an .ifc is and would not let it be chosen.
  const choose = (text: string, main = true): HTMLButtonElement => el('button', { type: 'button', ...(main ? { class: 'main' } : {}), click: () => input.click() }, text)
  addEventListener('dragover', (e) => { e.preventDefault(); root.classList.add('over') }, { signal: gone })
  addEventListener('dragleave', (e) => { if (!(e as DragEvent).relatedTarget) root.classList.remove('over') }, { signal: gone })
  addEventListener('drop', (e) => { e.preventDefault(); root.classList.remove('over'); void take([...((e as DragEvent).dataTransfer?.files ?? [])]) }, { signal: gone })

  function put(title: string, ...kids: Kid[]): HTMLElement {
    const h = el('h1', { tabindex: '-1' }, title)
    document.title = title
    root.replaceChildren(el('main', { class: 'check' }, h, ...kids, input))
    return h
  }
  const asked = (r: RulesSheet): Kid => el('div', { class: 'asked' }, el('p', { class: 'dim' }, say('What {{project}} asks for', { project: r.project })),
    el('p', {}, el('b', {}, r.name), ` · ${[r.discipline, r.ids !== undefined ? r.asks && many('1 requirement', '{{n}} requirements', r.asks) : many('1 rule', '{{n}} rules', rulesOn(r.rules)), r.min && say('at least {{min}} of 100', { min: r.min })].filter(Boolean).join(' · ')}`))
  const foot = (r: RulesSheet): Kid => el('p', { class: 'dim foot' }, say('Whoever sent you the link chose what is asked for, on {{date}}.', { date: dayText(r.date, lang) }))
  const pick = (text: string): Kid => el('div', { class: 'drop' }, choose(text), el('span', { class: 'dim' }, say('or drop it here')))
  const safe = (): Kid => el('p', { class: 'dim' }, say('The file stays on this device: nothing is sent.'))
  function ready(status = ''): void {
    const told = el('p', { role: 'status', class: 'status' })
    if (rules) put(say('Will this file pass?'), asked(rules), pick(say('Choose the IFC')), told, safe(), foot(rules))
    else put(say('First, the file with the rules'), el('p', {}, say('It came with this address and its name ends in .ifcrules.json.')), pick(say('Choose the rules')), told, safe())
    // After it is in the page: said aloud only what changes.
    if (status) setTimeout(() => { told.textContent = status })
  }

  async function take(files: File[]): Promise<void> {
    if (!files.length || gone.aborted) return
    run?.abort()
    const json = (f: File): boolean => /\.json$/i.test(f.name)
    // Some phones take the end of the name away: while the rules are missing, a file that is not an IFC is taken for them.
    const sent = files.find(json) ?? (!rules && files.length === 1 && !/\.ifc$/i.test(files[0].name) ? files[0] : undefined), ifc = files.filter((f) => f !== sent && !json(f))
    if (sent) {
      let r: OpenedRules
      try { r = openRulesText(await sent.text()) } catch { r = { ok: false, why: 'damaged' } }
      if (gone.aborted) return
      if (!r.ok) return r.why === 'newer' ? broken('newer') : ready(say('That is not the file with the rules, or it is damaged. Ask for it again.'))
      rules = r.rules
    }
    if (ifc.length > 1) return ready(say('One file at a time.'))
    held = ifc[0] ?? held
    if (!rules || !held) return ready()
    const file = held
    held = null
    return check(file, rules)
  }

  // ── The check ──
  async function check(file: File, r: RulesSheet): Promise<void> {
    const own = new AbortController(), step = el('p', { role: 'status' }, say('Loading the check…')), bar = el('progress', { max: '100', 'aria-label': file.name }), off = (): boolean => own.signal.aborted || gone.aborted
    run = own
    const stop = el('button', { type: 'button', click: () => { own.abort(); ready(say('Stopped: the file has not been checked.')); root.querySelector<HTMLElement>('.main')?.focus() } }, say('Stop'))
    put(file.name, step, bar, stop, safe())
    stop.focus()
    let last = ''
    try {
      let engine: typeof import('./check-run')
      try { engine = await import('./check-run') } catch { if (!off()) sorry('load', file.name); return }
      if (off()) return
      try {
        const got = await engine.runCheck(file, r, { lang, signal: own.signal, onStep: (s, pct) => { if (off()) return; const t = say(STEPS[s]); if (t !== last) { last = t; step.textContent = t; bar.removeAttribute('value') } if (pct > 0) bar.value = Math.min(100, pct <= 1 ? pct * 100 : pct) } })
        // The words of the list, and the classes: only now is there something to name with them.
        const words = await wordsIn(lang)
        if (!off()) result(got, r, words)
      } catch (e) { if (!off()) sorry(e instanceof engine.CheckError ? e.why : navigator.onLine ? 'failed' : 'load', file.name) }
    } finally { if (run === own) run = null }
  }
  function sorry(why: Trouble | 'load', name: string): void {
    const [title, body] = WHY[why]
    put(say(title), el('p', { class: 'dim' }, name), el('p', { class: 'body' }, say(body)), el('div', { class: 'actions' }, choose(say('Choose the IFC')))).focus()
  }

  // ── The answer ──
  function result(c: Checked, r: RulesSheet, words: Awaited<ReturnType<typeof wordsIn>>): void {
    const n = c.main + c.more, status = el('p', { role: 'status', class: 'status' }), manual = el('textarea', { class: 'manual', readonly: true, rows: '8', hidden: true })
    const title = c.says === 'meets' ? say('Yes, it passes') : c.says === 'clean' ? say('Nothing to correct was found') : c.says === 'unsure' ? say('It cannot be said yet: a part was not checked')
      : c.says === 'below' ? many('It does not pass yet: 1 thing', 'It does not pass yet: {{n}} things', n) : many('There is 1 thing to correct', 'There are {{n}} things to correct', n)
    const facts = [`${say('Score: {{score}} of 100', { score: c.score })}${c.min === undefined ? '' : `, ${say('the least accepted is {{min}}', { min: c.min })}`}`, c.ids && say('Requirements not met: {{n}} of {{of}}', { n: num(c.ids.failed), of: num(c.ids.total) })].filter((x): x is string => !!x)
    const free = c.min === undefined && !c.ids && !c.blind.ids ? say('The project sets no minimum: whoever sent you the link decides.') : ''
    // An IDS for walls says nothing against a file without one: whoever chose the wrong file reads it here.
    const idle = c.ids?.idle ? say('Requirements about things this file does not have: {{n}} of {{of}}.', { n: num(c.ids.idle), of: num(c.ids.total) }) : ''
    const more = c.more > 0 ? say('Requirements that are not met and are not listed here: {{n}}.', { n: num(c.more) }) : ''
    const blind = [c.blind.ids && say('The requirements of “{{name}}” cannot be read. Tell whoever sent you the link.', { name: c.blind.ids }), ...c.blind.asks, ...c.blind.rules, c.blind.lines > 0 && say('Lines of the file that could not be read: {{n}}.', { n: num(c.blind.lines) })].filter((x): x is string => !!x)
    // A yes here is of this file alone, and its reader may take it for the whole.
    const alone = say('Clashes with the other models of the project were not looked for: that needs all of them.')
    const often = (k: number): string => (c.times[k] ? many('1 time', '{{n}} times', c.times[k]) : say('The file has none of the elements it asks for.'))
    const copy = async (what: string, called: string, tell: (t: string) => void, then: string): Promise<void> => {
      try { await navigator.clipboard.writeText(what); manual.hidden = true; tell(then) } catch {
        manual.setAttribute('aria-label', called); manual.value = what; manual.hidden = false; manual.focus(); manual.select()
        status.textContent = sayWith(words)('It could not be copied. Select the text and copy it.')
      }
    }
    const text = (): string => {
      const line = (k: number): string => `- ${c.sheet.items[k].title}: ${often(k)}`, all = c.sheet.items.map((_, k) => k), rest = all.slice(c.main)
      return [`${r.project} · ${c.file.name}`, title, ...facts, free, idle, alone, '', ...all.slice(0, c.main).map(line), more,
        ...(rest.length ? ['', say('It comes up too, and does not stop it: {{n}}', { n: num(rest.length) }), ...rest.map(line)] : []),
        ...(blind.length ? ['', say('What was not checked'), ...blind.map((x) => `- ${x}`)] : [])].filter((x, k, l) => x || (l[k - 1] && l.slice(k + 1).some(Boolean))).join('\n')
    }
    const pieces = piecesOf({ s: c.sheet, lang, words, guide, copy })
    const thing = (k: number, open = false): HTMLElement => { const i = c.sheet.items[k]; return el('details', { class: 'thing', open }, el('summary', {}, el('h2', {}, i.title), el('span', { class: 'dim' }, often(k))), ...pieces.about(i), el('div', { class: 'tools' }, ...pieces.tools(i))) }
    const main = c.sheet.items.slice(0, c.main).map((_, k) => thing(k, k === 0)), rest = c.sheet.items.slice(c.main).map((_, k) => thing(k + c.main)), some = main.length + rest.length > 0
    const passed = c.says === 'meets' || c.says === 'clean', take2 = choose(say('Check another file'), !passed), give = el('button', { type: 'button', ...(passed ? { class: 'main' } : {}), click: () => void copy(text(), say('Copy the result'), (t) => { status.textContent = t }, say('Copied. Paste it in a message.')) }, say('Copy the result'))
    put(title, el('p', { class: 'dim' }, `${c.file.name} · ${r.project}`), el('p', { class: 'body' }, facts.join('. ')), !!free && el('p', {}, free), !!idle && el('p', {}, idle), el('p', { class: 'dim' }, alone),
      el('div', { class: 'actions' }, ...(passed ? [give, take2] : [take2, give])), status, manual,
      blind.length > 0 && el('section', { class: 'blind' }, el('h2', {}, say('What was not checked')), el('ul', {}, ...blind.map((x) => el('li', {}, x)))),
      some && c.lost && el('p', { class: 'dim rest' }, say('Where each thing is could not be read: the names are here, and not their storeys.')),
      main.length > 0 && el('div', { class: 'things' }, ...main), !!more && el('p', { class: 'rest' }, more),
      rest.length > 0 && el('details', { class: 'others' }, el('summary', {}, say('It comes up too, and does not stop it: {{n}}', { n: num(rest.length) })), ...rest),
      some && el('p', { class: 'dim rest' }, say('Some of this may already be agreed: ask whoever sent you the link.')), foot(r)).focus()
    scrollTo(0, 0)
  }

  ready()
}
