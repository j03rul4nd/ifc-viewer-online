// ─── Pages that arrive on their own ───────────────────────────────────────────
// Every page of the workspace is a file apart. React keeps the first failure of
// a lazy one for ever, so leaving a page in a tunnel broke the whole app until it
// was reloaded, with what was half written. Here a page that does not arrive says
// so in its own place and can be asked for again; and the ones of a project are
// brought ahead while there is network, so in the basement they are already here.

import { createElement, forwardRef, lazy, useEffect, useState, type ComponentType } from 'react'
import { useTx } from './i18n'
import { Quiet } from './ui'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = ComponentType<any>
type Load<C extends Any> = () => Promise<{ default: C }>

/** The words of Chrome, Firefox, Safari and Vite for a file of the app that did not arrive. Anything else is a fault of ours, and is not hidden. */
export const didNotArrive = (e: unknown): boolean => /dynamically imported module|importing a module script failed|unable to preload css/i.test(e instanceof Error ? e.message : String(e))

const ahead = new Set<() => Promise<unknown>>()

/** Parts that are not a page, and are needed by one with no network. */
export const alsoAhead = (...l: Array<() => Promise<unknown>>): void => { for (const f of l) ahead.add(f) }

/** Like `lazy`. `later`: too heavy, or too seldom used, to be brought before it is asked for. */
export function page<C extends Any>(load: Load<C>, later = false): C {
  const subs = new Set<() => void>()
  let tries = 0
  const make = (): Any => lazy<Any>(() => load().catch((e: unknown) => { if (didNotArrive(e)) return { default: Away }; throw e }))
  let now = make()
  const again = (): void => { tries++; now = make(); for (const f of [...subs]) f() }
  // With a ref, that a viewer has and this has nothing to give to: only so that nobody complains.
  const Away = forwardRef<unknown, object>(function Away() { return <NotHere again={again} tried={tries > 0} /> }) as unknown as Any
  if (!later) ahead.add(load)
  // What holds a viewer asks it for pictures: its ref goes through.
  const Page = forwardRef<unknown, object>(function Page(props, ref) {
    const [, turn] = useState(0)
    useEffect(() => { const f = (): void => turn((n) => n + 1); subs.add(f); return () => { subs.delete(f) } }, [])
    return createElement(now, ref ? { ...props, ref } : props)
  })
  return Page as unknown as C
}

/** Said where the page would be. It tries by itself when the network comes back. */
function NotHere({ again, tried }: { again: () => void; tried: boolean }) {
  const tx = useTx()
  useEffect(() => { addEventListener('online', again); return () => removeEventListener('online', again) }, [again])
  return (
    <div role="alert" data-testid="ws-not-here" className="max-w-[62ch] py-3 text-[14.5px]">
      <p>{tx('This part has not arrived: there may be no network. What you saved is still in this browser.')}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={again}>{tx('Try again')}</Quiet>
        {/* After a new version of the app its old files are gone, and asking again does not bring them. */}
        {tried && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => location.reload()}>{tx('Reload the page')}</Quiet>}</div>
    </div>
  )
}

/** Brings the pages one at a time, with nothing else to do. Not when the person saves data. Each one adds the ones it has inside. */
export function bringAhead(rest = (f: () => void): void => { if (typeof requestIdleCallback === 'function') requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 300) }): () => void {
  let off = false
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return () => undefined
  const list = ahead.values()
  const next = (): void => {
    if (off) return
    const n = list.next(); if (n.done) return
    n.value().catch(() => undefined).then(() => rest(next))
  }
  rest(next)
  return () => { off = true }
}
