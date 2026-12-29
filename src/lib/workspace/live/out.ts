// ─── Taken out of the company ────────────────────────────────────────────────
// The server says once that somebody is not of the company any more. From then on
// nothing of it is asked for or sent, and it is remembered here which projects
// were of it: what is written in them stays on this computer, and that is said.

import { useSyncExternalStore } from 'react'
import { devSession } from '../../cloud/paid-client'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'

const KEY = 'ifc:workspace-out:v1'
export interface Out { who: string; /** Its name, or ''. */ company: string; at: string; projects: string[]; /** The line at the top was read. */ seen?: true }
const me = (): string => devSession() ?? useCloudAccountStore.getState().userId ?? ''
let read: { raw: string | null; v: Out | null } = { raw: null, v: null }
const subs = new Set<() => void>()
export function outNow(): Out | null {
  let raw: string | null = null; try { raw = localStorage.getItem(KEY) } catch { /* there is none */ }
  if (raw !== read.raw) { let v: Out | null = null; try { v = JSON.parse(raw ?? 'null') as Out | null } catch { /* unreadable: nothing */ } read = { raw, v: v && typeof v.who === 'string' && Array.isArray(v.projects) ? v : null } }
  return read.v && read.v.who === me() ? read.v : null
}
const put = (v: Out | null): void => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY) } catch { /* no room: it is only said while the page is open */ read = { raw: null, v } } subs.forEach((f) => f()) }
export function goneOut(company: string, projects: readonly string[]): void { const had = outNow(); if (had && !projects.some((p) => !had.projects.includes(p))) return; put({ who: me(), company: company || had?.company || '', at: new Date().toISOString(), projects: [...new Set([...had?.projects ?? [], ...projects])] }) }
/** In a company again. */
export const inAgain = (): void => { if (outNow()) put(null) }
export const outSeen = (): void => { const v = outNow(); if (v) put({ ...v, seen: true }) }
export const useOut = (): Out | null => useSyncExternalStore((f) => { subs.add(f); addEventListener('storage', f); return () => { subs.delete(f); removeEventListener('storage', f) } }, outNow, () => null)
/** It was of the company, and what is written in it does not go anywhere now. */
export const leftBehind = (project: string | undefined): boolean => !!project && !!outNow()?.projects.includes(project)
