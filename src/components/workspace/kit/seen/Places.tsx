// The ways into a project, each one with a piece of what is inside: its last
// photos, the faces of what is open, the first page of a paper. The one that
// moved last goes first; one that is empty is a grey word at the end.

import type { ReactNode } from 'react'

export interface Place {
  id: string; name: string
  /** What is inside, in a few words, and the figure in them: what opens has that many. */ says?: string; figure?: number
  /** A piece of it. Without one it is only a word. */ piece?: ReactNode
  /** ISO of the last thing that moved in it. */ at?: string
  onOpen?: () => void
  /** Something of it that leads somewhere else: the ones that are late. */ more?: ReactNode
  /** Instead of a button of ours. */ own?: ReactNode
  testId?: string
}
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export const PIECE = 'h-[56px]'

export default function Places({ list, label, testId = 'places' }: { list: readonly Place[]; label: string; testId?: string }) {
  const full = list.filter((p) => p.piece).sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '')), bare = list.filter((p) => !p.piece)
  return (
    <nav aria-label={label} data-testid={testId}>
      {full.length > 0 && <ul className="flex gap-x-6 gap-y-5 overflow-x-auto snap-x -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible">
        {full.map((p) => <li key={p.id} className="relative shrink-0 snap-start scroll-ml-4 max-w-[250px]">
          <button type="button" data-testid={p.testId} data-place={p.id} data-figure={p.figure} onClick={p.onOpen} className={`group block text-left rounded-[8px] after:absolute after:inset-0 after:content-[''] ${ring}`}>
            <span aria-hidden className={`flex items-end gap-1 ${PIECE}`}>{p.piece}</span>
            <span className="block mt-2 text-[13px] font-medium group-hover:underline underline-offset-4">{p.name}</span>
            {p.says && <span className="block text-[13px] text-[var(--text-dim)]">{p.says}</span>}
          </button>
          {p.more && <span className="relative z-[1] block text-[13px]">{p.more}</span>}
        </li>)}
      </ul>}
      {bare.length > 0 && <p className={`flex flex-wrap gap-x-5 text-[13px] ${full.length ? 'mt-4' : ''}`}>
        {bare.map((p) => p.own ? <span key={p.id} className="contents">{p.own}</span> : <button key={p.id} type="button" data-testid={p.testId} data-place={p.id} onClick={p.onOpen} className={`min-h-[44px] sm:min-h-[28px] text-left ${GREY}`}>{p.name}</button>)}
      </p>}
    </nav>
  )
}
export const GREY = `text-[var(--text-dim)] hover:text-[var(--text)] hover:underline underline-offset-4 rounded-[6px] ${ring}`
