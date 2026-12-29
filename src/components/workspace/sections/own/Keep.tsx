// What was found, on the map already, and one press to keep it. What it is
// called and whose it is can be put right; the rest is said.

import { useState } from 'react'
import { TextField } from '../../kit/Fields'
import { Tick } from '../../kit/Bits'
import { fmtInt, inputClass, Primary, Quiet } from '../../ui'
import { howFar, systemText } from './say'
import { useO } from './strings'
import type { Trial } from './trial'

export default function Keep({ trial, onSystem, onKeep, onPress, onLeave }: { trial: Trial; /** Another system for its numbers. */ onSystem: (at: number) => void; onKeep: (name: string, rest: boolean) => Promise<boolean>; /** Its place is wrong: points. */ onPress: () => void; onLeave: () => void }) {
  const w = useO(), { t, many, lang } = w, [name, setName] = useState(trial.name), [rest, setRest] = useState(false), [busy, setBusy] = useState(false), g = trial.as === 'drawing' ? trial.seat.guesses[trial.at] : null
  const dim = 'text-[13px] leading-snug text-[var(--text-dim)]'
  return (
    <form data-testid="own-keep" className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); if (busy) return; setBusy(true); void onKeep(name.trim() || trial.name, rest).then((ok) => { if (!ok) setBusy(false) }) }}>
      <div role="status" className="grid gap-1.5">
        {trial.as === 'map' && <p className="text-[15px]">{trial.clear ? t('It is on the map. What is under it can be seen through it.') : t('It is on the map. It covers what is under it, so it will be the ground.')}</p>}
        {trial.as === 'land' && <p className="text-[15px]">{many('{{n}} thing is on the map./{{n}} things are on the map.', trial.n, { n: fmtInt(trial.n) })}{trial.more && ` ${t('The server had more than it gave.')}`}</p>}
        {g && trial.as === 'drawing' && <>
          <p className="text-[15px]">{trial.seat.said ? t('It says where it goes. Its middle is {{far}} from the project.', { far: howFar(g.km, lang) }) : t('It brings its place. Its middle is {{far}} from the project.', { far: howFar(g.km, lang) })}</p>
          <p className={dim}>{trial.seat.said ? t('Its numbers are in {{system}}.', { system: systemText(g.code, w) }) : g.code === 'EPSG:4326' ? t('Its numbers are degrees.') : t('Its file does not say in which system its numbers are. They were read in {{system}}, the usual one here.', { system: systemText(g.code, w) })}</p>
          {trial.seat.guesses.length > 1 && <label className="block text-[12px] text-[var(--text-dim)]">{t('If it is some metres off, read them in')}<select data-testid="own-system" value={trial.at} onChange={(e) => onSystem(Number(e.target.value))} className={`${inputClass} mt-1`}>{trial.seat.guesses.map((x, i) => <option key={x.code} value={i}>{systemText(x.code, w)}</option>)}</select></label>}
          {trial.look.less && <p className={dim}>{t('It has parts from outside, or that are not a drawing. They are left out.')}</p>}
        </>}
      </div>
      <TextField label={t('Name')} value={name} onChange={setName} maxLength={80} />
      {trial.as === 'map' && <Tick checked={rest} onChange={setRest}>{t('Use it in my other projects too')}</Tick>}
      {trial.as === 'map' && trial.keyed && <p className={dim}>{t('Its key stays in this browser. It does not go in copies or in links.')}</p>}
      <div className="flex flex-wrap gap-2"><Primary type="submit" busy={busy && t('Saving…')}>{t('Keep it')}</Primary>{trial.as === 'drawing' && <Quiet onClick={onPress}>{t('Press its points')}</Quiet>}<Quiet onClick={onLeave}>{t('Leave it')}</Quiet></div>
    </form>
  )
}
