// The model came after the drawings. Two things are asked, one after the other:
// to lay the drawing again on the model, and whether what was put on it goes along.

import type { Carried } from '../../../../lib/evidence/carry'
import type { Over } from '../../../../lib/evidence/types'
import { wsLocale } from '../../i18n'
import { Primary, Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { useS } from './strings'

const box = 'mb-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px]', tap = '!h-[44px] sm:!h-[34px]'

export function LayAgainAsk({ o, onLay, onRight }: { o: Over; onLay: () => void; onRight: () => void }) {
  const { t } = useS()
  return (
    <div role="group" data-testid="site-lay-again" className={box}>
      <p className="leading-snug">{t('{{name}} was laid when there was no model, so it may not fall where the model is.', { name: o.name })}</p>
      <div className="mt-2.5 flex flex-wrap gap-2"><Primary className={tap} onClick={onLay}>{t('Lay it on the model')}</Primary><Quiet className={tap} onClick={onRight}>{t('It is in its place')}</Quiet></div>
    </div>
  )
}

export default function CarryAsk({ o, x, onAnswer }: { o: Over; x: Carried; onAnswer: (yes: boolean) => void }) {
  const { t, many } = useS(), { photos, zones, joins, walks } = x.n
  const list = [...(photos ? [many('{{n}} photo/{{n}} photos', photos)] : []), ...(zones ? [many('{{n}} zone/{{n}} zones', zones)] : []), ...(joins ? [many('{{n}} stair or lift/{{n}} stairs or lifts', joins)] : []), ...(walks ? [many('{{n}} walk/{{n}} walks', walks)] : [])]
  return (
    <div role="group" data-testid="site-carry" className={box}>
      <p className="leading-snug">{t('Put on {{name}} before there was a model: {{list}}. They are still where the drawing was.', { name: o.name, list: listText(wsLocale(), list) })}</p>
      <div className="mt-2.5 flex flex-wrap gap-2"><Primary className={tap} onClick={() => onAnswer(true)}>{t('Take them with the drawing')}</Primary><Quiet className={tap} onClick={() => onAnswer(false)}>{t('Leave them there')}</Quiet></div>
    </div>
  )
}
