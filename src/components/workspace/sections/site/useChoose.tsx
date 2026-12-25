// Choosing photos, from a computer or a phone, or pasting them. On Android there
// are two doors, and they do not give the same: the gallery is the quick one, and
// Android takes out of its photos the place where they were taken; the files keep
// it, and there are the plans too. So there it is asked, and nowhere else.

import { useEffect, useRef, useState, type JSX } from 'react'
import { FolderOpen, Images } from 'lucide-react'
import { acceptFor, isAndroid, type Way } from '../../../../lib/photos/heic'
import { useS } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
/** What else goes on the page of the site: videos of 360 cameras, plans and scans. */
const MORE = ['video/*', '.mp4', '.mov', '.insv', '.pdf', '.svg', '.dxf', '.dwg', '.las', '.laz', '.e57', '.ply', '.pcd', '.xyz', '.pts']

export default function useChoose(onFiles: (files: File[]) => void): { /** Goes once on the page. */ picker: JSX.Element; /** Opens the dialog, or asks where from. */ open: () => void; /** The two doors of Android; null where there is only one. */ doors: JSX.Element | null; asking: boolean } {
  const { t } = useS(), input = useRef<HTMLInputElement>(null), [asking, setAsking] = useState(false), two = isAndroid(), latest = useRef(onFiles); latest.current = onFiles
  const go = (way: Way): void => { const i = input.current; if (!i) return; setAsking(false); i.accept = acceptFor(way, MORE); i.click() }
  useEffect(() => {
    const on = (e: ClipboardEvent): void => { const f = [...(e.clipboardData?.files ?? [])]; if (!f.length || e.defaultPrevented || document.querySelector('[role=dialog]')) return; e.preventDefault(); latest.current(f) }
    addEventListener('paste', on); return () => removeEventListener('paste', on)
  }, [])
  const door = (way: Way, Icon: typeof Images, name: string, says: string): JSX.Element => <button type="button" data-testid={`site-from-${way}`} onClick={() => go(way)} className={`flex items-start gap-3 rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] p-3.5 text-left hover:bg-[var(--surface-2)] ${ring}`}><Icon size={20} aria-hidden className="mt-0.5 shrink-0 text-[var(--accent)]" /><span className="min-w-0"><span className="block text-[15px] font-medium">{name}</span><span className="block mt-0.5 text-[13.5px] text-[var(--text-dim)]">{says}</span></span></button>
  return {
    picker: <input ref={input} type="file" multiple data-testid="site-input" accept={acceptFor('files', MORE)} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f) }} />,
    open: () => { if (two) setAsking((x) => !x); else go('files') },
    doors: two ? <div data-testid="site-doors" className="grid gap-2.5 sm:grid-cols-2">
      {door('gallery', Images, t('From the gallery'), t('The quick way. The phone usually takes out where each photo was taken.'))}
      {door('files', FolderOpen, t('From the files'), t('For plans and videos too. The photos usually keep where they were taken.'))}
    </div> : null,
    asking,
  }
}
