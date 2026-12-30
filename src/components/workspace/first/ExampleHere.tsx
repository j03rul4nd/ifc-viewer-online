// "This is how it looks when there is something": the place itself, full with the
// example, under the first step with what is one's own. One press anywhere on it
// and one is inside, in this same place.

import { Suspense, useEffect, useState } from 'react'
import { useProjects } from '../../../lib/workspace/projects/store'
import { isSiteOn } from '../../../lib/evidence/flag'
import { useK } from '../../covers/strings'
import { page } from '../page'
import { startExample, stopExample, takingFiles, useExampleRun } from '../sections/round/example-run'
import { useR } from '../sections/round/strings'
import { Quiet } from '../ui'
import type { Place } from './Places'
import { useP } from './strings'

const Places = page(() => import('./Places'))
/** Only while nobody has opened it, and with the example that has all this in it. */
export const useNoExample = (): boolean => { const l = useProjects(); return isSiteOn() && !l.some((p) => p.example) }

export default function ExampleHere({ place, className = 'mt-10' }: { place: Place; className?: string }) {
  const r = useR(), p = useP(), k = useK(), none = useNoExample(), run = useExampleRun(), working = run.state === 'working', busy = takingFiles(), [long, setLong] = useState(false)
  // It is here in a second. Without the network it is made here, and then somebody waits.
  useEffect(() => { if (!working) { setLong(false); return } const t = setTimeout(() => setLong(true), 2500); return () => clearTimeout(t) }, [working])
  if (!none && !working) return null
  const go = (): void => { if (!busy && !working) void startExample(r, place) }
  return (
    <section data-testid="example-here" data-f-whole aria-label={k('Example')} className={`relative max-w-[920px] ${busy ? '' : 'cursor-pointer'} ${className}`} onClick={go}>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        <p className="flex-1 basis-[180px] text-[15px] font-medium">{run.state === 'failed' ? <span role="alert" className="text-[var(--danger)]">{r('The example could not be made. Nothing was saved.')}</span>
          : !working ? p('This is how it looks with a building in it.') : long ? `${r('Checking and comparing the two versions of the example…')} ${Math.round(run.pct)} %` : p('Opening the example…')}</p>
        {working
          ? <Quiet className="!h-[44px] sm:!h-[34px]" onClick={stopExample}>{r('Stop')}</Quiet>
          : <Quiet className="!h-[44px] sm:!h-[34px] !text-[var(--text)]" disabled={busy} onClick={go}>{r('See the example')}</Quiet>}
      </div>
      <Suspense fallback={<div className="min-h-[320px]" />}><Places place={place} /></Suspense>
    </section>
  )
}
