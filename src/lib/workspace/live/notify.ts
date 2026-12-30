// A notice of the computer, for who asked for it in this browser. Only while no
// tab of ours is looked at: with one in front, the bell is enough.

import type { ApiNotice } from '../../cloud/together-api'
import { isQuiet, onTogether, togetherNow } from './together'

const KEY = 'ifc:workspace-tell-computer:v1'
export const canNotify = (): boolean => typeof Notification !== 'undefined' && Notification.permission !== 'denied'
export const notifies = (): boolean => { try { return typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem(KEY) === '1' } catch { return false } }
/** The browser asks only now, when somebody has asked for it. False: it said no. */
export async function setNotifies(on: boolean): Promise<boolean> {
  if (on && (typeof Notification === 'undefined' || await Notification.requestPermission() !== 'granted')) return false
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { return false }
  return true
}
export function startNotifying(textOf: (n: ApiNotice) => { title: string; body: string }, onPress: () => void): () => void {
  let known: Set<string> | null = null
  return onTogether(() => {
    const t = togetherNow(); if (!t.on) { known = null; return }
    const fresh = known ? t.waits.filter((n) => !known!.has(n.id)) : []; known = new Set([...(known ?? []), ...t.waits.map((n) => n.id)])
    if (!fresh.length || document.visibilityState === 'visible' || !notifies() || isQuiet(t.how)) return
    // By its id: several tabs show the same one, once.
    for (const n of fresh.slice(0, 3)) try { const x = textOf(n), note = new Notification(x.title, { body: x.body, tag: n.id }); note.onclick = () => { focus(); note.close(); onPress() } } catch { /* a phone only shows them from a service worker */ }
  })
}
