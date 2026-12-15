// ─── BCF API 3.0 ↔ our BCF topics ────────────────────────────────────────────
// Pure mapping and merge rules. Viewpoints are not mapped yet: cameras travel
// in the BCF 3.0 zip (see docs/OPENCDE.md).

import type { BcfComment, BcfTopic } from '../../types'
import type { BcfExtensionsGet, CommentGet, CommentPost, TopicGet, TopicPost } from './types'

const opt = <T>(v: T | null | undefined): T | undefined => (v === null || v === undefined || v === '' ? undefined : v)

export function topicFromServer(t: TopicGet, comments: CommentGet[] = []): BcfTopic {
  return {
    guid: t.guid, title: t.title,
    description: opt(t.description), status: opt(t.topic_status), topicType: opt(t.topic_type), priority: opt(t.priority),
    dueDate: opt(t.due_date), creationDate: opt(t.creation_date), creationAuthor: opt(t.creation_author), assignedTo: opt(t.assigned_to),
    labels: t.labels?.length ? [...t.labels] : undefined,
    viewpoints: [], comments: comments.map(commentFromServer), source: 'imported',
  }
}

export const commentFromServer = (c: CommentGet): BcfComment => ({
  guid: c.guid, date: c.date, author: c.author, text: c.comment ?? '', ...(c.viewpoint_guid ? { viewpointGuid: c.viewpoint_guid } : {}),
})

const allowed = (v: string | undefined, list?: string[]) => (v && (!list || list.length === 0 || list.includes(v)) ? v : undefined)

/** A topic as `topic_POST`. Values the project's extensions do not allow are left out, so the server does not reject the topic. */
export function topicToServer(t: BcfTopic, ext: BcfExtensionsGet = {}): TopicPost {
  const p: TopicPost = { guid: t.guid, title: t.title }
  const tt = allowed(t.topicType, ext.topic_type); if (tt) p.topic_type = tt
  const ts = allowed(t.status, ext.topic_status); if (ts) p.topic_status = ts
  const pr = allowed(t.priority, ext.priority); if (pr) p.priority = pr
  const at = allowed(t.assignedTo, ext.users); if (at) p.assigned_to = at
  const labels = (t.labels ?? []).filter((l) => allowed(l, ext.topic_label)); if (labels.length) p.labels = labels
  if (t.description) p.description = t.description
  if (t.dueDate) p.due_date = t.dueDate
  return p
}

export const commentToServer = (c: BcfComment): CommentPost => ({ guid: c.guid, comment: c.text })

/** Pull: server topics replace ours with the same GUID; comments added here that the server lacks are kept. */
export function mergePulled(local: BcfTopic[], pulled: BcfTopic[]): { topics: BcfTopic[]; added: number; updated: number } {
  const byGuid = new Map(local.map((t) => [t.guid, t]))
  let added = 0, updated = 0
  const out = [...local]
  for (const p of pulled) {
    const mine = byGuid.get(p.guid)
    if (!mine) { out.push(p); added++; continue }
    const serverIds = new Set(p.comments.map((c) => c.guid))
    const keep = mine.comments.filter((c) => !serverIds.has(c.guid))
    const merged: BcfTopic = { ...mine, ...p, viewpoints: mine.viewpoints, comments: [...p.comments, ...keep], source: mine.source, validationIssueId: mine.validationIssueId }
    out[out.indexOf(mine)] = merged
    updated++
  }
  return { topics: out, added, updated }
}

export interface PushPlan { newTopics: BcfTopic[]; newComments: Array<{ topic: string; comment: BcfComment }> }

/** Push: topics the server lacks, and comments it lacks on topics it has (or will have). Nothing is overwritten. */
export function planPush(local: BcfTopic[], serverTopics: TopicGet[], serverComments: Record<string, CommentGet[]>): PushPlan {
  const onServer = new Set(serverTopics.map((t) => t.guid))
  const newTopics = local.filter((t) => !onServer.has(t.guid))
  const newComments: PushPlan['newComments'] = []
  for (const t of local) {
    const known = new Set((serverComments[t.guid] ?? []).map((c) => c.guid))
    for (const c of t.comments) if (c.text.trim() && !known.has(c.guid)) newComments.push({ topic: t.guid, comment: c })
  }
  return { newTopics, newComments }
}
