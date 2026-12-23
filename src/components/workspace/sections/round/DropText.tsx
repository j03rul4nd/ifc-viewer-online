// What the drop area of a project says when dropping there makes a round.

import { useR } from './strings'

export default function DropText() {
  const r = useR()
  return <><span className="block text-[13.5px] font-medium">{r('Drop the new version or choose it')}</span><span className="block text-[12px] text-[var(--text-dim)]">{r('You will see what is new, what is still the same and what was fixed.')}</span></>
}
