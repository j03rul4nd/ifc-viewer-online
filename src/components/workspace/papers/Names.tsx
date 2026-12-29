// "Put the names in order": what each one is called now and what it would be
// called, before anything changes. The ones whose paper says too little stay.

import { useMemo, useState } from 'react'
import { properNames, type Item } from '../../../lib/workspace/papers/items'
import { sayPaper } from '../../../lib/workspace/papers/order'
import { Tick } from '../kit/Bits'
import { Dialog, fmtInt, Primary, Quiet } from '../ui'
import type { Acts } from './acts'
import { useY } from './strings'

export default function Names({ list, all, acts, onClose }: { list: readonly Item[]; all: readonly Item[]; acts: Acts; onClose: () => void }) {
  const y = useY(), plan = useMemo(() => properNames(list, all), [list, all]), [off, setOff] = useState<ReadonlySet<string>>(new Set()), [busy, setBusy] = useState(false), go = plan.filter((x) => !off.has(x.i.id)), stay = list.length - plan.length
  return (
    <Dialog size="lg" title={y('Put the names in order')} onClose={onClose} footer={<><Quiet onClick={onClose}>{y('Cancel')}</Quiet><Primary disabled={!go.length || busy} onClick={() => { setBusy(true); void acts.tell(go.flatMap((x) => sayPaper([x.i.id], { name: x.to })), go.length === 1 ? y('Its name is now {{name}}.', { name: go[0].to }) : y('{{n}} names changed.', { n: fmtInt(go.length) })).then((ok) => { setBusy(false); if (ok) onClose() }) }}>{go.length ? y('Change {{n}} names', { n: fmtInt(go.length) }) : y('Nothing to change')}</Primary></>}>
      <p className="text-[13px] text-[var(--text-dim)]">{y('From its date, its supplier and its number. The name of the file that came is kept, and this can be undone.')}</p>
      {stay > 0 && <p className="mt-1 text-[13px]" data-testid="names-stay">{y('{{n}} stay as they are: they already are in order, or their paper does not say enough.', { n: fmtInt(stay) })}</p>}
      <ul className="k-rows m-0 mt-3 list-none p-0">{plan.map(({ i, to }) => <li key={i.id}><Tick checked={!off.has(i.id)} onChange={(on) => setOff((o) => { const n = new Set(o); if (on) n.delete(i.id); else n.add(i.id); return n })} why={i.name}><span className="font-medium">{to}</span></Tick></li>)}</ul>
    </Dialog>
  )
}
