// What is being decided, as somebody would photograph it: its two elements in
// their room, with nothing in front. The 3D is one press away and stays for the
// decisions that follow. With no picture, the 3D of always.

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import Cover from '../../../../covers/Cover'
import { howOf } from '../../../../covers/say'
import { useK } from '../../../../covers/strings'
import { useMood } from '../../../../covers/useCoverOf'
import { nameOf, type CoverOf } from '../../../../../lib/covers/recipes'
import { Quiet } from '../../../ui'
import { toJpeg } from '../viewer/scene'
import type { Words } from './say'

/** The very picture that was on the screen, for the issue that comes out of it. */
export async function pictureOf(of: CoverOf): Promise<string | undefined> {
  const p = await (await import('../../../../../lib/covers/covers')).keptPicture(of).catch(() => null); if (!p) return undefined
  const url = URL.createObjectURL(p.image)
  try { return await toJpeg(url) } finally { URL.revokeObjectURL(url) }
}

/** Longer than this it is the 3D that has something to say. */
const PATIENCE = 25_000
/** The picture stays until the 3D is there: a grey box in its place would say nothing. */
export function Opening({ of, w }: { of: CoverOf; w: Words }) {
  const [on, set] = useState(true)
  useEffect(() => { const t = setTimeout(() => set(false), PATIENCE); return () => clearTimeout(t) }, [])
  return on ? (
    <div data-testid="review-opening" className="absolute inset-0 z-[2] overflow-hidden bg-[var(--bg)]">
      <Cover of={of} size="lg" otherwise={null} />
      <p role="status" className="absolute left-2 top-2 m-0 inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px]"><Loader2 aria-hidden size={14} className="shrink-0 motion-safe:animate-spin" />{w.t('Opening the 3D…')}</p>
    </div>
  ) : null
}

/** Said once it is known that there is none. */
function None({ on }: { on: () => void }) { useEffect(on, []); return null } // eslint-disable-line react-hooks/exhaustive-deps

export default function Moment({ of, next, w, onNone, on3d }: { of: CoverOf; /** The one that comes: it is made while this one is looked at. */ next: CoverOf | null; w: Words; onNone: () => void; on3d: () => void }) {
  const k = useK(), mood = useMood(), after = next && nameOf(next)
  useEffect(() => {
    if (!next) return
    let stop = (): void => undefined, live = true
    void import('../../../../../lib/covers/covers').then((m) => { if (live) stop = m.watch(next, mood, () => undefined).stop }).catch(() => undefined)
    return () => { live = false; stop() }
  }, [after, mood]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-testid="review-picture">
      {/* What was cut or taken out of the picture is said: nobody should think that the wall is not there. */}
      <Cover of={of} size="lg" asked lines={[w.t('Making its picture…')]} otherwise={() => <None on={onNone} />}
        below={(about) => <p data-testid="review-picture-how" className="m-0 pt-1.5 text-[12px] leading-[18px] text-[var(--text-dim)] empty:hidden">{[of.kind === 'moment' && of.was && w.t('In blue, where it is now. In pale blue, where it was in {{label}}.', { label: of.was.delivery.label }), ...howOf(k, { ...about, little: undefined })].filter(Boolean).join(' ')}</p>} />
      <Quiet className="mt-2 !h-[44px] md:!h-[34px]" onClick={on3d}>{w.t('Move it in 3D')}</Quiet>
    </div>
  )
}
