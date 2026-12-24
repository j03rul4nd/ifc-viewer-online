import { memo, useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { fileOf, type Size } from '../../../../lib/evidence/store'

/** A picture kept in this browser; `false` when it is not here or cannot be drawn. */
export function usePicture(id: string, size: Size, turn = 0): string | null | false {
  const [url, set] = useState<string | null | false>(null)
  useEffect(() => {
    let live = true, made = ''
    set(null)
    void fileOf(id, size).then((b) => { if (!live) return; if (!b) { set(false); return } made = URL.createObjectURL(b); set(made) })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [id, size, turn])
  return url
}

function Thumb({ id, alt, turn, className = '' }: { id: string; alt: string; /** Goes up when its picture arrives. */ turn: number; className?: string }) {
  const url = usePicture(id, 'thumb', turn)
  return url ? <img src={url} alt={alt} draggable={false} className={`w-full h-full object-cover ${className}`} /> : <span className={`w-full h-full grid place-items-center bg-[var(--surface-2)] text-[var(--text-faint)] ${className}`}>{url === false && <ImageOff size={16} aria-label={alt} />}</span>
}
export default memo(Thumb)
