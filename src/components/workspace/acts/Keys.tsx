// All the keys and all that can be written in the search, in one place. Made of
// the same lists that the screens and the search use (lib/workspace/acts).

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KEYS, type KeyId, type Where } from '../../../lib/workspace/acts/keys'
import { begin, type Begun } from '../../../lib/workspace/acts/say-it'
import { setSingleKeys, singleKeys } from '../../../lib/workspace/single-keys'
import { Tick } from '../kit/Bits'
import { Dialog } from '../ui'
import { useY, type Yt } from './strings'

const says = (y: Yt): Record<KeyId, string> => ({ search: y('Search, or say what to do'), link: y('Copy the link of what is open'), keys: y('These shortcuts'), move: y('Move among the results'), do: y('Open it, or do what the line says'), menu: y('What can be done with it'), back: y('Close, or go back'), new: y('Write a new one'), next: y('The next one'), before: y('The one before'), filter: y('Filter the list'), undo: y('Undo the last thing'), again: y('Do it again'), answers: y('The answers, in their order'), seen: y('The next one'), left: y('The one before'), takeBack: y('Undo the last thing'), all: y('See them all'), view: y('Keep this view') })
const places = (y: Yt): Array<[Where, string]> => [['everywhere', y('Everywhere')], ['box', y('In the search box')], ['work', y('In Work')], ['review', y('When reviewing a version')], ['scene', y('In a scene')]]
const mac = (): boolean => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
const Cap = ({ children }: { children: string }): JSX.Element => <kbd className="inline-grid place-items-center min-w-[28px] h-[28px] px-1.5 rounded-[6px] border border-[var(--border-control)] bg-[var(--surface-2)] text-[12px] font-sans">{children}</kbd>

export default function Keys({ onClose }: { onClose: () => void }) {
  const y = useY(), { i18n } = useTranslation(), lang = i18n.language || 'en', [on, set] = useState(singleKeys), text = says(y), mod = mac() ? '⌘' : 'Ctrl', off = (p: ReadonlyArray<readonly string[]>): boolean => !on && p.every((k) => k.length === 1 && k[0].length === 1 && /[A-Z0-9?/]/.test(k[0]))
  const written: Array<[Begun, string]> = [['finish', ''], ['give', y('Rosa')], ['day', y('Friday')], ['comment', y('ready to send')], ['label', 'EI60'], ['urgent', ''], ['reopen', '']]
  return (
    <Dialog title={y('Shortcuts')} onClose={onClose} size="lg">
      <div className="mb-4"><Tick checked={on} onChange={(v) => { setSingleKeys(v); set(v) }}>{y('Use the shortcuts of one letter')}</Tick><p className="mt-1 text-[13px] text-[var(--text-dim)]">{y('While you write, no letter does anything else.')}</p></div>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
        {places(y).map(([where, name]) => <section key={where}><h3 className="mb-2 text-[13px] font-medium">{name}</h3>
          <dl className="m-0 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-[13px]">
            {KEYS.filter((k) => k.where === where).map((k) => <div key={k.id} className={`contents ${off(k.press) ? 'text-[var(--text-faint)]' : ''}`}><dt className="flex flex-wrap gap-1 min-w-[84px]">{(k.id === 'again' ? k.press.slice(0, 1) : k.press).map((p) => <span key={p.join()} className="inline-flex gap-0.5">{p.map((c) => <Cap key={c}>{c === 'mod' ? mod : c}</Cap>)}</span>)}</dt><dd className="m-0 min-w-0">{text[k.id]}</dd></div>)}
          </dl></section>)}
        <section className="sm:col-span-2" data-testid="written"><h3 className="mb-1 text-[13px] font-medium">{y('What can be written in the search box')}</h3><p className="mb-2 text-[13px] text-[var(--text-dim)]">{y('With the number or the name of the task. You see what will be done before it is done.')}</p>
          <ul className="m-0 p-0 list-none grid sm:grid-cols-2 gap-x-8 gap-y-1.5 text-[13px]">{[...written.map(([what, rest]) => begin(what, { n: 12, issue: false }, lang, rest).text), y('door plans for Friday Rosa')].map((t) => <li key={t} className="[overflow-wrap:anywhere]">{t}</li>)}</ul></section>
      </div>
    </Dialog>
  )
}
