import { describe, expect, it } from 'vitest'
import { shelfOf, deskIn } from './desk.kit'
import { read, type Around, type Reading } from './read'
import { TRAP_TABLE } from './traps-fixture'
import { UNSEEN_TABLE } from './unseen-fixture'
import { NOW, PEOPLE, PROJECTS, TABLE, THINGS} from './sentences-fixture'

const KEYS = THINGS.trim().split('\n').map((l) => l.split(' | ')[0])
const desk = () => deskIn(shelfOf(THINGS, 'Julia'), { me: 'Julia', today: '2026-12-27', people: PEOPLE, projects: PROJECTS })
const w = desk().world(), short = new Map(w.entries.map((e) => [e.key, `${'issue' in e.of ? 'i' : 't'}${e.n}`])), at = (e: { key: string }): string => short.get(e.key)!
const around = (lang: string): Around => ({ world: w, lang, today: '2026-12-27', now: NOW })
export function said(r: Reading | null): string {
  if (!r || r.is === 'find') return 'search'
  if (r.is === 'go') return `go ${r.act} ${Object.values(r.input).join(' ')}`.trim()
  if (r.is === 'open') return ['open', r.act, ...r.things.map(at)].join(' ')
  if (r.is === 'no') return ['no', r.why, ...(r.why === 'already' && r.thing ? [at(r.thing)] : []), ...(r.why === 'none' && r.said ? [r.said] : [])].join(' ')
  if (r.is === 'ask') return ['ask', r.about, ...r.options.flatMap((o) => (o.is === 'who' ? [`@${o.fresh ? o.who : w.name(o.who)}`] : o.is === 'thing' ? [at(o.e)] : o.is === 'day' ? [o.day] : []))].join(' ')
  const c = r.change ?? {}, also = r.also.map((x) => `+${at(x.e)} ${x.day}`)
  if (r.act === 'make') return ['do make', r.input.kind, `"${c.title}"`, ...(c.who ?? []).map((x) => `@${w.name(x)}`), c.due].filter(Boolean).join(' ')
  const act = r.act === 'set_day' ? 'day' : r.act
  return ['do', act, ...r.things.map(at), ...(c.who ?? []).map((x) => `@${w.name(x)}`), r.act === 'comment' && `"${c.text}"`, ...(c.labels ?? []).map((l) => `#${l}`), c.due, ...also].filter(Boolean).join(' ')
}
interface Line { lang: string; line: string; must: string }
const verdict = ({ lang, line, must }: Line): { got: string; how: 'right' | 'asked' | 'refused' | 'wrong' } => { const got = said(read(line, around(lang))); return { got, how: must.split('|').includes(got) ? 'right' : got.startsWith('ask') ? 'asked' : /^(?:no|search|open|go)/.test(got) ? 'refused' : 'wrong' } }

const count = (l: Line[]): Record<string, number> => l.reduce<Record<string, number>>((n, x) => { const h = verdict(x).how; n[h] = (n[h] ?? 0) + 1; return n }, {})

describe('sixty sentences', () => {
  it('are sixty, and of all the acts', () => { expect(TABLE).toHaveLength(60); expect(KEYS).toHaveLength(12) })
  it.each(TABLE)('$lang: $line', (l) => { expect(verdict(l).got).toBe(l.must) })
  it('none does another thing than what was said', () => { expect(count(TABLE)).toEqual({ right: 60 }) })
})
describe('the ones that try to mislead it', () => {
  it.each(TRAP_TABLE)('$lang: $line', (l) => { const { got } = verdict(l); expect(l.must.split('|'), got).toContain(got) })
})
describe('the ones that it had not seen', () => {
  it.each(UNSEEN_TABLE)('$lang: $line', (l) => { const { got } = verdict(l); expect(l.must.split('|'), got).toContain(got) })
})
