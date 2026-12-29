// A small task is not a form: what it needs to be given to somebody comes when
// it is asked for.

import { useY } from './strings'

export default function AskGive({ onAsk }: { onAsk: () => void }) {
  const y = useY()
  return <div><button type="button" onClick={onAsk} className="mt-5 min-h-[44px] sm:min-h-[28px] text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{y('Prepare it for somebody else or for Claude')}</button></div>
}
