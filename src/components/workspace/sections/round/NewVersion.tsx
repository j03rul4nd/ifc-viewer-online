// The same way in as dropping a file, for the keyboard and for who prefers a button.

import { useRef } from 'react'
import { Primary, Quiet } from '../../ui'
import { session } from './session'
import { useR } from './strings'
import { useW } from '../../clean/strings'
import { ACCEPT, bring } from '../../attach/heap/bring'

export default function NewVersion({ into, quiet, mine }: { into?: string; /** There is only the example yet: it is not a version of it, it is theirs. */ mine?: boolean; /** Something else in the screen is more urgent. */ quiet?: boolean }) {
  const r = useR(), w = useW(), input = useRef<HTMLInputElement>(null), Button = quiet ? Quiet : Primary
  return (
    <>
      {/* Where the buttons do not fit in a line, the main one goes first. */}
      <Button className={`!h-[44px] sm:!h-[34px] ${quiet ? '' : 'order-first sm:order-none'}`} data-do="bring" onClick={() => input.current?.click()}>{mine ? w('Bring your building') : r('New version')}</Button>
      <input ref={input} type="file" accept={into ? ACCEPT : '.ifc'} multiple hidden data-testid="round-file" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; const take = (l: File[]): void => session.take(l, { into }); if (files.length) { if (into) bring({ plain: files, entries: [] }, into, take); else take(files) } }} />
    </>
  )
}
