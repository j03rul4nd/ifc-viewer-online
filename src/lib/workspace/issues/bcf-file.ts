// Reading and writing .bcfzip with the viewer's own engine, without touching
// the list its BCF panel keeps (opening a file there replaces that list).

import { parseBcfParserMsg } from '../../worker-schemas'
import type { BcfExportVersion, BcfTopic } from '../../../types'
import { toTopic, type Issue } from './model'
import { getPictures } from './store'

export async function readBcf(file: File, timeoutMs = 60_000): Promise<{ topics: BcfTopic[]; version: string }> {
  const buffer = await file.arrayBuffer(), id = crypto.randomUUID()
  const worker = new Worker(new URL('../../../workers/bcf-parser.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), timeoutMs)
      worker.onerror = (e) => { clearTimeout(t); rej(new Error(e.message)) }
      worker.onmessage = (e: MessageEvent) => {
        const m = parseBcfParserMsg(e.data)
        if (!m.ok || m.data.id !== id) return
        clearTimeout(t)
        if (m.data.type === 'error') rej(new Error(m.data.message)); else res({ topics: m.data.topics as BcfTopic[], version: m.data.version })
      }
      worker.postMessage({ type: 'parse', id, buffer }, [buffer])
    })
  } finally { worker.terminate() }
}

export async function writeBcf(issues: readonly Issue[], version: BcfExportVersion): Promise<Blob> {
  const pictures = await getPictures(issues.flatMap((i) => i.viewpoints.map((v) => v.guid)))
  const { exportBcfZip } = await import('../../bcf')
  return new Blob([exportBcfZip(issues.map((i) => toTopic(i, pictures)), version) as BlobPart], { type: 'application/octet-stream' })
}
