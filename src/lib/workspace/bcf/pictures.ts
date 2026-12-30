// The picture of a view that comes back: another one is a change like the others.
// The bytes are compared with what is here and with what was given, that is not
// always the same: a copy without its place, or painted, is still ours.

import { getPictures } from '../issues/store'
import type { Issue } from '../issues/model'
import type { BcfTopic } from '../../../types'
import type { Back } from './back'
import type { Row } from './store'

export const printOfUrl = async (url: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)))), (x) => x.toString(16).padStart(2, '0')).join('')
export const printsOf = async (l: readonly BcfTopic[]): Promise<Map<string, string>> => new Map(await Promise.all(l.flatMap((t) => t.viewpoints.flatMap((v) => (v.snapshotBase64 ? [printOfUrl(v.snapshotBase64).then((p): [string, string] => [v.guid, p])] : [])))))

/** `prints`: of the pictures of the file, by view. */
export async function withPictures(l: ReadonlyArray<{ issue: Issue; topic: BcfTopic; back: Back }>, rows: ReadonlyMap<string, Row>, prints: ReadonlyMap<string, string>): Promise<void> {
  const here = await getPictures(l.flatMap((r) => r.issue.viewpoints.map((v) => v.guid)))
  for (const { issue, topic, back } of l) {
    if (back.old) continue
    const own = new Set(issue.viewpoints.map((v) => v.guid)), knew = rows.get(issue.guid)?.pictures ?? {}; let given: Record<string, string> | null = null
    for (const v of topic.viewpoints) {
      const theirs = v.snapshotBase64, ours = here[v.guid], print = prints.get(v.guid); if (!theirs || !own.has(v.guid) || !print || knew[v.guid]?.includes(print)) continue
      if (!ours) { back.shots.push(v.guid); continue }
      if (print === await printOfUrl(ours)) continue
      // One given before it was written down which: it is made again and compared.
      if (!knew[v.guid]) { given ??= await (await import('../issues/given')).picturesToGive([issue]).catch(() => ({})); const was = given[v.guid]; if (was && print === await printOfUrl(was)) continue }
      back.pictures.push({ guid: v.guid, ours, theirs })
    }
  }
}
