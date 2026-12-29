// Where the project is, when no model says it: one place, written or pressed on
// the map. It is asked once.

import { useMemo, useState } from 'react'
import { mapFrame, readWorld, type World } from '../../../../lib/evidence/world'
import type { Plan } from '../../../../lib/evidence/plan'
import { TextField } from '../../kit/Fields'
import HelpButton from '../../help/HelpButton'
import { Primary, Quiet } from '../../ui'
import PlanView from '../site/PlanView'
import { allowStreets, streetsAllowed } from '../site/streets-ok'
import { useO } from './strings'

const NOBODY: ReadonlySet<string> = new Set(), nothing = (): void => undefined, FAR = 6e6
const LAND: Plan = { v: 1, storey: { key: '', name: '', z: 0 }, cut: null, origin: [0, 0], lines: Float32Array.from([-FAR, -FAR, -FAR, -FAR, FAR, FAR, FAR, FAR]), of: new Uint16Array(2), elements: [{ g: '', n: '', c: '' }] }

export default function Where({ was, onSay, onModel, onLeave }: { was: World | null; onLeave: (() => void) | null; onSay: (at: World) => Promise<boolean>; /** There is a model: it can be put on the map. */ onModel: (() => void) | null }) {
  const { t } = useO(), [text, setText] = useState(was ? `${was.lat}, ${was.lon}` : ''), [bad, setBad] = useState(false), [streets, setStreets] = useState(streetsAllowed), [map, setMap] = useState(false), frame = useMemo(() => mapFrame(40, 5), [])
  const say = (): void => { const w = readWorld(text); if (!w) { setBad(true); return } void onSay(w) }
  return (
    <section data-testid="own-where" className="max-w-[640px]">
      <h2 className="text-[20px] font-semibold">{t('Where is the project?')}</h2>
      <p className="mt-1 text-[15px] text-[var(--text-dim)]">{onModel ? t('The place could not be known from its model. What you bring goes around that place. With the model on the map, it is drawn too.') : t('What you bring goes around that place.')}</p>
      <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); say() }}>
        <div data-help-host className="flex items-end gap-1.5"><TextField className="flex-1" label={t('Coordinates, or the link of a map')} value={text} onChange={(v) => { setText(v); setBad(false) }} placeholder="41.4036, 2.1744" /><span className="pb-2"><HelpButton id="place" name={t('Coordinates, or the link of a map')} /></span></div>
        {bad && <p role="alert" className="text-[13px] text-[var(--danger)]">{t('There is no place in that. Write it like this: 41.4036, 2.1744')}</p>}
        <div className="flex flex-wrap gap-2"><Primary type="submit" disabled={!text.trim()}>{t('It is here')}</Primary>{!map && <Quiet onClick={() => { allowStreets(); setStreets(true); setMap(true) }}>{t('Look for it on the map')}</Quiet>}{onModel && <Quiet onClick={onModel}>{t('Put the model on the map')}</Quiet>}{onLeave && <Quiet onClick={onLeave}>{t('Leave it')}</Quiet>}</div>
      </form>
      {map && streets && <div className="mt-4"><p className="mb-2 text-[13px] text-[var(--text-dim)]">{t('Get closer and press the place. Whoever gives the map sees which area you look at.')}</p>
        <PlanView plan={LAND} frame={frame} base={{ id: 'vt-standard', opacity: 1 }} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: [], loose: true, onPick: (p) => { const w = frame.toWorld(p); if (w) setText(`${w.lat.toFixed(5)}, ${w.lon.toFixed(5)}`) }, label: t('The map. The arrows move the point, with Shift little by little, and Enter leaves it.') }} className="h-[50dvh]" /></div>}
    </section>
  )
}
