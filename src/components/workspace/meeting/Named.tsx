import type { ReactNode } from 'react'

/** Whose meeting it is. With nobody to talk about yet there is no bigger title, and this is the one of the page. */
export const Named = ({ title, children }: { title: boolean; children: ReactNode }): JSX.Element => (title ? <h1 className="text-[20px] leading-[26px] font-semibold tracking-[-0.015em] text-[var(--text)] min-w-0 truncate">{children}</h1> : <span className="min-w-0 truncate">{children}</span>)
