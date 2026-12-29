// What the drop area of a project says when dropping there makes a round.

import { useR } from './strings'

/** `first`: the project has no version yet, and there is nothing to compare with. */
export default function DropText({ first }: { first: boolean }) {
  const r = useR()
  return <><span className="block text-[13.5px] font-medium">{first ? r('Drop your IFC files or choose them') : r('Drop the new version or choose it')}</span><span className="block text-[12px] text-[var(--text-dim)]">{first ? r('Several at once if you like: one for each discipline. They are checked here and do not leave this browser.') : r('You will see what is new, what is still the same and what was fixed.')}</span></>
}
