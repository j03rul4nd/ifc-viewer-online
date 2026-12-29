import { useEffect, useState } from 'react'

/** Whether seven days fit beside the names. Two layouts at the same time would be two fields for one number. */
const MEDIA = '(min-width: 1024px)'
export function useWide(): boolean {
  const [wide, set] = useState(() => (typeof matchMedia === 'undefined' ? true : matchMedia(MEDIA).matches))
  useEffect(() => { if (typeof matchMedia === 'undefined') return; const m = matchMedia(MEDIA), on = (): void => set(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on) }, [])
  return wide
}
