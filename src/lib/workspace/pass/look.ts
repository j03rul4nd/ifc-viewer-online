// The pictures that were passed, small, without telling that they were opened.

import { paidApi } from '../../cloud/paid-client'
import { typeOf } from './arrive'

const had = new Map<string, Promise<string>>(), lists = new Map<string, Promise<ReadonlyMap<string, string>>>()
/** Its addresses last a few minutes: asked once for all the pictures of one press, and again later. */
function addresses(id: string): Promise<ReadonlyMap<string, string>> {
  const l = lists.get(id) ?? paidApi.passLook(id).then((r) => new Map(r.ok ? r.value.files.map((f) => [f.h, f.url] as const) : []), () => new Map<string, string>())
  if (!lists.has(id)) { lists.set(id, l); setTimeout(() => lists.delete(id), 30_000) }
  return l
}
/** '' when it cannot be seen. */
export function pictureOf(id: string, hash: string): Promise<string> {
  const was = had.get(hash); if (was) return was
  const p = (async (): Promise<string> => {
    const url = (await addresses(id)).get(hash); if (!url) return ''
    const r = await fetch(url).catch(() => null); return r?.ok ? URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: typeOf(new URL(url).pathname) || 'image/*' })) : ''
  })().catch(() => '')
  had.set(hash, p); void p.then((u) => { if (!u) had.delete(hash) })
  return p
}
