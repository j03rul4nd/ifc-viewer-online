// A score over 100 is kept as 100: it is said while it is written, and not found out later.

import { useW } from '../../clean/strings'
import { useRoundOn } from '../round/on'

export default function TooHigh({ value }: { value: string | number }) {
  const w = useW(), round = useRoundOn()
  return round && Number(value) > 100 ? <span role="status" className="block mt-1 text-[13px] text-[var(--text)]">{w('The highest is 100: 100 will be kept.')}</span> : null
}
