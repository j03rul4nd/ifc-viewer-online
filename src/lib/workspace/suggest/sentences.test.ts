import { expect, it } from 'vitest'
import { PEOPLE, PROJECTS, TABLE } from './sentences-fixture'
import { understand, type Part } from './understand'

const people = PEOPLE.map((name) => ({ id: name === 'Julia' ? 'm1' : name, name, initials: 'X' })), projects = PROJECTS.map((name) => ({ id: name, name }))
const said = (p: Part): string => (p.kind === 'who' ? `@${p.who === 'm1' ? 'Julia' : p.who}` : p.kind === 'day' ? `${p.start ? `${p.start}..` : ''}${p.day}` : p.kind === 'project' ? `>${p.project}` : p.kind === 'hours' ? `${p.hours}h` : p.kind === 'every' ? `${p.every}${p.day ? ` ${p.day}` : ''}` : p.kind === 'label' ? `#${p.label}` : 'high')
const answer = (line: string, lang: string): string => { const u = understand(line, { people, projects, locale: lang, now: new Date(2026, 11, 27, 10) }); return [u.title, ...[...u.parts.map(said), ...u.asks.map((p) => `?${said(p)}`), ...u.notes.map((n) => `!${n.said}`), ...(u.newcomer ? [`+${u.newcomer}`] : [])].sort()].join(' | ') }
it.each(TABLE)('$lang: $line', ({ lang, line, answer: right }) => { const [title, ...rest] = right.split(' | '); expect(answer(line, lang)).toBe([title, ...rest.sort()].join(' | ')) })
it('has enough of each language', () => { for (const [l, n] of Object.entries({ es: 25, ca: 8, en: 8, fr: 8, de: 8, it: 8, pt: 8, ja: 8, zh: 8, th: 8 })) expect(TABLE.filter((r) => r.lang === l).length, l).toBeGreaterThanOrEqual(n) })
