import { memo, useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { grows } from '../../kit/grow'
import { fileOf, onPicture, type Size } from '../../../../lib/evidence/store'

/** A picture kept in this browser; `false` when it is not here. It changes by itself when a better one arrives, without going blank. */
export function usePicture(id: string, size: Size, turn = 0): string | null | false {
  const [url, set] = useState<string | null | false>(null)
  useEffect(() => {
    let live = true, made = ''
    set(null)
    const read = (): void => void fileOf(id, size).then((b) => { if (!live) return; const was = made; made = b ? URL.createObjectURL(b) : ''; set(made || false); if (was) setTimeout(() => URL.revokeObjectURL(was), 2000) })
    read()
    const off = onPicture(id, read)
    return () => { live = false; off(); if (made) URL.revokeObjectURL(made) }
  }, [id, size, turn])
  return url
}

function Thumb({ id, alt, turn, wait = false, className = '' }: { id: string; alt: string; /** Goes up when its picture arrives. */ turn: number; /** It is on its way: no picture yet is not a fault. */ wait?: boolean; className?: string }) {
  const url = usePicture(id, 'thumb', turn)
  return url ? <img {...grows(`photo|${id}`)} src={url} alt={alt} draggable={false} className={`w-full h-full object-cover ${className}`} /> : <span className={`w-full h-full grid place-items-center bg-[var(--surface-2)] text-[var(--text-faint)] ${wait ? 'animate-pulse motion-reduce:animate-none' : ''} ${className}`}>{url === false && !wait && <ImageOff size={16} aria-label={alt} />}</span>
}
export default memo(Thumb)
