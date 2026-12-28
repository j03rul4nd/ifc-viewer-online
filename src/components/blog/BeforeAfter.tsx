import { useState } from 'react'
import type { ContentBlock } from '../../lib/blog-posts'

type ImageBlock = Extract<ContentBlock, { type: 'image' }>
type Picture = { src: string; alt: string; srcSet?: Array<{ src: string; width: number }> }

const url = (s: string): string => (/^https?:|^\//.test(s) ? s : `/${s}`)
const TAG = 'absolute top-3 z-[1] px-2.5 py-1 rounded-full bg-black/60 text-white text-[12px] font-medium leading-none pointer-events-none transition-opacity motion-reduce:transition-none'

/** Two pictures of one view; the reader drags the edge between them. */
export function BeforeAfter({ after, before }: { after: ImageBlock; before: NonNullable<ImageBlock['before']> }) {
  const [at, setAt] = useState(50)
  const picture = (p: Picture, style?: React.CSSProperties) => (
    <img
      src={url(p.src)} srcSet={p.srcSet?.map((s) => `${url(s.src)} ${s.width}w`).join(', ')}
      sizes={after.sizes ?? '(max-width: 760px) 100vw, 720px'} alt={p.alt} width={after.width} height={after.height}
      className={`block w-full${style ? ' absolute inset-0 h-full object-cover' : ' h-auto'}`} style={style} loading="lazy" decoding="async" draggable={false}
    />
  )
  return (
    <figure className="my-8">
      <div className="relative overflow-hidden rounded-xl border border-[var(--border)] select-none [&:has(input:focus-visible)]:outline [&:has(input:focus-visible)]:outline-2 [&:has(input:focus-visible)]:outline-offset-2 [&:has(input:focus-visible)]:outline-[var(--accent)]">
        {picture(after)}
        {picture(before, { clipPath: `inset(0 ${100 - at}% 0 0)` })}
        <span className={`${TAG} left-3`} style={{ opacity: at < 14 ? 0 : 1 }}>{before.labels[0]}</span>
        <span className={`${TAG} right-3`} style={{ opacity: at > 86 ? 0 : 1 }}>{before.labels[1]}</span>
        <div aria-hidden className="absolute inset-y-0 w-0.5 -ml-px bg-white shadow-[0_0_0_1px_rgba(0,0,0,.25)] pointer-events-none" style={{ left: `${at}%` }}>
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white text-neutral-800 shadow-md grid place-items-center">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 5 2.5 10 7 15M13 5l4.5 5L13 15" /></svg>
          </span>
        </div>
        <input
          type="range" min={0} max={100} step={1} value={at} onChange={(e) => setAt(Number(e.target.value))}
          aria-label={`${before.labels[0]} / ${before.labels[1]}`} aria-valuetext={`${before.labels[0]} ${at} %`}
          className="absolute inset-0 w-full h-full m-0 opacity-0 cursor-ew-resize touch-pan-y"
        />
      </div>
      {(after.caption || after.credit) && (
        <figcaption className="mt-2 text-[13px] leading-snug text-[var(--text-faint)]">{after.caption}{after.credit && <span>{after.caption ? ' · ' : ''}{after.credit}</span>}</figcaption>
      )}
    </figure>
  )
}
