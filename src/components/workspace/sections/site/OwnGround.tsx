// A map of one's own: why an address does not work, and its key again in a
// browser that does not have it. It comes in by the door of ../own.

import { useState } from 'react'
import { keepKeys, keysOf, type NoGround, type OwnGround as Own } from '../../../../lib/evidence/own-ground'
import { inputClass, Quiet } from '../../ui'
import { useS } from './strings'

const size = '!h-[44px] sm:!h-[34px]'
export function noGroundText(t: ReturnType<typeof useS>['t'], why: NoGround): string {
  switch (why) {
    case 'not-a-map': return t('This is not the address of a map we can read. It can be one of tiles with {z}, {x} and {y}, a WMTS, a WMS or an ArcGIS service.')
    case 'not-https': return t('This address starts with http, and a browser only lets a page use https. Ask for the https one.')
    case 'offline': return t('There is no connection, so it cannot be tried now.')
    case 'silent': return t('That server does not answer, or it answers with a fault of its own.')
    case 'not-from-a-web': return t('That map works, but its server does not let web pages read it. Whoever runs it can allow it.')
    case 'unclear': return t('That server answers, but the browser does not let us see what it says. The key may be missing or wrong, the address may not be right, or it may not let web pages use its map.')
    case 'key': return t('That server asks for a key, or does not accept this one.')
    case 'other-crs': return t('That map only comes in other coordinates. It has to be in web Mercator, EPSG:3857.')
    case 'not-here': return t('It works, but it has nothing at the place of this project.')
    default: return t('That server answers, but not with a picture of a map.')
  }
}

/** Its key again, in a browser that does not have it. */
export function KeyAgain({ ground, onDone }: { ground: Own; onDone: () => void }) {
  const { t } = useS(), n = keysOf(ground.url), [keys, setKeys] = useState<string[]>(() => Array<string>(n).fill('')), [bad, setBad] = useState(false)
  return (
    <form className="mt-1 mb-2 pl-[26px] text-[13px]" onSubmit={(e) => { e.preventDefault(); if (keepKeys(ground.url, keys.map((k) => k.trim()))) onDone(); else setBad(true) }}>
      <p className="leading-snug text-[var(--text-dim)]">{t('Its key is not in this browser: keys do not travel with the project.')}</p>
      {keys.map((k, i) => <input key={i} type="password" autoComplete="off" value={k} onChange={(e) => setKeys(keys.map((x, j) => (j === i ? e.target.value : x)))} aria-label={n > 1 ? t('Key {{n}}', { n: i + 1 }) : t('Key')} placeholder={n > 1 ? t('Key {{n}}', { n: i + 1 }) : t('Key')} className={`${inputClass} mt-1.5 w-full`} />)}
      {bad && <p role="alert" className="mt-1 text-[var(--danger)]">{t('This browser could not keep the key.')}</p>}
      <Quiet type="submit" className={`mt-1.5 ${size}`} disabled={keys.some((k) => !k.trim())}>{t('Use this key')}</Quiet>
    </form>
  )
}
