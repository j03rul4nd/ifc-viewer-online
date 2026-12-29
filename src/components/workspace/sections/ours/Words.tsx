// What the company calls each thing: once, and it is said so everywhere. The
// sentence under it is a real one, so that a wrong plural is seen here.

import { useEffect, useMemo, useState } from 'react'
import { alike, bringTurner, guess, wordKey, wordsOf } from '../../../../lib/workspace/theirs/my-words'
import { GENDERS, ONE_FORM, TERMS, type Term, type Word, type Words as All } from '../../../../lib/workspace/theirs/terms'
import type { Turner } from '../../../../lib/workspace/theirs/turn'
import { oursT, useTh } from '../../theirs/strings'
import { useTheirs } from '../../theirs/use'
import { inputClass, Quiet } from '../../ui'
import type { Saved } from './save'

/** A sentence of the workspace with each one, to be read in the words of the company. */
const SEEN: Record<string, string> = { issue: 'No open issues', task: 'New task', project: 'All the projects', version: 'The last version', delivery: 'Open the delivery', model: 'Open the model', photo: 'The new photos', drawing: 'The drawings of the project', level: 'All the levels', element: 'The chosen elements', discipline: 'Every discipline', clash: 'No new clashes', rule: 'Another rule', visit: 'The last visit', minutes: 'The minutes of the meeting', report: 'The report is ready', client: 'For the client', option: 'Another option', document: 'The document is ready', meeting: 'The last meeting' }
export const oursOne = (t: Term, lang: string): readonly [string, string] => { const n = t.said[lang]?.[0] ?? t.said.en![0]!; return [n[0], n[1]] }
export const cap = (s: string, lang: string): string => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1)

export default function Words({ saved }: { saved: Saved }) {
  const { t, lang } = useTh(), c = useTheirs(), l = lang.slice(0, 2), words = useMemo(() => wordsOf(c), [c]), mine = TERMS.filter((x) => words[x.id]?.[l]), others = [...new Set(Object.values(words).flatMap((w) => Object.keys(w)))].filter((x) => x !== l)
  return (
    <div data-testid="ours-words">
      <p className="max-w-[62ch] text-[13px] text-[var(--text-dim)]">{t('Write how you call it and it says so everywhere: menu, titles, buttons, reports and what is exported. The help keeps our name too.')}</p>
      {others.length > 0 && <p className="mt-2 max-w-[62ch] text-[13px] text-[var(--text-dim)]">{t('These are for this language. In the others it says what was written there.')}</p>}
      <ul className="k-plain mt-3">{TERMS.map((x) => <One key={`${x.id}${l}`} term={x} words={words} lang={l} saved={saved} />)}</ul>
      {mine.length > 0 && <Quiet className="mt-3" onClick={() => saved.save(Object.fromEntries(mine.map((x) => [wordKey(x.id, l), null])), t('All with our words.'))}>{t('All with our words')}</Quiet>}
    </div>
  )
}

/** The several, or how it is spoken of, is not the one we would have said: it is not said again when the word changes. */
const byHand = (lang: string, w?: Word): boolean => { if (!w) return false; const g = guess(lang, w.one); return w.more !== g.more || w.g !== g.g }
function One({ term, words, lang, saved }: { term: Term; words: All; lang: string; saved: Saved }) {
  const { t } = useTh(), [one, more] = oursOne(term, lang), has = words[term.id]?.[lang], [d, setD] = useState<Word | null>(has ?? null), [own, setOwn] = useState(byHand(lang, has)), genders = GENDERS[lang], twice = d ? alike(words, lang, term.id, d.one) : null, other = TERMS.find((x) => x.id === twice), name = cap(one, lang)
  useEffect(() => { setD(has ?? null); setOwn(byHand(lang, has)) }, [has?.one, has?.more, has?.g]) // eslint-disable-line react-hooks/exhaustive-deps
  const type = (s: string): void => { if (!s) { setD({ one: '', more: '', g: '' }); return } const g = guess(lang, s); setD({ one: s, more: own && d?.one ? d.more : g.more, g: own && d?.g ? d.g : g.g }) }
  // Kept on leaving the line and not on each letter: half a word is not a word.
  const keep = (w: Word | null): void => { const next = w?.one.trim() ? w : null, same = JSON.stringify(next) === JSON.stringify(has ?? null); if (!same) saved.save({ [wordKey(term.id, lang)]: next }, next ? t('“{{ours}}” is “{{theirs}}” now.', { ours: name, theirs: next.one.trim() }) : t('“{{ours}}” is as it was.', { ours: name })) }
  return (
    <li className="grid gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[150px_minmax(0,1fr)] items-start" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) keep(d) }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); keep(d) } }}>
      <span className="text-[15px] sm:pt-1.5 [overflow-wrap:anywhere]">{name}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label={t('How you call “{{name}}”', { name })} value={d?.one ?? ''} maxLength={40} placeholder={one} onChange={(e) => type(e.target.value)} className={`${inputClass} !w-auto min-w-[120px] flex-1 sm:!w-[170px] sm:flex-none`} />
          {!!d?.one && !ONE_FORM.has(lang) && <input aria-label={t('Several of “{{name}}”', { name })} value={d.more} maxLength={40} placeholder={more} onChange={(e) => { setOwn(true); setD({ ...d, more: e.target.value }) }} className={`${inputClass} !w-auto min-w-[120px] flex-1 sm:!w-[170px] sm:flex-none`} />}
          {!!d?.one && genders && <select aria-label={t('How it is spoken of')} value={d.g} onChange={(e) => { setOwn(true); setD({ ...d, g: e.target.value as Word['g'] }) }} className={`${inputClass} !w-auto`}>{genders.map((g) => <option key={g} value={g}>{(lang === 'de' ? { m: 'der', f: 'die', n: 'das' } : { m: `${t('masculine')}`, f: `${t('feminine')}`, n: '' })[g as 'm' | 'f' | 'n']}</option>)}</select>}
          {has && <Quiet onClick={() => { setD(null); setOwn(false); keep(null) }}>{t('Ours')}</Quiet>}
        </div>
        {!!d?.one.trim() && <Said term={term} word={d} lang={lang} />}
        {other && <p role="status" className="mt-1 text-[12px] text-[var(--warn)]">{t('“{{word}}” is also what is said of “{{other}}”. The two would be called the same.', { word: d!.one.trim(), other: oursOne(other, lang)[0] })}</p>}
      </div>
    </li>
  )
}

/** A real sentence, turned as it will be. */
export function Said({ term, word, lang }: { term: Term; word: Word; lang: string }) {
  const { t } = useTh(), [turner, setTurner] = useState<Turner | null>(null), cells = useTheirs(), all = useMemo(() => wordsOf(cells), [cells])
  useEffect(() => { let on = true; void bringTurner().then((t) => { if (on && t) setTurner(() => t) }); return () => { on = false } }, [])
  const text = SEEN[term.id]!, said = useMemo(() => (turner ? turner({ ...all, [term.id]: { [lang]: { ...word, more: word.more || word.one } } })(lang, text, oursT(lang, text)) : ''), [turner, word, term, lang, text, all])
  return <p className="mt-1 min-h-[18px] text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{said && t('It will say: {{text}}', { text: said })}</p>
}
