// Lazy knowledge-pack loader. Each pack is its own Vite chunk (import.meta.glob, not eager),
// so a phone only downloads the packs that match the detected context. No fetch, no server.

import type { CataloguePack, NationalPack, SignaturesPack, SourcesPack, ToolPack, ToolQuirk, TypePack } from './types'

type Loader<T> = () => Promise<T>
const pick = <T>(mod: unknown) => ((mod as { default?: T }).default ?? mod) as T

const TYPE_FILES = import.meta.glob('./types/*.json')
const NATIONAL_FILES = import.meta.glob('./national/*.json')
const TOOL_FILES = import.meta.glob('./tools/*.json')

const idOf = (file: string) => file.replace(/^.*\/([^/]+)\.json$/, '$1')
const ids = (files: Record<string, unknown>) => Object.keys(files).map(idOf).sort()

export const TYPE_IDS: readonly string[] = ids(TYPE_FILES)
export const COUNTRY_IDS: readonly string[] = ids(NATIONAL_FILES)
export const TOOL_IDS: readonly string[] = ids(TOOL_FILES)

const cache = new Map<string, Promise<unknown>>()
function once<T>(key: string, load: Loader<unknown> | undefined): Promise<T | null> {
  if (!load) return Promise.resolve(null)
  let p = cache.get(key)
  if (!p) {
    p = load().then((m) => pick<T>(m))
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p as Promise<T>
}

export const loadSignatures = () => once<SignaturesPack>('signatures', () => import('./signatures.json')) as Promise<SignaturesPack>
export const loadCatalogue = () => once<CataloguePack>('catalogue', () => import('./catalogue.json')) as Promise<CataloguePack>
export const loadSources = () => once<SourcesPack>('sources', () => import('./sources.json')) as Promise<SourcesPack>
export const loadTypePack = (id: string) => once<TypePack>(`type:${id}`, TYPE_FILES[`./types/${id}.json`])
export const loadNationalPack = (cc: string) => once<NationalPack>(`national:${cc}`, NATIONAL_FILES[`./national/${cc}.json`])
export const loadToolPack = (id: string) => once<ToolPack>(`tool:${id}`, TOOL_FILES[`./tools/${id}.json`])

/** Quirks of a tool pack that apply to a major version (unknown version ⇒ only unbounded quirks). */
export function quirksForVersion(pack: ToolPack, major?: number): ToolQuirk[] {
  return pack.quirks.filter(({ range: { min, max } }) => {
    if (min === undefined && max === undefined) return true
    if (major === undefined || Number.isNaN(major)) return false
    return (min === undefined || major >= min) && (max === undefined || major <= max)
  })
}

/** Test hook. */
export function clearKnowledgeCache(): void { cache.clear() }
