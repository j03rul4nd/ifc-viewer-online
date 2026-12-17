// A clip in an article. On a phone held upright a clip that has a tall cut plays
// that one: the same scene reframed, with words large enough to read there.

import { useSyncExternalStore } from 'react'
import { localizedMediaSrc } from '../../lib/blog-image-lang'
import type { ContentBlock } from '../../lib/blog-posts'

const asset = (path: string): string => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`

type VideoBlock = Extract<ContentBlock, { type: 'video' }>

const PHONE = '(max-width: 640px) and (orientation: portrait)'
const phone = (): MediaQueryList | null => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PHONE) : null)
function watch(onChange: () => void): () => void {
  const q = phone()
  q?.addEventListener?.('change', onChange)
  return () => q?.removeEventListener?.('change', onChange)
}
const isPhone = (): boolean => phone()?.matches ?? false

export function BlogVideo({ block, lang }: { block: VideoBlock; lang: string }) {
  const upright = useSyncExternalStore(watch, isPhone, () => false)
  const cut = upright && block.tall ? block.tall : { src: block.src, poster: block.poster, width: block.width ?? 960, height: block.height ?? 540 }
  const poster = asset(localizedMediaSrc(cut.poster, block.localized, lang))
  const src = asset(localizedMediaSrc(cut.src, block.localized, lang))
  const label = `${block.title}. ${block.description}`
  const box = { className: 'block h-auto w-full bg-black', style: { aspectRatio: `${cut.width} / ${cut.height}` } }
  return (
    <figure className="my-9">
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
        {!block.src ? (
          // Still being recorded: the poster alone, never an empty player.
          <img src={poster} alt={label} width={cut.width} height={cut.height} loading="lazy" decoding="async" {...box} className={`${box.className} object-cover`} />
        ) : (
          <video key={src} src={src} poster={poster} width={cut.width} height={cut.height} controls muted loop playsInline preload={block.preload ?? 'metadata'} aria-label={label} {...box}>
            <a href={src}>{block.title}</a>
          </video>
        )}
      </div>
      <figcaption className="mt-2.5 text-center text-[12px] text-[var(--text-faint)]">{block.caption ?? block.description}</figcaption>
    </figure>
  )
}
