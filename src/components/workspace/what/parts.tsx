// What every card is made of, whatever it is of.

import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { mentionsIn, type About } from '../../../lib/workspace/what/about'
import { Quiet } from '../ui'

type Element = Extract<About, { kind: 'element' }>
export interface In { onMore: (a: About) => void; go: (path: string) => void; away: boolean; onSee: (of: Element) => void; onStory: (of: Element) => void }

export const link = 'text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] min-h-[44px] sm:min-h-0 [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export const dim = 'text-[var(--text-dim)]'

export const Part = ({ title, children: c }: { title: string; children: ReactNode }) => <section className="mt-3"><h3 className="text-[12.5px] font-medium text-[var(--text-dim)]">{title}</h3><div className="mt-0.5 text-[13.5px]">{c}</div></section>
export const More = ({ of, i, children: c }: { of: About; i: Pick<In, 'onMore'>; children: ReactNode }) => <button type="button" className={link} onClick={() => i.onMore(of)}>{c}</button>
/** A sentence of the card with the person it names ready to be pressed. */
export const told = (text: string, who: string, i: Pick<In, 'onMore'>): ReactNode => mentionsIn(text, [[who, { kind: 'person', who }]]).map((b, n) => <Fragment key={n}>{typeof b === 'string' ? b : <More of={b.of} i={i}>{b.text}</More>}</Fragment>)
export const Steps = ({ children: l }: { children: ReactNode[] }) => <span className="flex flex-wrap items-center gap-x-1">{l.filter(Boolean).map((x, n, all) => <span key={n} className="inline-flex items-center gap-x-1 min-w-0">{x}{n < all.length - 1 && <ChevronRight aria-hidden size={13} className="shrink-0 text-[var(--text-faint)]" />}</span>)}</span>
export const Actions = ({ children: c }: { children: ReactNode }) => <p className="mt-3.5 flex flex-wrap gap-2">{c}</p>
export const Go = ({ i, path, children: c }: { i: In; path: string; children: ReactNode }) => <Quiet onClick={() => i.go(path)}>{c}{i.away && <ExternalLink aria-hidden size={13} />}</Quiet>
export const Picture = ({ children: c }: { children: ReactNode }) => <div data-cover-card className="mb-2.5 empty:hidden">{c}</div>

/** Read once for what is shown now. */
export function useRead<T>(key: string, read: () => Promise<T>): T | null {
  const [got, set] = useState<{ key: string; v: T } | null>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key says what is read
  useEffect(() => { let live = true; void read().then((v) => { if (live) set({ key, v }) }).catch(() => undefined); return () => { live = false } }, [key])
  return got?.key === key ? got.v : null
}
