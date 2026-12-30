// Where the issue points to outside: what its BCF brought written.

import { useEffect, useState } from 'react'
import { addressesIn, type Address } from '../../../../lib/workspace/bcf/addresses'
import { useB } from './bcf-strings'

export default function Addresses({ guid }: { guid: string }) {
  const { b } = useB(), [l, setL] = useState<Address[]>([])
  useEffect(() => { let on = true; void import('../../../../lib/workspace/bcf/store').then((m) => m.rowsOf([guid])).then((r) => { if (on) setL(addressesIn(r?.rows.get(guid)?.kept)) }).catch(() => undefined); return () => { on = false } }, [guid])
  return !l.length ? null : (
    <div data-testid="issue-addresses" className="mt-2 text-[13px]">
      <p className="text-[var(--text-dim)]">{b('Addresses that came with it')}</p>
      <ul className="m-0 p-0 list-none">{l.map((x) => <li key={x.to} className="py-0.5 [overflow-wrap:anywhere]">{x.text && <span>{x.text} · </span>}{x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline underline-offset-2">{x.to}</a> : x.to}</li>)}</ul>
    </div>
  )
}
