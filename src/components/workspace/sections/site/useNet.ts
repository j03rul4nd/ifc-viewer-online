import { useEffect, useState } from 'react'

/** False while the browser says that there is no network. */
export function useNet(): boolean {
  const [net, set] = useState(() => navigator.onLine !== false)
  useEffect(() => { const on = (): void => set(navigator.onLine !== false); addEventListener('online', on); addEventListener('offline', on); return () => { removeEventListener('online', on); removeEventListener('offline', on) } }, [])
  return net
}
