// ─── /unsubscribe/#t=… ───────────────────────────────────────────────────────
// Where the link in every client e-mail leads. No account: the token is the
// key, and it stays in the hash so it never reaches a server log. It asks for
// one click, because mail scanners open links on their own.

import { useMemo, useState } from 'react'
import { Primary } from '../../ui'
import { unsubscribeByLink } from '../../../../lib/cloud/paid-client'
import { useMx } from './strings'

export function unsubscribeToken(hash: string): string {
  return /(?:^#|&)t=(uns_[a-z2-9]{32})(?:&|$)/.exec(hash)?.[1] ?? ''
}

export default function UnsubscribePage() {
  const { mx } = useMx()
  const token = useMemo(() => (typeof window === 'undefined' ? '' : unsubscribeToken(window.location.hash)), [])
  const [state, setState] = useState<'ask' | 'busy' | 'done' | 'failed'>('ask')
  const leave = async () => { setState('busy'); setState((await unsubscribeByLink(token)).ok ? 'done' : 'failed') }
  return (
    <main className="min-h-full flex items-center justify-center bg-[var(--bg)] text-[var(--text)] px-5 py-12">
      <div className="w-full max-w-[440px]">
        {!token ? (
          <>
            <h1 className="text-[22px] font-semibold">{mx('This link is not complete')}</h1>
            <p className="mt-2 text-[14px] text-[var(--text-dim)]">{mx('Open it again from the e-mail, or reply to it and ask to be removed.')}</p>
          </>
        ) : state === 'done' ? (
          <div role="status">
            <h1 className="text-[22px] font-semibold">{mx('You are unsubscribed')}</h1>
            <p className="mt-2 text-[14px] text-[var(--text-dim)]">{mx('You will get no more updates from this sender.')}</p>
          </div>
        ) : (
          <>
            <h1 className="text-[22px] font-semibold">{mx('Stop these e-mails?')}</h1>
            <p className="mt-2 mb-5 text-[14px] text-[var(--text-dim)]">{mx('You will get no more project updates from this sender.')}</p>
            <Primary disabled={state === 'busy'} onClick={() => void leave()}>{mx('Unsubscribe')}</Primary>
            {state === 'failed' && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{mx('It did not work. Try again in a moment, or reply to the e-mail and ask to be removed.')}</p>}
          </>
        )}
      </div>
    </main>
  )
}
