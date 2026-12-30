// What this person wants to hear, and whether the others see where they are.
import { useId, useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { Hears } from '../../../lib/cloud/together-api'
import { canNotify, notifies, setNotifies } from '../../../lib/workspace/live/notify'
import { isQuiet, serverNow, setHears, setHidden, setQuiet, useTogether } from '../../../lib/workspace/live/together'
import { useSharing } from '../../../lib/workspace/share/live'
import { wsLocale } from '../i18n'
import { inputClass, Quiet } from '../ui'
import { usePlace } from './bits'
import { useG } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
/** In a couple of hours, at an hour that is easy to say; and tomorrow when the day starts. */
const later = (): Date => { const d = new Date(serverNow() + 2 * 3600_000); d.setMinutes(0, 0, 0); return d }
const tomorrow = (): Date => { const d = new Date(serverNow() + 86_400_000); d.setHours(8, 0, 0, 0); return d }

export default function Hear({ onBack }: { onBack: () => void }) {
  const g = useG(), { how } = useTogether(), { list } = useSharing(), place = usePlace(), [told, setTold] = useState(notifies), [bad, setBad] = useState(''), hour = (d: Date): string => new Intl.DateTimeFormat(wsLocale(), { hour: '2-digit', minute: '2-digit' }).format(d), quiet = isQuiet(how), at = later()
  const say = (ok: Promise<boolean>): void => { setBad(''); void ok.then((fine) => { if (!fine) setBad(g('It was not saved. Try again when there is a connection.')) }) }
  return (
    <div data-testid="hear">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-2 py-1.5">
        <button type="button" onClick={onBack} aria-label={g('Back')} className={`grid h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><ArrowLeft aria-hidden size={17} /></button>
        <h2 className="text-[15px] font-semibold">{g('What I want to hear')}</h2>
      </div>
      <div className="space-y-4 px-4 py-3.5 text-[13px]">
        <section><h3 className="font-medium">{g('Not now')}</h3>
          {quiet ? <p className="mt-1.5 flex flex-wrap items-center gap-2">{g('Nothing until {{when}}. It will be here then.', { when: whenOf(how.quiet_until!) })}<Quiet onClick={() => say(setQuiet(null))}>{g('Hear it now')}</Quiet></p>
            : <div className="mt-1.5 flex flex-wrap gap-2"><Quiet onClick={() => say(setQuiet(at.toISOString()))}>{g('Until {{hour}}', { hour: hour(at) })}</Quiet><Quiet onClick={() => say(setQuiet(tomorrow().toISOString()))}>{g('Until tomorrow')}</Quiet></div>}</section>
        {!!list?.length && <section><h3 className="font-medium">{g('Of each project')}</h3>
          <ul className="mt-1 divide-y divide-[var(--border)]">{list.map((p) => <Of key={p.id} name={place(p.id) || p.name} value={how.projects[p.id] ?? 'mine'} onChange={(v) => say(setHears(p.id, v))} />)}</ul></section>}
        {(canNotify() || told) && <Check on={told} onChange={(v) => { setTold(v); void setNotifies(v).then((ok) => { if (!ok) { setTold(false); setBad(g('Your browser does not allow it.')) } }) }} text={g('Tell me on this computer')} more={g('Only while this page is open in some tab.')} />}
        <Check on={!how.hidden} onChange={(v) => say(setHidden(!v))} text={g('Others see where I am')} more={how.hidden ? g('Nobody sees you, and you do not see where the others are.') : g('Only now, and only people of your company. It is not kept.')} />
        {bad && <p role="alert" className="text-[13px] text-[var(--danger)]">{bad}</p>}
      </div>
    </div>
  )
}
const whenOf = (iso: string): string => { const d = new Date(iso), today = d.toDateString() === new Date().toDateString(); return new Intl.DateTimeFormat(wsLocale(), { ...(today ? {} : { weekday: 'long' as const }), hour: '2-digit', minute: '2-digit' }).format(d) }
function Of({ name, value, onChange }: { name: string; value: Hears; onChange: (v: Hears) => void }) {
  const g = useG(), id = useId()
  return <li className="flex items-center gap-3 py-1.5"><label htmlFor={id} className="min-w-0 flex-1 truncate">{name}</label>
    <select id={id} value={value} onChange={(e) => onChange(e.target.value as Hears)} className={`${inputClass} !w-auto max-w-[60%]`}><option value="mine">{g('Only what is for me')}</option><option value="all">{g('Everything')}</option><option value="none">{g('Nothing')}</option></select></li>
}
function Check({ on, onChange, text, more }: { on: boolean; onChange: (v: boolean) => void; text: string; more: ReactNode }) {
  return <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" /><span><span className="font-medium">{text}</span><span className="block text-[13px] text-[var(--text-dim)]">{more}</span></span></label>
}
