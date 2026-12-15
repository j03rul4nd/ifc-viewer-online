// ─── OpenCDE jobs built on the client: pull, push, download, upload ──────────
// Each takes the client and plain data and returns plain data, so the screen,
// the tests and a future server-side runner share them.

import type { BcfTopic } from '../../types'
import type { OpenCdeClient } from './client'
import { commentToServer, mergePulled, planPush, topicFromServer, topicToServer } from './bcf-map'
import type { CommentGet, DocumentVersion } from './types'

export async function pullBcf(c: OpenCdeClient, bcf: string, project: string, local: BcfTopic[]) {
  const topics = await c.topics(bcf, project)
  const pulled: BcfTopic[] = []
  for (const t of topics) pulled.push(topicFromServer(t, await c.comments(bcf, project, t.guid)))
  return mergePulled(local, pulled)
}

export async function pushBcf(c: OpenCdeClient, bcf: string, project: string, local: BcfTopic[]) {
  const [ext, serverTopics] = await Promise.all([c.extensions(bcf, project).catch(() => ({})), c.topics(bcf, project)])
  const serverComments: Record<string, CommentGet[]> = {}
  for (const t of serverTopics) if (local.some((l) => l.guid === t.guid)) serverComments[t.guid] = await c.comments(bcf, project, t.guid)
  const plan = planPush(local, serverTopics, serverComments)
  for (const t of plan.newTopics) await c.createTopic(bcf, project, topicToServer(t, ext))
  for (const { topic, comment } of plan.newComments) await c.createComment(bcf, project, topic, commentToServer(comment))
  return { topics: plan.newTopics.length, comments: plan.newComments.length }
}

export async function downloadDocuments(c: OpenCdeClient, docs: DocumentVersion[]) {
  const out: Array<{ name: string; blob: Blob }> = []
  for (const d of docs) out.push({ name: d.file_description.name || d.title, blob: await c.download(d) })
  return out
}

/** After the user filled in the metadata on the CDE: instructions → parts → completion. Cancels on a failed part. */
export async function uploadFile(c: OpenCdeClient, uploadDocumentsUrl: string, sessionFileId: string, file: Blob): Promise<DocumentVersion> {
  const ins = await c.uploadInstructions(uploadDocumentsUrl, { files: [{ size_in_bytes: file.size, session_file_id: sessionFileId }] })
  const doc = ins.documents_to_upload.find((d) => d.session_file_id === sessionFileId)
  if (!doc) throw new Error('The server sent no upload instructions for this file.')
  try {
    for (const part of doc.upload_file_parts) await c.uploadPart(part, file)
  } catch (e) {
    await c.cancelUpload(doc.upload_cancellation.url).catch(() => undefined)
    throw e
  }
  return c.completeUpload(doc.upload_completion.url)
}
