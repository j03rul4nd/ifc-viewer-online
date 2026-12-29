// Which entry answers what somebody writes. The measure is in lib/workspace/help/match
// and the ways of asking in ./asks, next to it.

import type { SearchItem } from '../search/items'
import { fold } from '../search/fuzzy'
import { kindsAsked } from '../search/kinds'
import { asksOf } from '../../../lib/workspace/help/asks'
import { asksCost, asksTime, saysBroken } from '../../../lib/workspace/help/filler'
import { ask, wayOf, type Way as Said } from '../../../lib/workspace/help/match'
import type { SectionDef, SectionId } from '../registry'
import { toolsFor } from '../tools/list'
import { ENTRIES, type HelpEntry } from '../../../lib/workspace/help/entries'
import { isSiteOn } from '../../../lib/evidence/flag'
import { projT } from '../sections/projects/strings'
import { lastSeven, reportPath } from '../sections/round/send/period'
import { helpT } from '../../../lib/workspace/help/strings'
import { helpWords, type HelpWords } from './text'

/** Only what this person can open. */
export function entriesFor(visible: ReadonlyArray<{ id: SectionId }>, site = isSiteOn()): HelpEntry[] {
  const ids = new Set<string>(visible.map((s) => s.id)), tools = new Set(toolsFor(visible as readonly SectionDef[], site).map((t) => t.id))
  return ENTRIES.filter((e) => (e.id !== 'graphs' || site) && (e.tool ? tools.has(e.tool) : !e.section || ids.has(e.section)))
}

/** What it is, before how it is done, before what goes in one of its fields. */
const BEFORE = { word: 1.03, page: 1, field: 0.9 } as const
/** "What is a rule" asks for the word; "create a rule", for the page. */
const WHAT = /^[¿\s]*(what (is|are)|que (es|son)|qu.est.ce|was (ist|sind|bedeutet)|(che )?cos.? ?e|o que e|que significa)\b|とは|何ですか|什么是|是什么|คืออะไร/

/** "What is a BCF file": of the BCF. And a name of here says who, and not what. */
const FILE = /(?<![\p{L}\p{N}])(files?|archivos?|ficheros?|fitxers?|fichiers?|dateien|arquivos?|ficheiros?)(?![\p{L}\p{N}])|(?<=\p{L}{3})-?dateien?|-datei|(?<=[a-z]{3} ?)(ファイル|文件|ไฟล์)/giu
function plain(asked: string, names: readonly string[]): string {
  let q = WHAT.test(fold(asked)) ? asked.replace(FILE, ' ').replace(/\s+/g, ' ').trim() : asked
  for (const n of names) for (const w of [n, n.split(/\s+/)[0]]) if (w.length > 1) { const rest = ` ${q} `.replace(new RegExp(`([^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:['’]s?)?(?=[^\\p{L}])`, 'giu'), '$1 ').replace(/\s+/g, ' ').trim(); if (/\p{L}/u.test(rest)) q = rest }
  return q
}

const kept = new WeakMap<HelpWords, Map<string, Said[]>>()
/** The title, and the ways of asking: in the language of the page, and in English, that people of the trade mix in. */
function waysOf(e: HelpEntry, say: HelpWords): Said[] {
  const mine = kept.get(say) ?? new Map<string, Said[]>(); kept.set(say, mine)
  const had = mine.get(e.id); if (had) return had
  const asks = [...(asksOf(say.lang).get(e.id) ?? []), ...(say.lang === 'en' ? [] : asksOf('en').get(e.id) ?? [])]
  const l = [say.titleOf(e), ...(e.title ? [e.title] : []), e.id.replace(/-/g, ' '), ...asks].map((x) => wayOf(x, say.lang)); mine.set(e.id, l)
  return l
}
/** The ones that answer, the best first. Nothing when nothing does: a wrong answer is worse than none. */
export function findHelp(list: readonly HelpEntry[], say: HelpWords, asked: string, /** The people of here: "the hours of Luis" is of the hours. */ names: readonly string[] = []): HelpEntry[] {
  const query = plain(asked, names)
  if (!query.trim() || saysBroken(query) || asksTime(query)) return []
  const who = WHO.test(fold(query)) && !YOU.test(fold(query)) && query.length < 40 && !wayOf(query.replace(DENSE_WHO, ''), say.lang).words.length ? list.filter((e) => e.id === 'work') : []
  const found = who.length && DENSE_ASK.test(query) ? who : answers(list, say, query); if (found.length) return found
  // "Das Fenster ist kaputt": of a piece of the building, what is asked is the rest.
  const piece = kindsAsked(query, say.lang)
  return piece?.left ? answers(list.filter((e) => OF_A_PIECE.has(e.id)), say, piece.left, true) : who
}
/** What is done here with a piece. To delete a wall or to change a lamp is not. */
const OF_A_PIECE: ReadonlySet<string> = new Set(['issues', 'clashes', 'built', 'photos', 'documents', 'rules', 'quantities', 'files', 'load-bearing', 'no-kind', 'review', 'minutes'])
/** "Wer macht das", "chi deve fare questo": made only of words that say nothing by themselves. */
const DENSE_WHO = /[谁誰]|ใคร|が|を|これ|それ|あれ|この|その|这个|那个|这|那|来|去|要|该|做|やりますか|やります|やるの|やる|する|の|か|ต้อง|ทำ|อันนี้|นี้|นั้น|งาน|仕事|事|活|[?？]/g
/** "Quién eres" is not of the work. */
const YOU = /\b(are you|am i|eres|soy|sou|sois|es tu|etes|suis|bist|bin|sind sie|sei|sono io|es voce|e voce|ets)\b|あなた|你是|คุณ/
const WHO = /^[¿\s]*(?:who|quien|quienes|qui|wer|chi|quem)\b|[谁誰]|ใคร/
function answers(list: readonly HelpEntry[], say: HelpWords, query: string, rest = false): HelpEntry[] {
  const word = WHAT.test(fold(query)) ? 1.6 : BEFORE.word
  return ask(list.map((e) => ({ item: e, ways: waysOf(e, say), before: e.kind === 'word' ? word : BEFORE[e.kind] })), query, say.lang, rest).slice(0, 5)
}
/** Questions that are only a text, with the same measure. */
export const findText = <T,>(list: readonly T[], textOf: (x: T) => string, query: string, lang: string): T[] => (saysBroken(query) ? [] : ask(list.map((x) => ({ item: x, ways: [wayOf(textOf(x), lang)], before: 1 })), query, lang))

/** The paper that goes out on Fridays is inside each project: it is found by its name too. */
export const reportItems = (projects: ReadonlyArray<{ id: string; name: string; archived?: boolean; deliveries: readonly unknown[] }>, lang: string, /** The one that is open goes first. */ open = location.pathname.split('/projects/')[1]?.split('/')[0]): SearchItem[] => projects.filter((p) => !p.archived).sort((a, b) => Number(b.id === open) - Number(a.id === open)).map((p) => ({ key: `report:${p.id}`, kind: 'action' as const, label: projT(lang, 'Report of the week'), hint: p.name, keywords: [projT(lang, 'Report for the client')], target: { type: 'path' as const, path: reportPath(p.id, lastSeven()) }, later: true }))

/** The same, in Ctrl K: a question has its answer there, and it opens the page Help at that entry. */
export function helpAnswers(visible: ReadonlyArray<{ id: SectionId }>, lang: string, names: readonly string[] = []): (query: string) => SearchItem[] {
  const say = helpWords(lang), list = entriesFor(visible).filter((e) => !e.id.startsWith('tool-'))
  return (q) => findHelp(list, say, q, names).slice(0, 4).map((e) => ({ key: `about:${e.id}`, kind: 'help', label: say.titleOf(e), hint: say.lineOf(e), target: { type: 'path', path: e.direct && e.to ? e.to : `support?about=${e.id}` } }))
}
export interface Way { label: string; /** A person answers: 'contact' is to report what does not work. */ ask?: 'question' | 'contact'; path?: string }
/** Nothing answers: that is said, with one way out, or with the two things that it can be. */
export function noAnswer(q: string, lang: string): { said: string; ways: Way[] } {
  const t = (text: string): string => helpT(lang, text, { q: q.length > 60 ? `${q.slice(0, 60)}…` : q }), person: Way = { label: t('Ask us, and a person answers'), ask: 'question' }
  if (saysBroken(q)) return { said: t('This has to work, and a person has to look at it.'), ways: [{ label: t('Tell us what does not work'), ask: 'contact' }] }
  if (asksCost(q)) return { said: t('“{{q}}” can be one of two things:'), ways: [{ label: t('What this app costs'), path: 'billing' }, { label: t('What the changes in the model cost'), path: 'support?about=price' }] }
  return { said: t('There is no answer for “{{q}}” here.'), ways: [person] }
}
const ASKING = /^(how|what|why|where|who|when|which|can|do|does|is|are|como|que|por|donde|quien|cuando|cual|cuanto|cuanta|cuantos|cuantas|puedo|se|com|on|qui|quan|quin|quant|quants|quantes|puc|comment|quel|quelle|qu|ou|quand|combien|est|puis|wie|was|wo|wer|wann|warum|kann|come|che|cosa|dove|chi|quando|quanto|quanti|quante|posso|o|onde|quem|qual|quantos|quantas)$/
const DENSE_ASK = /どうやって|どのように|どうすれば|方法|とは|ですか|ますか|したい|たい$|怎么|如何|怎样|什么|哪里|谁|吗|我要|อย่างไร|ยังไง|วิธี|อะไร|ที่ไหน|ใคร|ไหม|ฉันจะ/
/** Somebody is asking, and not looking for a name: then the answer goes first. */
export const isQuestion = (q: string): boolean => { const t = q.trim(); if (/[?？¿]/.test(t)) return true; const l = fold(t).split(/[\s'’]+/); return l.length > 2 && ASKING.test(l[0]) || DENSE_ASK.test(t) }
