// What each decision says: one human sentence with the place, why it is here now
// and what proves it. Pure. The class, the id and the rule are in the detail.

import { parseIds } from '../../../../../lib/ids/ids-parser'
import { sayer } from '../../../../../lib/ids/ids-say'
import { examplesOf } from '../../../../../lib/ids/pattern-examples'
import { bare, inCompany, numOf } from '../../../../../lib/workspace/share/number'
import { MOVED_M, type BuiltChange } from '../../../../../lib/workspace/round-built/changed'
import { bareName } from '../../../../../lib/workspace/round/element-name'
import type { Checked, ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { Who } from '../../../../../lib/workspace/decide/who'
import type { ClashUnknownWhy, Decision, PrintDiff, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { ABSENT, isRequirement, type Project } from '../../../../../lib/workspace/projects/model'
import type { ClashCause, ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { placesOf } from '../../../../../lib/workspace/round-clash/where'
import { lengthText } from '../../../../../lib/workspace/round/length'
import type { UnknownWhy } from '../../../../../lib/workspace/round/types'
import { looseSides } from '../../../../../lib/workspace/round-clash/place'
import { ruleText } from '../../../../../lib/workspace/round-send/minutes'
import { sendT } from '../../../../../lib/workspace/round-send/strings'
import type { Jt } from '../../projects/strings'
import { affectedBy, isClash, someOfGroup, toldOf } from '../clash/affected'
import { groupText as affectedText } from '../clash/affected-words'
import { clashTabT, listText } from '../clash/strings'
import { someOf } from '../clash/view'
import { form } from '../strings'
import { causeText, classText, clashT, sideText } from '../viewer/clash-strings'
import { CLASS_WORDS, LANG_AT, fillIn, reviewT } from './strings'
import { own } from '../../../../../lib/workspace/theirs/words'

const num = (n: number, lang: string, digits = 0): string => n.toLocaleString(lang, { maximumFractionDigits: digits })
export const dayText = (iso: string, lang: string): string => new Date(iso.length > 10 ? iso : `${iso}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long' })

/** Of Revit's "Family : Type : 1234", the type. */
export function shortName(n: string): string {
  const bare = bareName(n)
  if (bare !== n) return bare.replace(/\s+:\s+\d+$/, '')
  const parts = n.split(/\s*:\s*/).filter(Boolean), last = parts[parts.length - 1] ?? ''
  const type = /^\d+$/.test(last) ? parts[parts.length - 2] ?? last : last
  return (/^(standard|plain|default|est[aá]ndar)$/i.test(type) && parts.length > 1 ? parts[0] : type) || n
}

/** What people call a class, one or several; "elements" when there is no word for it or they are of several kinds. */
export function noun(lang: string, classes: readonly string[], n: number): string {
  const word = (c: string): string => {
    const bare = c.toUpperCase().replace(/^IFC/, ''), row = CLASS_WORDS[bare]
    if (row) { const [one, many = one] = (row[Math.max(0, LANG_AT.indexOf(lang.slice(0, 2)))] ?? row[0]).split('/'); return own(lang, bare === 'BUILDINGSTOREY' ? (n === 1 ? 'storey' : 'storeys') : bare, n === 1 ? one : many) }
    const said = classText(lang, c, n === 1 ? 'label' : 2)
    return said.startsWith('Ifc') ? '' : said
  }
  const words = new Set(classes.filter(Boolean).map(word))
  return (words.size === 1 && [...words][0]) || classText(lang, 'IfcBuildingElementProxy', n === 1 ? 'label' : 2)
}

/** The rules about elements, each with its verb. The others are said with their name. */
const VERB: Record<string, string> = {
  RULE_EMPTY_NAME: '{{x}} has no name/{{x}} have no name',
  RULE_EMPTY_LONGNAME: '{{x}} has no full name/{{x}} have no full name',
  RULE_DUPLICATE_NAME: '{{x}} has the same name as another/{{x}} share their name with others',
  RULE_DUPLICATE_GUID: '{{x}} has the identifier of another/{{x}} share their identifier with others',
  RULE_NAMING_CONVENTION: '{{x}} is not named as agreed/{{x}} are not named as agreed',
  RULE_MISSING_TYPE: '{{x}} has no type/{{x}} have no type',
  RULE_MISSING_MATERIAL: '{{x}} has no material/{{x}} have no material',
  RULE_MISSING_CLASSIFICATION: '{{x}} has no classification/{{x}} have no classification',
  RULE_MISSING_PROPERTY_SET: '{{x}} is missing the data asked for/{{x}} are missing the data asked for',
  RULE_LOD_QUANTITY_MISSING: '{{x}} has no quantities/{{x}} have no quantities',
  RULE_SPACE_AREA_MISSING: '{{x}} has no area/{{x}} have no area',
  RULE_MEP_SYSTEM_MISSING: '{{x}} belongs to no system/{{x}} belong to no system',
  RULE_ORPHAN_ELEMENT: '{{x}} is on no storey/{{x}} are on no storey',
  RULE_EMPTY_STOREY: '{{x}} has nothing in it/{{x}} have nothing in them',
  RULE_ELEMENT_CLASH: '{{x}} overlaps with another/{{x}} overlap with others',
  RULE_CLASH_MEP_STRUCTURAL: '{{x}} runs into the structure/{{x}} run into the structure',
}
const LOST = '{{x}} has lost its name/{{x}} have lost their name'
export const VERBS: readonly string[] = [...Object.values(VERB), LOST]

export interface Words { lang: string; t: (text: string, vars?: Record<string, unknown>) => string; n: (text: string, n: number, vars?: Record<string, unknown>) => string }
export function wordsOf(lang: string): Words {
  const t: Words['t'] = (text, vars) => reviewT(lang, text, vars)
  return { lang, t, // One or several is chosen before the values go in: a storey can be called "RDC/1".
    n: (text, n, vars) => fillIn(form(t(text), n, lang), { n: num(n, lang), ...vars }) }
}
const plainRule = (rule: string, lang: string): string => ruleText((text, vars) => sendT(lang, text, vars), rule, lang)

/** They are places themselves: "4 storeys on 4 storeys" says nothing. */
const PLACES = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY)$/i
function subject(w: Words, i: ReviewItem, many = i.size): string {
  const kinds = new Map<string, string[]>()
  for (const e of i.els) { const k = noun(w.lang, [e.c], 2); kinds.set(k, [...(kinds.get(k) ?? []), e.c]) }
  // Two kinds are named; with more, "elements" is shorter and as clear.
  const both = kinds.size === 2 && i.els.length === many ? [...kinds.values()].map((l) => w.t('{{n}} {{what}}', { n: num(l.length, w.lang), what: noun(w.lang, l, l.length) })) : null
  const x = both ? listText(w.lang, both) : w.t('{{n}} {{what}}', { n: num(many, w.lang), what: noun(w.lang, i.els.map((e) => e.c), many) })
  if (i.els.some((e) => PLACES.test(e.c))) return x
  return i.storeys.length === 1 ? w.t('{{x}} on {{storey}}', { x, storey: i.storeys[0] }) : i.storeys.length > 1 ? w.t('{{x}} on {{s}} levels', { x, s: num(i.storeys.length, w.lang) }) : x
}
/** One empty field is one problem, with all the elements that have it empty: how many elements they are. */
export const elementsIn = (i: ReviewItem): number => new Set(i.prints.flatMap((p) => (p.k === 'problem' ? p.ids ?? (p.g ? [p.g] : []) : []))).size

/** Did all of them have a name in the version before? */
function lostIt(i: ReviewItem, input: ReviewInput): boolean {
  if (i.rule !== 'RULE_EMPTY_NAME' || !i.els.length) return false
  // The comparison writes a dash where there was nothing.
  const by = new Map(input.round.model.changes.map((c) => [c.el.g, c.summary])), has = (v: unknown): boolean => !!v && v !== '—'
  return i.els.every((e) => { const s = by.get(e.g); return s?.key === 'property_changed' && /(^|\.)name$/i.test(String(s.params.key)) && has(s.params.before) && !has(s.params.after) })
}

const joinEnds = (a: string, b: string): string => [a, b].sort().join('~')
/** The cause without the names of its elements: they are under the picture, with their colour. */
function causeSentence(w: Words, i: ReviewItem, run: ClashRun): string {
  const whole = run.causes[i.cause!], bare = (e: ClashElement): ClashElement => ({ ...e, n: '', g: '' }), mine = new Set((i.prints ?? []).flatMap((p) => (p.k === 'clash' ? [joinEnds(p.a.g, p.b.g)] : [])))
  // Three of 53, and the other 50 are settled: the sentence is about the three. Asked for with the cause alone, it is about all of it.
  const some = i.size < whole.clashes.length ? whole.clashes.filter((k) => mine.has(joinEnds(run.clashes[k].a.g, run.clashes[k].b.g))) : []
  const cause: ClashCause = some.length ? { ...someOf(run, whole, some), storeys: i.storeys } : whole, at = placesOf(cause, run)
  const c = run.clashes[cause.show]
  const said: ClashCause = { ...cause, ...(cause.main ? { main: bare(cause.main) } : {}) }, clashes = Object.assign([], { [cause.show]: { ...c, a: bare(c.a), b: bare(c.b) } }) as unknown as ClashRun['clashes']
  const title = causeText(said, { ...run, clashes }, clashT(w.lang), at).title.replace(/\s+/g, ' ').replace(/\s+([,:])/g, '$1').trim()
  // "cross 12 times on Level 1" has the place already.
  return at.length === 1 && !title.includes(at[0]) && cause.kind !== 'moved-model' ? w.t('{{x}}, on {{storey}}', { x: title, storey: at[0] }) : title
}

/** What this question is about, among all that is built and has changed. */
export const builtOfItem = (i: ReviewItem, input: Pick<ReviewInput, 'built'>): BuiltChange[] => { const its = new Set(i.prints.flatMap((p) => (p.k === 'problem' && p.g) || [])); return (input.built?.changed ?? []).filter((x) => its.has(x.el.g)) }
const BUILT: Record<BuiltChange['kind'], string> = {
  moved: 'Already on site: {{x}} has changed place/Already on site: {{x}} have changed place', gone: 'Already on site: {{x}} is not in the model any more/Already on site: {{x}} are not in the model any more',
  shape: 'Already on site: {{x}} has another shape/Already on site: {{x}} have another shape', type: 'Already on site: {{x}} has changed/Already on site: {{x}} have changed',
}
/** What happened to one of them, in a few words. */
export function builtText(x: BuiltChange, w: Words): string {
  const d = x.delta?.moveDistance, far = d !== undefined && d >= MOVED_M ? w.t('{{d}} from where the plans of then had it', { d: lengthText(d, w.lang) }) : ''
  return x.kind === 'gone' ? w.t('Not in the model any more') : x.kind === 'moved' ? far || w.t('In another place') : [w.t(x.kind === 'shape' ? 'Another shape' : 'Another type'), far].filter(Boolean).join(' · ')
}
/** Who said that it was built, and when: the last one who did. */
export function builtSaid(i: ReviewItem, input: ReviewInput, w: Words): string {
  const all = builtOfItem(i, input).map((x) => x.built), l = [...all].sort((a, b) => (a.since.day < b.since.day ? 1 : a.since.day > b.since.day ? -1 : a.at < b.at ? 1 : -1)), last = l[0]
  if (!last) return ''
  const one = l.every((x) => x.since.day === last.since.day && x.since.by === last.since.by), v = { who: last.since.by || w.t('somebody'), day: dayText(last.since.day, w.lang) }, half = l.filter((x) => x.state === 'part').length
  if (half === l.length) return one ? w.t('Half built on {{day}}, says {{who}}.', v) : w.t('They are half built. The last of them was said by {{who}}, on {{day}}.', v)
  return [one ? w.t('Already built on {{day}}, says {{who}}.', v) : w.t('All of them were already built on {{day}}, says {{who}}.', v), half ? w.n('{{x}} of them is only half built./{{x}} of them are only half built.', half, { x: String(half) }) : ''].filter(Boolean).join(' ')
}

/** Of what there has to be one, and in which file there is none. Null: the rules of the project do not say it any more. */
let read: { xml: string; lang: string; who: Map<string, string> } | null = null
function noneText(rule: string, { project, delivery }: ReviewInput, w: Words): string | null {
  const c = project.check; if (c.kind !== 'ids') return null
  if (read?.xml !== c.xml || read.lang !== w.lang) {
    const who = new Map<string, string>()
    try { const say = sayer(w.lang); for (const s of parseIds(c.xml).specifications) who.set(`ids:${s.name}`, [...new Set([who.get(`ids:${s.name}`), say(s).who].filter(Boolean))].join(' · ')) } catch { /* Not read: the rule is said by its name. */ }
    read = { xml: c.xml, lang: w.lang, who }
  }
  const who = read.who.get(rule); return who ? w.t('{{file}} has none of what “{{rule}}” asks for: {{who}}', { file: delivery.fileName, rule: plainRule(rule, w.lang), who }) : null
}
export function sentenceOf(i: ReviewItem, input: ReviewInput, lang: string): string {
  const w = wordsOf(lang)
  if (i.about === 'issue') return i.group === 'close' ? w.t('It looks fixed: “{{title}}”', { title: i.issue!.title }) : i.group === 'back' ? w.t('It is failing again: “{{title}}”', { title: i.issue!.title }) : w.t(i.gone && i.gone === i.size ? 'Its element is no longer in the model: “{{title}}”' : i.proof.kind === 'gone' ? 'Some of its elements are no longer in the model: “{{title}}”' : 'Nobody can tell if it is fixed: “{{title}}”', { title: i.issue!.title })
  if (i.about === 'cause') return input.clashes?.causes[i.cause!] ? causeSentence(w, i, input.clashes) : ''
  if (i.about === 'built') { const kinds = new Set(builtOfItem(i, input).map((x) => x.kind)); const one = i.size === 1 && i.els.length === 1 ? shortName(i.els[0].n) : ''; return w.n(kinds.size === 1 ? BUILT[[...kinds][0]] : BUILT.type, i.size, { x: !one ? subject(w, i) : i.storeys.length === 1 ? w.t('{{x}} on {{storey}}', { x: one, storey: i.storeys[0] }) : one }) }
  const rule = i.rule!
  if (isRequirement(rule)) return i.els.length ? w.n('{{x}} does not meet “{{rule}}”/{{x}} do not meet “{{rule}}”', i.size, { x: subject(w, i), rule: plainRule(rule, lang) }) : i.prints.some((p) => p.k === 'problem' && p.m === ABSENT) ? noneText(rule, input, w) ?? w.t('“{{rule}}” requires at least one, and the model has none', { rule: plainRule(rule, lang) }) : plainRule(rule, lang)
  const verb = lostIt(i, input) ? LOST : VERB[rule]
  if (verb && i.els.length && i.prints.every((p) => p.k !== 'problem' || !p.count || p.g)) return w.n(verb, i.size, { x: subject(w, i) })
  if (rule === 'RULE_EMPTY_PROPERTY_VALUE') {
    const names = i.prints.flatMap((p) => (p.k === 'problem' ? /Property "(.*?)"/.exec(p.m)?.[1] ?? [] : [])), some = [...new Set(names)]
    if (some.length > 3) { const n = Math.max(elementsIn(i), i.els.length); return w.n('{{x}} has empty data/{{x}} have empty data', n, { x: subject(w, i, n) }) }
    if (some.length && elementsIn(i)) { const n = elementsIn(i); return w.n('{{x}} has “{{list}}” empty/{{x}} have “{{list}}” empty', n, { x: subject(w, i, n), list: listText(lang, some) }) }
    if (some.length) return w.n('“{{list}}” is empty/“{{list}}” are empty', some.length, { list: listText(lang, some) })
  }
  const name = plainRule(rule, lang)
  return i.storeys.length === 1 ? w.t('{{x}}, on {{storey}}', { x: name, storey: i.storeys[0] }) : name
}

/** The name of a rule or a cause, for the detail. */
export const ruleOf = (i: ReviewItem, lang: string): string => (i.rule ? plainRule(i.rule, lang) : '')

// ── Why now ───────────────────────────────────────────────────────────────────

const valueText = (w: Words, v: string): string => (v && v !== '—' ? v : w.t('nothing'))
function diffText(w: Words, d: PrintDiff, { by, added, several }: Pick<NonNullable<ReviewItem['was']>, 'by' | 'added' | 'several'>, allNew: boolean): string {
  const v = { who: by.by || w.t('Somebody'), label: by.label }
  switch (d.what) {
    case 'deeper': return w.t('{{who}} accepted it with {{from}} in {{label}}. Now it is {{to}}.', { ...v, from: lengthText(d.from, w.lang), to: lengthText(d.to, w.lang) })
    case 'moved': return w.t('{{who}} accepted it in {{label}}. Since then one of the two has moved {{by}}.', { ...v, by: lengthText(d.by, w.lang) })
    case 'bigger': return w.t('{{who}} accepted it in {{label}}. Since then they share more: from {{from}} to {{to}}.', { ...v, from: lengthText(d.from, w.lang), to: lengthText(d.to, w.lang) })
    case 'more': {
      const stay = d.stay ?? d.from, n = d.to - stay
      if (stay === d.from && !several) return w.n('{{who}} accepted {{from}} in {{label}}. Now there is {{n}} more./{{who}} accepted {{from}} in {{label}}. Now there are {{n}} more.', Math.max(1, n), { ...v, from: num(d.from, w.lang) })
      // How many went is not said to be how many were fixed: some were deleted, or nobody can tell.
      return [several ? w.n('{{n}} was accepted, up to {{label}}./{{n}} were accepted, up to {{label}}.', d.from, { label: by.label }) : w.n('{{who}} accepted {{n}} in {{label}}./{{who}} accepted {{n}} in {{label}}.', d.from, v),
        stay ? w.n('{{n}} of them is still there./{{n}} of them are still there.', stay) : d.lost ? '' : w.t('None of them is there now.'),
        d.lost ? w.n('It is not known if {{n}} of them is still there./It is not known if {{n}} of them are still there.', d.lost) : '',
        n > 0 ? allNew ? w.n('And there is {{n}} new./And there are {{n}} new.', n) : w.n('And there is {{n}} that was not among them./And there are {{n}} that were not among them.', n) : ''].filter(Boolean).join(' ')
    }
    case 'value': return d.from.length + d.to.length > 120 ? w.t('{{who}} accepted it in {{label}}, and it says something else now.', v) : w.t('{{who}} accepted it in {{label}} with “{{from}}”. Now it is “{{to}}”.', { ...v, from: valueText(w, d.from), to: valueText(w, d.to) })
    case 'asks': return d.from.length + d.to.length > 120 || !d.from || !d.to ? w.t('{{who}} accepted it in {{label}}, and the rule asks for something else now.', v) : w.t('{{who}} accepted it in {{label}} when “{{from}}” was asked for. Now “{{to}}” is.', { ...v, from: askedText(d.from, w), to: askedText(d.to, w) })
    case 'not-measured': return added < 0 ? '' : w.t('{{who}} accepted it in {{label}} with its measure, and now it cannot be compared.', v)
  }
}

/** All of them are new against the version before. That none before it had them is only said when all were looked at. */
function cameText(w: Words, i: ReviewItem, label: string): string {
  const a = i.against, { back = 0, in: there = '', label: not = '' } = a ?? {}
  if (back && back === i.fresh) return w.t('It was there in {{there}}, it was not in {{not}}, and it is back in {{label}}.', { there, not, label })
  if (back) return `${w.t('It was not there in {{not}}.', { not })} ${w.n('{{n}} of them was there in {{there}}./{{n}} of them were there in {{there}}.', back, { there })}`
  return a && !a.all ? w.t('It was not there in {{not}}.', { not }) : w.t('New in {{label}}.', { label })
}
/** The classes a rule looks at, when it leaves many out: "12 have no material" is not true of the 105 it never asked. The ones of the checker: a test compares them. */
export const LOOKS: Readonly<Record<string, readonly string[]>> = { RULE_MISSING_MATERIAL: ['WALL', 'SLAB', 'BEAM', 'COLUMN', 'ROOF', 'FOOTING', 'PILE', 'MEMBER', 'PLATE'] }
export const looksText = (i: ReviewItem, w: Words): string => { const l = LOOKS[i.rule ?? '']; return l ? w.t('It is only looked at in {{list}}.', { list: listText(w.lang, l.map((c) => noun(w.lang, [c], 2))) }) : '' }
/** What went with its element, and since when. The model shows the version before: only when it was still there. */
export function goneText(i: ReviewItem, w: Words, here: string, before: string): string {
  const v = { label: here, before }, where = i.proof.kind === 'gone' ? i.proof.where : undefined
  return where === 'other' ? w.t('One of its elements was deleted in the other discipline. Nobody corrected it: it went with the element.')
    : where === 'earlier' ? w.t('It is not in {{label}}, and it was not in {{before}} either: it was deleted before.', v) : w.t('It is not in {{label}} any more. The model shows where it was in {{before}}.', v)
}

export function whyNow(i: ReviewItem, input: ReviewInput, lang: string): string {
  const w = wordsOf(lang), label = input.delivery.label
  if (i.about === 'built') return [i.was ? w.t('It was accepted, and it has changed again.') : '', builtSaid(i, input, w), i.settled ? w.n('{{n}} more like these is already settled./{{n}} more like these are already settled.', i.settled) : ''].filter(Boolean).join(' ')
  if (i.was) {
    const said = diffText(w, i.was.diff, i.was, i.fresh === i.size), more = i.was.back > 1 ? w.t('The same happens to {{n}} in all.', { n: num(i.was.back, lang) }) : '', added = i.was.back && i.was.added ? w.n('And {{n}} more is added to them./And {{n}} more are added to them.', i.was.added) : ''
    return [said, more, added].filter(Boolean).join(' ')
  }
  if (i.about === 'issue') {
    const said = i.issue!.said, who = i.issue!.said?.by || i.issue!.assignee, crossed = !!input.issues.find((x) => x.guid === i.issue!.guid)?.clash
    const with_ = i.issue!.assignee ? ` ${w.t('It was given to {{who}}.', { who: i.issue!.assignee })}` : ''
    if (i.group === 'close') return said?.what === 'done' ? w.t('{{who}} said it was done, and in {{label}} it no longer fails.', { who: who || w.t('Somebody'), label }) : (input.issues.find((x) => x.guid === i.issue!.guid)?.lost ? w.t('In {{label}} it has again what it had lost.', { label }) : crossed ? w.t('In {{label}} they do not cross any more.', { label }) : w.t('It no longer fails in {{label}}.', { label })) + with_
    if (i.group === 'back') return w.t('It was closed, and the problem is there again in {{label}}.', { label })
    return ''
  }
  if (i.group === 'back') {
    const by = dueOf(i, input)
    return by ? by.day ? w.t('You left it for {{day}} in {{label}}.', { day: dayText(by.day, lang), label: by.label }) : w.t('In {{label}} it was left for the next version.', { label: by.label }) : w.t('It was left for later, and the day has come.')
  }
  if (i.group === 'unknown') return ''
  const from = '{{n}} still there, and nobody has decided about it/{{n}} still there, and nobody has decided about them'
  const part = i.settled ? w.n('{{n}} more like these is already settled./{{n}} more like these are already settled.', i.settled) : ''
  // Somebody has already decided here: "nobody has" would be false.
  if (i.done) return [!i.fresh ? '' : i.fresh < i.size ? `${w.n('{{n}} is new in {{label}}/{{n}} are new in {{label}}', i.fresh, { label })} · ${w.n('{{n}} was there before/{{n}} were there before', i.size - i.fresh)}.` : i.about === 'cause' ? cameText(w, i, label) : w.t('New in {{label}}.', { label }), part].filter(Boolean).join(' ')
  if (i.again && i.again === i.size) return w.t('It had been fixed before, and it fails again in {{label}}.', { label })
  const back = i.again ? w.n('{{n}} of them had been fixed before./{{n}} of them had been fixed before.', i.again) : ''
  const shut = i.shut && (i.shut.by ? bare(w.t('{{who}} marked issue #{{n}} as done, and it is still there.', { who: i.shut.by, n: numOf(i.shut) })) : bare(w.t('Issue #{{n}} was marked as done, and it is still there.', { n: numOf(i.shut) })))
  if (shut) return [shut, back, part].filter(Boolean).join(' ')
  const news = i.fresh === undefined ? w.t('Nobody has decided about it yet.')
    : i.asked && i.asked === i.size ? w.t('The model was already like that. It is now that it is asked for.')
    : i.fresh === i.size ? i.about === 'cause' ? cameText(w, i, label) : i.asked ? `${w.t('New in {{label}}.', { label })} ${w.n('{{n}} was already like that, and it is asked for now./{{n}} were already like that, and they are asked for now.', i.asked)}` : w.t('New in {{label}}.', { label })
      : i.fresh === 0 ? w.t('It was there before {{label}}, and nobody has decided about it.', { label }) : [w.n('{{n}} is new in {{label}}/{{n}} are new in {{label}}', i.fresh, { label }), i.old ? w.n(from, i.old) : ''].filter(Boolean).join(' · ')
  return [news, back, part].filter(Boolean).join(back ? ' · ' : ' ')
}
/** The line that put it off. */
function dueOf(i: ReviewItem, input: ReviewInput): Decision | undefined {
  const keys = new Set(i.prints.map((p) => (p.k === 'problem' ? p.key : `${p.a.g}~${p.b.g}`)))
  return [...input.decisions].reverse().find((d) => d.what === 'later' && d.deliveryId !== input.delivery.id && d.prints.some((p) => keys.has(p.k === 'problem' ? p.key : `${p.a.g}~${p.b.g}`)))
}

/** Why this person and not another: what is true of them. `place`: the name of a discipline. */
export const becauseText = (x: Who, w: Words, place: (stream: string) => string): string =>
  x.why === 'pair' && x.of.every(place) ? w.t('{{who}} already has clashes between {{a}} and {{b}}.', { who: x.who, a: place(x.of[0]), b: place(x.of[1]) }) : x.why === 'same' ? w.t('{{who}} took another one like this.', { who: x.who }) : w.t('{{who}} already has problems of this discipline.', { who: x.who })

/** It fails in this version, and what nobody can tell is if it did before (lib/workspace/decide/review). What failed before and cannot be looked for now has no one to be given to. */
const failsNow = (i: ReviewItem): boolean => i.about === 'problems' && i.actions.includes('assign')
export function groupText(i: ReviewItem, w: Words): string {
  const { t } = w
  switch (i.group) {
    case 'built': return t('Already built')
    case 'back': return t('It is back')
    case 'changed': return t('It has changed since it was accepted')
    case 'new': return i.asked && i.asked === i.size ? t('Asked for now') : i.fresh === 0 ? t('Still there') : i.against?.back && i.against.back === i.size ? t('It is back') : i.fresh !== undefined && i.fresh < i.size ? w.n('{{n}} new/{{n}} new', i.fresh) : t('New')
    case 'close': return t('Looks fixed')
    case 'unknown': return i.proof.kind === 'gone' ? t('Deleted') : i.about === 'cause' ? t('It crosses, and it is not known whether it is new') : failsNow(i) ? (i.rule && isRequirement(i.rule) ? t('It does not meet the rules, and it is not known whether it is new') : t('It fails, and it is not known whether it is new')) : t('It could not be checked')
  }
}

// ── What could not be checked ─────────────────────────────────────────────────

/** Why nobody can tell, and what would be needed. */
export function unknownText(why: UnknownWhy | ClashUnknownWhy, w: Words): { why: string; need: string } {
  const say = (a: string, b = ''): { why: string; need: string } => ({ why: w.t(a), need: b && w.t(b) })
  switch (why) {
    case 'other-check': return say('The two versions were checked against different requirements.', 'Both have to be checked against the same ones.')
    case 'not-run': return say('This check could not finish in one of the versions.', 'Compare the versions again.')
    case 'list-cut': return say('There are too many of this kind to follow them one by one.', 'Settle the big groups first.')
    case 'no-findings': return say('The problems of the version before are not in this browser.', 'Open the backup of that version, or decide by looking at it.')
    case 'no-snapshot': return say('The elements of the two versions could not be compared.', 'The file of the version before is needed.')
    case 'not-recognised': return say('An element could not be recognised from one version to the other.', 'Look at it in the model and decide.')
    case 'repeated-id': return say('Several elements had the same identifier in one of the versions, and it is not known which one it is.', 'Every element needs its own identifier.')
    case 'not-asked': return say('The element is still here, but this check does not look at it any more.', 'It may have another class or other data. Look at it in the model and decide.')
    case 'field-gone': return say('The empty data was not filled in: the field is not there any more.', 'Ask if it was removed on purpose.')
    case 'says-nothing': return say('It was filled in with something that says nothing, like “-”.', 'Ask for the real name or value.')
    case 'other-model': return say('It does not look like the same model.')
    case 'side-not-measured': return say('One of the two could not be measured.', 'Both files have to be in this browser and fit in its memory.')
    case 'no-shape': return say('One of the two has no shape in one of the versions, so it cannot be measured.', 'Export it with its shape.')
    case 'side-missing': return say('One of the two disciplines was not there before.')
    case 'first-run': return say('It is the first time that clashes are looked for.')
    case 'other-tolerance': return say('The two searches did not measure with the same tolerance.', 'Look for clashes again.')
    case 'normal': return say('It still crosses, and it was counted as a normal crossing in one of the versions.', 'Look at it in the model and decide.')
    case 'apart': return say('The two models do not meet anywhere.', 'One of the two may be out of its place.')
    case 'model-moved': return say('One of the two models moved as a whole and the other did not go with it.', 'Ask which of the two is in its place, and look for clashes again.')
  }
}

/**
 * Of a clash that a new version brought: what became of the others and what changed for it to happen,
 * measured by the search. Without it the one who gets the issue reads that a wall crosses their pipes,
 * and not that it is the wall that moved. `why` alone, for who has the picture in front.
 */
export function behindIt(i: ReviewItem, input: ReviewInput, lang: string): { why: string; all: string } {
  const run = input.clashes; if (i.about !== 'cause' || !run?.affected?.length || run.elsewhere) return { why: '', all: '' }
  const mine = new Set((i.prints ?? []).flatMap((p) => (p.k === 'clash' ? [joinEnds(p.a.g, p.b.g)] : []))), c: Jt = (text, vars) => clashTabT(lang, text, vars)
  const said = run.affected.flatMap((x) => {
    const a = affectedBy(run, run.sides[x.d].deliveryId); if (!a || a.failed) return []
    const told = toldOf(run, a)
    return told.groups.filter(isClash).flatMap((g) => { const some = g.clashes.filter((_, k) => mine.has(joinEnds(g.items[k].x.g, g.items[k].e.g))); return some.length ? [affectedText(someOfGroup(told.run, g, some), c, clashT(lang))] : [] })
  }).slice(0, 3), why = [...new Set(said.map((x) => x.why).filter(Boolean))]
  // "It moved 20 cm" is said once, after all that it did.
  return { why: why.join(' '), all: [...said.map((x) => `${x.title}.`), ...why].join(' ') }
}

/** Many crossings with one element: whether that is common, before anybody decides. A slab with its pipes may only be missing its holes. */
export function maybeText(i: ReviewItem, input: ReviewInput, lang: string): string {
  const run = input.clashes, c = i.about === 'cause' && i.cause !== undefined && run ? run.causes[i.cause] : undefined
  return c?.kind === 'one-element' && i.size > 1 ? causeText(c, run!, clashT(lang)).why : ''
}

/** What goes in the issue. "Nobody has decided about it yet" is for who reviews: who has to fix it reads what happened and how much. */
export function forWhoGetsIt(i: ReviewItem, input: ReviewInput, lang: string): string {
  const w = wordsOf(lang), c = i.proof.kind === 'clash' ? input.clashes?.clashes[i.proof.clash] : undefined
  if (i.about === 'built') { const l = builtOfItem(i, input); return [whyNow(i, input, lang), ...l.slice(0, 20).map((x) => `${shortName(x.el.n) || w.t('Without a name')}: ${builtText(x, w)}`), l.length > 20 ? w.n('and {{n}} more/and {{n}} more', l.length - 20) : ''].filter(Boolean).join('\n') }
  const news = i.was ? whyNow(i, input, lang) : i.about !== 'cause' || !i.fresh ? '' : i.fresh < i.size ? `${w.n('{{n}} is new in {{label}}/{{n}} are new in {{label}}', i.fresh, { label: input.delivery.label })}.` : cameText(w, i, input.delivery.label)
  return [news, behindIt(i, input, lang).all, c?.depth !== undefined && `${i.size > 1 ? w.t('The deepest of them overlaps') : w.t('They overlap')} ${lengthText(c.depth, lang)}.`].filter(Boolean).join(' ')
}

/** It goes first: with other units, nothing measured in this version is true. */
export const scaleSentence = (times: number, w: Words): string => `${times < 1 ? w.t('The model is {{n}} times smaller than the version before.', { n: num(Math.round(1 / times), w.lang) }) : w.t('The model is {{n}} times bigger than the version before.', { n: num(Math.round(times), w.lang) })} ${w.t('One of the two files seems to have the wrong units, so clashes were not looked at.')}`

export interface Gap { /** What to do about it, when there is something. */ do?: 'search' | 'round' | 'seats'; /** Only of interest while a clash is being decided. */ clash?: true; text: string }
/** Everything that was not looked at. Empty only when all of it was: what `Checked.sure` says. */
export function gapsOf(c: Checked, run: ClashRun | null, project: Project, unread: number, lang: string): Gap[] {
  const w = wordsOf(lang), tr = clashT(lang), out: Gap[] = [], put = (text: string, act?: Gap['do'], clash?: true): void => { out.push({ text, ...(act ? { do: act } : {}), ...(clash ? { clash } : {}) }) }
  const all = run && { sides: [...run.sides, ...run.notChecked.map((x) => x.side)] }, name = (d: number): string => (all ? `${sideText(all, d, tr)} ${all.sides[d].label}` : '')
  if (c.scale) put(scaleSentence(c.scale, w))
  if (c.built?.unread) put(w.t('What is already built could not be read in this browser.'))
  if (c.built?.blind) put(w.n('It is not known if {{n}} built piece has changed: the version it was built with could not be compared./It is not known if {{n}} built pieces have changed: the version they were built with could not be compared.', c.built.blind))
  if (c.built?.lost) put(w.n('{{n}} built piece cannot be recognised in this version./{{n}} built pieces cannot be recognised in this version.', c.built.lost))
  if (c.problems.state === 'stale') put(w.t('This was compared with a version that is not the one before any more.'), 'round')
  if (c.problems.state === 'not-compared') put(w.t('The model was not compared with the version before, so what is new and what is not is not known.'), 'round')
  if (c.problems.unseen) put(w.n('{{n}} problem was counted and not kept: it cannot be shown./{{n}} problems were counted and not kept: they cannot be shown.', c.problems.unseen))
  if (c.problems.unknown) put(w.n('It is not known if {{n}} problem of the version before is still there./It is not known if {{n}} problems of the version before are still there.', c.problems.unknown))
  if (c.clashes.state === 'not-searched' && !c.scale && project.deliveries.length > 0) put(c.clashes.elsewhere ? w.t('One of the models has been put in another place since the clashes were looked for.') : inCompany(project.id) ? w.t('No search for clashes with this version is here yet.') : w.t('Nobody has looked for clashes with this version.'), 'search')
  if (c.clashes.state === 'out-of-date') put(w.t('Another discipline has a newer version than the one that was crossed.'), 'search')
  if (run) {
    run.notChecked.forEach((x, k) => put(w.t(x.why === 'no-file' ? 'The file of {{name}} is not in this browser, and it was not crossed.' : x.why === 'too-big' ? '{{name}} does not fit in this computer, and it was not crossed.' : x.why === 'units' ? '{{name}} is not of its real size, so it was not crossed: its unit of length is wrong.' : '{{name}} could not be read, and it was not crossed.', { name: name(run.sides.length + k) })))
    for (const s of run.steel ?? []) put(w.n('The reinforcement of {{name}} was not measured ({{n}}). The concrete around it was.', s.n, { name: name(s.d) }))
    for (const [a, b] of run.apart ?? []) put(w.t('{{a}} and {{b}} do not meet anywhere: that says nothing about their clashes.', { a: name(a), b: name(b) }))
    const loose = looseSides(run), list = (l: readonly number[]): string => listText(lang, l.map(name))
    if (loose.out.length) put([w.t('Out of their place, so their clashes are not worth anything: {{list}}.', { list: list(loose.out) }), c.clashes.out ? w.n('{{n}} group is not asked about until they are together./{{n}} groups are not asked about until they are together.', c.clashes.out) : ''].filter(Boolean).join(' '), 'seats')
    if (loose.unsure.length) put(w.t('Not known if they fit with the others, so their clashes still have to be confirmed: {{list}}.', { list: list(loose.unsure) }), 'seats', true)
    if (run.cut) put(w.t('There were too many clashes to keep them all.'))
  }
  if (c.waiting) put(w.n('{{n}} issue about clashes waits for a search./{{n}} issues about clashes wait for a search.', c.waiting), 'search')
  if (unread) put(w.n('{{n}} decision was written by a newer version of the app and does not count here./{{n}} decisions were written by a newer version of the app and do not count here.', unread))
  if (!out.length && !c.sure) put(w.t('Part of the list of problems did not fit, and it was cut.'))
  return out
}

/** What an IDS asks for, in words: it writes `one of [a, b]`, `matching /x/`, `≥ 2.2`. */
export function askedText(asked: string, w: Words): string {
  const one = /^one of \[(.*)\]$/.exec(asked)?.[1], like = /^matching \/(.*)\/$/.exec(asked)?.[1], as = /^"(.*)"$/.exec(asked)?.[1]
  return one ? w.t('one of these: {{list}}', { list: one }) : like ? w.t('something like {{pattern}}', { pattern: examplesOf(like)?.join(', ') ?? like }) : as ?? asked.replace(/ and /g, ' · ')
}
