import { useState } from 'react'
import { Laptop, Moon, Smartphone, Sun } from 'lucide-react'
import type { Mx } from './model'

// ── Preview: desktop/phone × light/dark ───────────────────────────────────────

export function EmailPreview({ html, mx }: { html: (theme: 'light' | 'dark') => string; mx: Mx }) {
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const seg = (on: boolean) => `inline-flex items-center gap-1.5 h-[30px] px-2.5 text-[12px] rounded-[6px] ${on ? 'bg-[var(--chosen,var(--surface-2))] text-[var(--text)]' : 'text-[var(--text-faint)]'}`
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap gap-2 mb-2">
        <div role="group" aria-label={mx('Device')} className="inline-flex border border-[var(--border)] rounded-[8px] p-0.5">
          <button className={seg(device === 'desktop')} aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}><Laptop size={13} aria-hidden />{mx('Desktop')}</button>
          <button className={seg(device === 'phone')} aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}><Smartphone size={13} aria-hidden />{mx('Phone')}</button>
        </div>
        <div role="group" aria-label={mx('Mail app theme')} className="inline-flex border border-[var(--border)] rounded-[8px] p-0.5">
          <button className={seg(theme === 'light')} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun size={13} aria-hidden />{mx('Light')}</button>
          <button className={seg(theme === 'dark')} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon size={13} aria-hidden />{mx('Dark')}</button>
        </div>
      </div>
      <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-2 flex justify-center overflow-hidden">
        <iframe title={mx('Email preview')} srcDoc={html(theme)} sandbox="" className="rounded-[6px] border-0 max-w-full"
          style={{ width: device === 'phone' ? 375 : 640, height: device === 'phone' ? 640 : 560 }} />
      </div>
    </div>
  )
}
