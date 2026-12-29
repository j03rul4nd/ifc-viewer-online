// The versions that this person has put in a project of the company, until it is
// said to the others (./tell). By whoever brings it, and not by whoever receives
// it with the project: each browser has them all.

import type { Delivery } from '../projects/model'
import { inCompany } from '../share/number'

export const BROUGHT = 'ifc:workspace-brought:v1'
export const read = <T,>(key: string): Record<string, T> => { try { const v = JSON.parse(localStorage.getItem(key) ?? '{}'); return v && typeof v === 'object' ? v as Record<string, T> : {} } catch { return {} } }
/** Undefined takes it out. */
export const keep = <T,>(key: string, k: string, v: T | undefined): void => { try { localStorage.setItem(key, JSON.stringify({ ...read(key), [k]: v })) } catch { /* no room: it is told again, and told twice is once */ } }

export interface Brought { id: string; label: string; name: string; at: string }
export function versionBrought(project: string, d: Pick<Delivery, 'id' | 'label' | 'at' | 'stream' | 'fileName'>): void {
  if (inCompany(project)) keep<Brought[]>(BROUGHT, project, [...read<Brought[]>(BROUGHT)[project] ?? [], { id: d.id, label: d.label, name: (d.stream || d.fileName).slice(0, 180), at: d.at }].slice(-50))
}
