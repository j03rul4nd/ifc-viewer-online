import { Quiet } from '../../ui'
import { useTh } from '../../theirs/strings'
import type { Saved } from './save'

/** What was just kept, and the way back. `float`: in sight wherever the page is. */
export default function Told({ said, float }: { said: Saved['said']; float?: boolean }) {
  const { t } = useTh()
  return <div aria-live="polite" className={float ? 'sticky bottom-[calc(72px+env(safe-area-inset-bottom))] md:bottom-4 z-[5] w-fit max-w-full' : 'min-h-[34px]'}>{said && <div role={said.bad ? 'alert' : 'status'} className={`flex flex-wrap items-center gap-2 text-[13px] ${float ? 'rounded-[12px] bg-[var(--surface)] px-4 py-2 shadow-[var(--float,0_8px_28px_rgba(0,0,0,.24))]' : ''}`}><span className={`min-w-0 [overflow-wrap:anywhere] ${said.bad ? 'text-[var(--danger)]' : ''}`}>{said.text}</span>{said.undo && <Quiet onClick={said.undo}>{t('Undo')}</Quiet>}</div>}</div>
}
