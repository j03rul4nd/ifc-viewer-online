// The only thing that is asked: the logo. A picture, a drawing, or a PDF with the
// letterhead, dropped, chosen or pasted. When there are several, one is chosen.

import { useEffect, useRef, useState } from 'react'
import { ImageUp } from 'lucide-react'
import { logoOfFile, type Logo, type Wrong } from '../../../../lib/brand/logo-file'
import { lateOf, type Late } from '../../../../lib/evidence/arrive'
import { Primary } from '../../ui'
import { useB, type Bt } from './strings'

const wrongText = (t: Bt, w: Wrong | Late): string => (w === 'no-net' ? t('There is no network, and a PDF needs a part that is not here yet. The file is fine: try later, or use a PNG or an SVG now.') : w === 'reload' ? t('The part that reads a PDF did not arrive before. Load the page again and drop it once more: the file is fine.') : w === 'type' ? t('That is not a picture. It takes PNG, JPG, SVG, WebP or a PDF with your letterhead.') : w === 'size' ? t('That file is too big: 30 MB at the most.') : w === 'password' ? t('That PDF is locked with a password. Save it without it, or use a picture.') : w === 'empty' ? t('There is nothing drawn in that file.') : w === 'none' ? t('There is no logo in that PDF, only text. Use a picture of the logo.') : t('That file could not be read. Try a PNG or an SVG.'))
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

export default function DropLogo({ onLogo, small }: { onLogo: (l: Logo, file: string) => void; /** Beside other things: only a line and its button. */ small?: boolean }) {
  const { t, many } = useB(), input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), [reading, setReading] = useState(false), [wrong, setWrong] = useState<Wrong | Late | null>(null), [several, setSeveral] = useState<{ logos: Logo[]; file: string } | null>(null), turn = useRef(0)
  const take = async (f: File | null | undefined): Promise<void> => {
    if (!f) return
    const mine = ++turn.current; setReading(true); setWrong(null); setSeveral(null)
    const r = await logoOfFile(f).catch((e: unknown) => ({ is: 'wrong' as const, why: lateOf(e) ?? ('broken' as const) }))
    if (mine !== turn.current) return
    setReading(false)
    if (r.is === 'wrong') setWrong(r.why); else if (r.is === 'several') setSeveral({ logos: r.logos, file: f.name }); else onLogo(r.logo, f.name)
  }
  const now = useRef(take); now.current = take
  // What is in the clipboard is the shortest way for who has the logo in a mail.
  useEffect(() => {
    const on = (e: ClipboardEvent): void => { const f = [...(e.clipboardData?.files ?? [])][0]; if (f && !(e.target as HTMLElement).closest('input,textarea')) { e.preventDefault(); void now.current(f) } }
    addEventListener('paste', on); return () => { removeEventListener('paste', on); turn.current++ }
  }, [])
  return (
    <div data-testid="brand-drop">
      <div onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); void take(e.dataTransfer.files[0]) }}
        className={`grid place-items-center text-center rounded-[12px] border border-dashed ${small ? 'gap-2 px-4 py-6' : 'gap-3 px-5 py-14 sm:py-20'} ${over ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_6%,transparent)]' : 'border-[var(--border-control)]'}`}>
        {!small && <ImageUp aria-hidden size={28} strokeWidth={1.4} className="text-[var(--text-dim)]" />}
        <p className={small ? 'text-[13px]' : 'text-[20px] font-semibold leading-snug'}>{reading ? t('Looking at your logo') : t('Drop your logo here')}</p>
        {!small && <p className="max-w-[46ch] text-[13px] text-[var(--text-dim)]">{t('PNG, JPG, SVG or a PDF with your letterhead. You will see how it looks before anything changes.')}</p>}
        <Primary disabled={reading} onClick={() => input.current?.click()}>{t('Choose a file')}</Primary>
        <input ref={input} type="file" accept="image/*,.svg,.pdf,application/pdf" className="hidden" aria-label={t('Choose a file')} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {wrong && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{wrongText(t, wrong)}</p>}
      {several && <section className="mt-6" data-testid="brand-several">
        <h3 className="text-[15px] font-semibold">{many('There is {{n}} logo in it/There are {{n}} logos in it. Which one is yours?', several.logos.length)}</h3>
        <ul className="mt-3 grid gap-3 grid-cols-2 sm:grid-cols-3">{several.logos.map((l, i) => <li key={i}><button type="button" aria-label={t('Logo {{n}}', { n: i + 1 })} onClick={() => { setSeveral(null); onLogo(l, several.file) }} className={`w-full h-[120px] p-4 grid place-items-center rounded-[8px] border border-[var(--border)] hover:border-[var(--accent)] ${ring}`} style={{ background: l.inks.every((x) => x.hex > '#e0') ? '#1b1b1d' : '#ffffff' }}><img src={l.url} alt="" className="max-w-full max-h-[88px] object-contain" /></button></li>)}</ul>{/* theme-allow-color: a logo is seen on its own paper */}
      </section>}
    </div>
  )
}
