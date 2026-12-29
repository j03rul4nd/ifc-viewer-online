// ─── Published rules ─────────────────────────────────────────────────────────
// "Is there already one for what I need?" One field to ask it, three filters,
// and one list: theirs first, then those of their country.

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { countryOf, findSources } from '../../../../lib/requirements/asks/find-sources'
import { ready, SOURCES, type Asked, type Source } from '../../../../lib/requirements/asks/sources'
import { filterSets, stateOf } from '../../../../lib/workspace/rules/team'
import { Dialog, inputClass } from '../../ui'
import { Find } from './SetsTab'
import { useR } from './rules-i18n'
import { latest, type RuleSet } from './rules-lib'
import { TOPIC_NAMES } from './topic-names'

const PAGE = 12

export default function SourcesDialog({ onOpen, onClose, busy, library, describe, onSet, first = {} }: { /** What was asked for in the address. */ first?: { country?: string; q?: string }; onOpen: (s: Source) => void; onClose: () => void; busy: boolean; library: RuleSet[]; describe: Parameters<typeof filterSets>[2]; onSet: (id: string) => void }) {
  const r = useR(), { i18n } = useTranslation(), lang = i18n.language
  const [q, setQ] = useState(first.q ?? ''), [country, setCountry] = useState(first.country ?? ''), [topic, setTopic] = useState<Asked | ''>(''), [only, setOnly] = useState<'' | 'here' | 'tender'>(''), [n, setN] = useState(PAGE)
  const where = useMemo(() => { try { const d = new Intl.DisplayNames([lang], { type: 'region' }); return (c: string): string => (c ? d.of(c) ?? c : r('International')) } catch { return (c: string): string => c || r('International') } }, [lang, r])
  const home = useMemo(() => countryOf(typeof navigator === 'undefined' ? [lang] : [...navigator.languages, lang]), [lang])
  const countries = useMemo(() => [...new Set(SOURCES.map((s) => s.country))].map((c) => ({ c: c || '-', name: where(c) })).sort((a, b) => (a.c === '-' ? 1 : b.c === '-' ? -1 : a.name.localeCompare(b.name, lang))), [where, lang])
  const topics = useMemo(() => [...new Set(SOURCES.flatMap((s) => s.asks))].map((t) => ({ t, name: r(TOPIC_NAMES[t]!) })).sort((a, b) => a.name.localeCompare(b.name, lang)), [r, lang])
  const list = useMemo(() => findSources(SOURCES, { q, country, topic, only }, (s) => `${where(s.country)} ${s.asks.map((t) => r(TOPIC_NAMES[t]!)).join(' ')} ${s.tender ? r('Of a real tender') : ''}`, home), [q, country, topic, only, home, where, r])
  // What their company wrote answers first, when they look for something.
  const own = useMemo(() => (q.trim() && !country && !topic && !only ? filterSets(library, { q }, describe).filter((s) => stateOf(s) !== 'withdrawn').slice(0, 3) : []), [q, country, topic, only, library, describe])
  const line = 'flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[var(--surface-2)]', pick = `${inputClass} !w-auto min-w-0 max-w-full flex-1 basis-[150px]`, box = 'rounded-[10px] border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden'
  const some = !!(q.trim() || country || topic || only)
  const text = (s: Source): JSX.Element => <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block text-[13.5px] font-medium"><bdi>{s.title}</bdi></span><span className="block text-[12.5px] text-[var(--text-dim)]">{[where(s.country), s.publisher, s.tender && r('Of a real tender'), /^\d{4}/.exec(s.date)?.[0]].filter(Boolean).join(' · ')}</span></span>
  const change = (f: () => void): void => { f(); setN(PAGE) }
  return (
    <Dialog title={r('Published rules')} onClose={onClose} size="lg">
      <div className="min-h-[56vh]">
      <div className="flex flex-wrap gap-2">
        <span className="flex min-w-0 basis-full"><Find value={q} onChange={(v) => change(() => setQ(v))} label={r('Search by country, client or what it asks')} /></span>
        <select aria-label={r('Country')} className={pick} value={country} onChange={(e) => change(() => setCountry(e.target.value))}><option value="">{r('Any country')}</option>{countries.map((c) => <option key={c.c} value={c.c}>{c.name}</option>)}</select>
        <select aria-label={r('What it asks')} className={pick} value={topic} onChange={(e) => change(() => setTopic(e.target.value as Asked | ''))}><option value="">{r('Anything it asks')}</option>{topics.map((t) => <option key={t.t} value={t.t}>{t.name}</option>)}</select>
        <select aria-label={r('Which ones')} className={pick} value={only} onChange={(e) => change(() => setOnly(e.target.value as typeof only))}><option value="">{r('All of them')}</option><option value="here">{r('Ready to use')}</option><option value="tender">{r('Of a real tender')}</option></select>
      </div>
      {own.length > 0 && <div className="mt-4"><h3 className="mb-2 text-[13px] font-semibold">{r('Yours')}</h3><ul className={box}>{own.map((s) => <li key={s.id}><button type="button" className={line} onClick={() => onSet(s.id)}><span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block text-[13.5px] font-medium">{s.name}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{r('{{n}} rules', { n: latest(s).rules.length })}</span></span><ChevronRight size={16} aria-hidden className="shrink-0 text-[var(--text-faint)]" /></button></li>)}</ul></div>}
      <p role="status" className="mb-2 mt-4 text-[12.5px] text-[var(--text-dim)]">{some ? list.length ? r('Found: {{n}}', { n: list.length }) : r('Nobody we know publishes that. Drop your client’s document instead: we read what it asks.') : r('Those ready to use open here. The others are on the page of who publishes them: download the file and drop it here.')}</p>
      {list.length > 0 && <ul className={box}>
        {list.slice(0, n).map((s) => <li key={s.id}>{ready(s)
          ? <button type="button" disabled={busy} onClick={() => onOpen(s)} className={line}>{text(s)}<span className="hidden shrink-0 text-[12px] font-medium text-[var(--ok)] sm:block">{r('Ready to use')}</span><ChevronRight size={16} aria-hidden className="shrink-0 text-[var(--text-faint)]" /></button>
          : <a href={s.url} target="_blank" rel="noopener noreferrer" className={line}>{text(s)}<span className="hidden shrink-0 text-[12px] text-[var(--text-faint)] sm:block">{s.gives === 'web' ? '' : s.gives}</span><ExternalLink size={14} aria-label={r('Opens in another tab')} className="shrink-0 text-[var(--text-faint)]" /></a>}</li>)}
      </ul>}
      {list.length > n && <button type="button" className="ws-press mt-2 min-h-[36px] text-[13px] underline underline-offset-2" onClick={() => setN(list.length)}>{r('See the other {{n}}', { n: list.length - n })}</button>}
      </div>
    </Dialog>
  )
}
