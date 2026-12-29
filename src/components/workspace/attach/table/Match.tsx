// How many rows are in the model, and by which column that is known.

import type { Look } from '../../../../lib/workspace/tables/desk'
import type { Fit } from '../../../../lib/workspace/tables/find'
import type { By } from '../../../../lib/workspace/tables/types'
import { Quiet } from '../../ui'
import { dim, tap } from './parts'
import type { Words } from './strings'

export const byName = ({ t }: Pick<Words, 't'>, by: By): string => (by === 'guid' ? t('identifier') : by === 'tag' ? t('mark') : by === 'name' ? t('name') : by === 'storey' ? t('level') : t('room or zone'))
function byText({ t }: Words, { by, name }: Fit): string {
  switch (by) {
    case 'guid': return t('By the column “{{name}}”, that has the identifier of each element.', { name })
    case 'tag': return t('By the column “{{name}}”, that has the mark of each element.', { name })
    case 'name': return t('By the column “{{name}}”, that has the name of each element.', { name })
    case 'storey': return t('By the column “{{name}}”, that has the level.', { name })
    default: return t('By the column “{{name}}”, that has the room or the zone.', { name })
  }
}
const big = 'text-[17px] font-semibold leading-snug [overflow-wrap:anywhere]'

/** `chosen`: a person has said which column, so two that fit as well are not asked about. */
export function Match({ look, words, joined, chosen, reading, onChoose }: { look: Look; /** The model of these rows is being read just now. */ reading?: boolean; words: Words; joined: boolean; chosen: boolean; onChoose: (f: Fit) => void }) {
  const { t, many, num } = words, { joined: j, key, tie, fits } = look
  if (!look.rows.length) return <p className={big}>{t('The table has nothing written.')}</p>
  if (!look.elements && !j) return <p role="status" className={dim}>{reading ? t('The pieces of the model are being read. In a moment they are here.') : t('There is no model in this browser to look for these rows in.')}</p>
  if (!j || !key) return <p className={big}>{t('No column of this sheet names elements of the model.')}</p>
  if (tie && !chosen) return (
    <>
      <p className="text-[15px] font-medium leading-snug max-w-[56ch]">{t('Two columns fit as well, and they do not say the same elements. Which one names the element of each row?')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{[fits[0], tie].map((f) => <Quiet key={`${f.column}|${f.by}`} className={`${tap} max-w-full`} onClick={() => onChoose(f)}><span className="truncate">{f.name} · {byName(words, f.by)}</span></Quiet>)}</div>
    </>
  )
  return (
    <>
      {joined && <p className="mb-0.5 text-[13px] font-medium text-[var(--ok)]">{t('Joined with the model')}</p>}
      <p className={big}>{many('{{found}} of {{n}} row is in the model/{{found}} of {{n}} rows are in the model', j.rows, { found: num(j.matched) })}</p>
      <p className={`mt-0.5 ${dim}`}>{byText(words, key)}</p>
      {look.little && <p className="mt-1 text-[13.5px] max-w-[60ch]">{t('Less than half are found. It may be a table of another model, or of another version.')}</p>}
    </>
  )
}
