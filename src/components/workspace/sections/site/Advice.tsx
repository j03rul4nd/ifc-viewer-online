// What to do before recording a 360 walk: most walks that cannot be used were
// recorded badly, and nobody can mend them afterwards. It goes to the phone of
// who records, as a message.

import { useState } from 'react'
import { Dialog, Primary, Quiet } from '../../ui'
import { bringWalkExample, WALK_EXAMPLE } from '../../../../lib/evidence/walk-example'
import { openWorkspace } from '../MyChecklist'
import { sitePath } from './path'
import { useS } from './strings'

const LINK = 'min-h-[44px] sm:min-h-[28px] text-left text-[14px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

export default function Advice({ className = '', example = false }: { className?: string; /** There is no walk here yet: one of ours can be tried. */ example?: boolean }) {
  const { t } = useS(), [open, setOpen] = useState(false), [said, setSaid] = useState(''), [step, setStep] = useState<'' | 'busy' | 'no-net' | 'not-kept'>('')
  const tryIt = async (): Promise<void> => {
    if (step === 'busy') return
    setStep('busy'); const no = await bringWalkExample(t('Example: a made-up station'))
    if (no) setStep(no); else openWorkspace(`${sitePath(WALK_EXAMPLE.project)}?${new URLSearchParams(WALK_EXAMPLE.at)}`)
  }
  const tips: Array<[string, string]> = [
    [t('One video for each level, of less than 10 minutes'), t('If something goes wrong, only one is repeated.')],
    [t('Stand still for 3 seconds at the beginning and at the end'), t('At a place that is easy to find on the plan: a door, a stair or a column.')],
    [t('Walk slowly, and slower at the doors'), t('There the light changes, and the picture comes out blurred.')],
    [t('In small rooms, go in and stand still for 3 seconds'), t('That is the picture you will look for later.')],
    [t('Turn the corners in a curve, and do not go back over the same way'), t('The way is easier to draw, and each picture falls in its place.')],
    [t('Tell the people who are working there'), t('A 360 camera records everybody around. Before you share it, you can cover them.')],
    [t('When you finish, export it as a 360 video in MP4'), t('The original of many cameras is two round pictures that are not joined yet, and it does not open here.')],
  ]
  const title = t('Before you record in 360'), text = [title, ...tips.map(([a, b], i) => `${i + 1}. ${a}. ${b}`)].join('\n')
  const share = async (): Promise<void> => {
    try { if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return } await navigator.clipboard.writeText(text); setSaid(t('Copied. Send it to whoever records.')) }
    catch (e) { if ((e as Error)?.name !== 'AbortError') setSaid(t('It could not be copied. Select the text and copy it.')) }
  }
  return (
    <>
      <button type="button" onClick={() => { setSaid(''); setOpen(true) }} className={`${LINK} ${className}`}>{title}</button>
      {example && <><span aria-hidden className="hidden sm:inline mx-2 text-[var(--text-dim)]">·</span><br className="sm:hidden" /><button type="button" data-testid="walk-example" aria-disabled={step === 'busy'} onClick={() => void tryIt()} className={`${LINK} ${className}`}>{step === 'busy' ? t('Bringing the example…') : t('See an example of a 360 walk')}</button>
        <span role="status" className="block text-[13.5px] text-[var(--text-dim)]">{step === 'no-net' ? t('The example did not arrive. Check the network and press again.') : step === 'not-kept' ? t('This browser could not keep the example, and nothing changed.') : ''}</span></>}
      {open && <Dialog title={title} onClose={() => setOpen(false)} footer={<><span role="status" className="mr-auto self-center text-[13.5px] text-[var(--text-dim)]">{said}</span><Quiet onClick={() => setOpen(false)}>{t('Close')}</Quiet><Primary onClick={() => void share()}>{t('Send it to the phone')}</Primary></>}>
        <ol data-testid="site-advice" className="grid gap-3.5">{tips.map(([a, b], i) => <li key={a} className="grid grid-cols-[1.4em_1fr] text-[15px] leading-relaxed"><span aria-hidden className="tabular-nums text-[var(--text-dim)]">{i + 1}.</span><span><span className="font-medium">{a}</span><span className="block text-[14px] text-[var(--text-dim)]">{b}</span></span></li>)}</ol>
      </Dialog>}
    </>
  )
}
