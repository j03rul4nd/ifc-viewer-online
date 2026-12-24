// What could not be done, said where the person is looking: on a phone the end
// of a form or of a long list is out of sight, and a button that seems to do
// nothing is pressed again.

import { useEffect, useRef, type ReactNode } from 'react'

export default function Failed({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  const at = useRef<HTMLParagraphElement>(null)
  useEffect(() => { at.current?.scrollIntoView?.({ block: 'nearest' }) }, [children])
  return <p ref={at} id={id} role="alert" className={`scroll-mt-[60px] scroll-mb-[80px] sm:scroll-mb-4 leading-relaxed text-[var(--danger)] [overflow-wrap:anywhere] ${className}`}>{children}</p>
}
