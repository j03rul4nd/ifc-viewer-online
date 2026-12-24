// The same way in as dropping a file, for the keyboard and for who prefers a button.

import { useRef } from 'react'
import { Primary, Quiet } from '../../ui'
import { session } from './session'
import { useR } from './strings'

export default function NewVersion({ into, quiet }: { into?: string; /** Something else in the screen is more urgent. */ quiet?: boolean }) {
  const r = useR(), input = useRef<HTMLInputElement>(null), Button = quiet ? Quiet : Primary
  return (
    <>
      {/* Where the buttons do not fit in a line, the main one goes first. */}
      <Button className={`!h-[44px] sm:!h-[34px] ${quiet ? '' : 'order-first sm:order-none'}`} onClick={() => input.current?.click()}>{r('New version')}</Button>
      <input ref={input} type="file" accept=".ifc" multiple hidden data-testid="round-file" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) session.take(files, { into }) }} />
    </>
  )
}
