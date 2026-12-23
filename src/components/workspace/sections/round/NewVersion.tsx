// The same way in as dropping a file, for the keyboard and for who prefers a button.

import { useRef } from 'react'
import { Primary } from '../../ui'
import { session } from './session'
import { useR } from './strings'

export default function NewVersion({ into }: { into?: string }) {
  const r = useR(), input = useRef<HTMLInputElement>(null)
  return (
    <>
      <Primary onClick={() => input.current?.click()}>{r('New version')}</Primary>
      <input ref={input} type="file" accept=".ifc" multiple hidden data-testid="round-file" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) session.take(files, { into }) }} />
    </>
  )
}
