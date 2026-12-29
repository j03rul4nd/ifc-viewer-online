// What the windows that decide about an option share: who and why, the options
// that go aside with a tick, and why it could not be done.

import { useState, type ReactNode } from 'react'
import { Field, inputClass } from '../../../ui'
import { draft, keepDraft } from '../../../../../lib/workspace/keep/draft'
import { MAX_DELIVERIES, type Project } from '../../../../../lib/workspace/projects/model'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import type { Back, NoChoice } from '../../../../../lib/workspace/round/choose'
import { PersonField, useLacks, usePerson } from '../../issues/shared'
import { useR, type Rt } from '../strings'
import { laneOf } from './lanes'
import { useO, type Ot } from './strings'
import { nameText } from './words'

export const big = '!h-[44px] sm:!h-[36px]'

/** The name is the one they gave elsewhere, and is kept for the next time. The reason is what somebody will look for in a year: what is written of it stays until it is said or cancelled (`done`). */
export function useDecision(projectId: string, stream: string, /** Nothing changes: no version is made, and there are no minutes of one. */ keeps = false): { by: string; why: string; press: (go: () => void) => void; done: () => void; fields: ReactNode } {
  // The reason is of who wrote it: left in a closed window, nobody else finds it as if it were theirs.
  const o = useO(), key = (who: string): string => `decide:${projectId}|${stream}|${personKey(who)}`, [me, setMe] = usePerson(), [why, set] = useState(() => draft<string>(key(me)) ?? ''), [mine, setMine] = useState(false), { lacks, press } = useLacks(true, !me.trim())
  const setWhy = (s: string): void => { set(s); setMine(true); keepDraft(key(me), s) }
  // Written now, it goes with them while they put their name; found there, it stays with who left it.
  const rename = (who: string): void => { if (mine) { keepDraft(key(me), null); keepDraft(key(who), why) } else set(draft<string>(key(who)) ?? ''); setMe(who) }
  return { by: me.trim(), why: why.trim(), press, done: () => keepDraft(key(me), null), fields: <div className="space-y-4"><PersonField me={me} setMe={rename} lacks={lacks[0]} /><Field label={keeps ? o('Why (optional): it goes in the report of the project') : o('Why (optional): it goes in the minutes')}><input className={inputClass} value={why} maxLength={300} onChange={(e) => setWhy(e.target.value)} /></Field></div> }
}

/** Which options are put away: all that has to happen is seen before the yes. */
export function Aside({ project, streams, picked, onPick, disabled }: { project: Project; streams: readonly string[]; picked: ReadonlySet<string>; onPick: (s: ReadonlySet<string>) => void; disabled?: boolean }) {
  const r = useR(), o = useO()
  if (!streams.length) return null
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="text-[14px] font-medium">{o('Which options are put away?')}</legend>
      {streams.map((s) => {
        const who = laneOf(project, s).line?.who?.trim()
        return <label key={s} className="flex items-start gap-3 min-h-[44px] sm:min-h-[34px] py-[11px] sm:py-1.5 text-[14px] cursor-pointer"><input type="checkbox" className="mt-[3px] w-4 h-4 shrink-0 accent-[var(--accent)]" checked={picked.has(s)} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(s); else n.delete(s); onPick(n) }} /><span className="min-w-0 [overflow-wrap:anywhere]">{[nameText(r, project, s), who].filter(Boolean).join(' · ')}</span></label>
      })}
      <p className="text-[12.5px] text-[var(--text-dim)]">{o('They keep their files, and can be studied again.')}</p>
    </fieldset>
  )
}

export function refused(o: Ot, why: Exclude<NoChoice, 'stopped'> | 'failed'): string {
  switch (why) {
    case 'moved': return o('Something arrived meanwhile. Read again what will happen.')
    case 'ended': return o('Somebody already decided about this option, here or in another tab.')
    case 'gone': return o('This option is not here any more.')
    case 'no-room': return o('Not saved: this browser has no space left.')
    case 'full': return o('This project already has {{n}} versions, the most it can have. Delete one to be able to choose.', { n: MAX_DELIVERIES })
    case 'no-file': return o('The rules of the project have changed, and the file is not in this browser to check it again. Drop the same file and choose it then.')
    default: return o('It could not be checked. Nothing was saved.')
  }
}
/** Why a version cannot stop being the current one. */
export function heldText(o: Ot, r: Rt, why: Exclude<Back, { ok: true }>['why']): string {
  switch (why) {
    case 'only': return o('It is the only version: without it there would be no current one.')
    case 'published': return o('It is published.')
    case 'option': return o('Another option was made from it.')
    case 'issues': return o('Issues were opened or changed since it arrived.')
    case 'decided': return o('Something was decided in its review.')
    case 'built': return o('Something was said to be built on it.')
    case 'asked': return o('Somebody was asked to look at it.')
    case 'tied': return o('A photo, a document or a view speaks of it.')
    case 'sent': return o('Somebody was told about it.')
    case 'unknown': return o('This browser does not let us read what was done with it.')
    case 'no-room': return r('Not saved: this browser has no space left.')
    case 'not-last': return o('A newer version arrived after it.')
    case 'gone': return o('It is not here any more.')
  }
}
