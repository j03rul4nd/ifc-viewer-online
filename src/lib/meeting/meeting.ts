// ─── Meeting mode — decisions and actions taken over a presentation ──────────
// Pure data: no store, no DOM, no three. A meeting is a presentation (the tour
// of presentationStore) plus what the room decided while looking at each stop.
// See docs/MEETING_MODE.md.

import type { BcfClippingPlane, BcfTopic, BcfViewpoint, Tour, TourStep } from '../../types'

export type MeetingItemKind = 'decision' | 'action'

export interface MeetingItem {
  id: string
  kind: MeetingItemKind
  text: string
  /** Who does it (free text: there is no user directory here). */
  owner?: string
  /** `YYYY-MM-DD`. */
  due?: string
  done: boolean
  createdAt: string
  doneAt?: string
  /** The stop that was on screen. The title is kept: the stop may be edited later. */
  stepId?: string
  stepTitle?: string
  /** BCF topic the stop came from, if any. */
  topicGuid?: string
  /** The view as it was when this was written — not the stop's, the presenter may have moved. */
  viewpoint?: BcfViewpoint
}

export const MAX_ITEM_TEXT = 500
export const MAX_ITEM_OWNER = 80

/** `YYYY-MM-DD` in local time. */
export function localDay(d: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function isOverdue(item: MeetingItem, today: string = localDay()): boolean {
  return item.kind === 'action' && !item.done && !!item.due && item.due < today
}

export interface MinutesGroups {
  /** Decisions of this meeting. */
  decisions: MeetingItem[]
  /** Actions written in this meeting. */
  actions: MeetingItem[]
  /** Actions from earlier meetings: still open, or closed in this one. */
  carried: MeetingItem[]
}

/**
 * Split by this meeting / before. An action from an earlier meeting stays in
 * the minutes while it is open, plus the one meeting where it gets closed.
 */
export function groupMinutes(items: readonly MeetingItem[], startedAt: string | null): MinutesGroups {
  const since = startedAt ?? ''
  const isNew = (i: MeetingItem): boolean => i.createdAt >= since
  return {
    decisions: items.filter((i) => i.kind === 'decision' && isNew(i)),
    actions: items.filter((i) => i.kind === 'action' && isNew(i)),
    carried: items.filter((i) => i.kind === 'action' && !isNew(i) && (!i.done || (i.doneAt ?? '') >= since)),
  }
}

// ── Agenda from the open BCF issues ──────────────────────────────────────────

/** Issues that count as finished in the tools that write BCF. */
const CLOSED = new Set(['closed', 'resolved', 'done', 'cerrado', 'resuelto'])
const PRIORITY_RANK: Record<string, number> = { critical: 0, high: 1, major: 1, normal: 2, medium: 2, low: 3, minor: 3 }
/** BCF stores a direction, not an orbit centre: put it this far ahead (metres). */
const TARGET_DISTANCE = 8
export const MAX_AGENDA_STOPS = 30

/** The issue's first view with a camera, which is the only kind we can fly to. */
function viewOf(topic: BcfTopic): BcfViewpoint | undefined {
  return topic.viewpoints.find((v) => v.cameraPosition && v.cameraDirection)
}

export function agendaTopics(topics: readonly BcfTopic[]): BcfTopic[] {
  return topics
    .filter((t) => viewOf(t) && !CLOSED.has((t.status ?? '').trim().toLowerCase()))
    .map((t, i) => ({ t, i, rank: PRIORITY_RANK[(t.priority ?? '').trim().toLowerCase()] ?? 2 }))
    .sort((a, b) => a.rank - b.rank || (a.t.dueDate || '9').localeCompare(b.t.dueDate || '9') || a.i - b.i)
    .slice(0, MAX_AGENDA_STOPS)
    .map((x) => x.t)
}

/** One stop per open issue: worst first, then by due date. */
export function agendaFromTopics(topics: readonly BcfTopic[], title: string): Tour {
  const steps = agendaTopics(topics).map((t): TourStep => {
    const vp = viewOf(t)!
    const p = vp.cameraPosition!, d = vp.cameraDirection!
    const len = Math.hypot(d.x, d.y, d.z) || 1
    const k = TARGET_DISTANCE / len
    return {
      id: crypto.randomUUID(),
      camera: { position: { ...p }, target: { x: p.x + d.x * k, y: p.y + d.y * k, z: p.z + d.z * k } },
      caption: t.title,
      ...(vp.aspectRatio ? { aspect: vp.aspectRatio } : {}),
      ...(t.description ? { body: t.description } : {}),
      ...(vp.clippingPlanes ? { clippingPlanes: vp.clippingPlanes } : {}),
      ...(agendaNotes(t) ? { notes: agendaNotes(t) } : {}),
      topicGuid: t.guid,
    }
  })
  return { id: crypto.randomUUID(), title, steps, createdFrom: 'manual' }
}

function agendaNotes(t: BcfTopic): string {
  const last = t.comments[t.comments.length - 1]
  return [
    [t.assignedTo, t.dueDate?.slice(0, 10), t.priority, t.status].filter(Boolean).join(' · '),
    last ? `${last.author ? `${last.author}: ` : ''}${last.text}` : '',
  ].filter(Boolean).join('\n')
}

// ── Back to BCF ──────────────────────────────────────────────────────────────

export interface BcfSync {
  /** New topics to add (the topic guid is the item id, so a second run adds nothing). */
  create: BcfTopic[]
  /** Existing topics that get a comment, and an owner/date when the room set one. */
  update: { guid: string; patch: Partial<BcfTopic> }[]
}

/**
 * What the meeting changes in the issue list. An item about a stop that came
 * from an issue comments on that issue; any other action becomes an issue of
 * its own. Decisions about nothing in particular stay in the minutes.
 */
export function bcfSync(items: readonly MeetingItem[], topics: readonly BcfTopic[], author: string): BcfSync {
  const byGuid = new Map(topics.map((t) => [t.guid, t]))
  const create: BcfTopic[] = []
  const patches = new Map<string, Partial<BcfTopic>>()
  for (const item of items) {
    const source = item.topicGuid ? byGuid.get(item.topicGuid) : undefined
    if (source) {
      const patch = patches.get(source.guid) ?? { comments: source.comments }
      // The comment guid is the item's, so sending the minutes twice is harmless.
      if (patch.comments!.some((c) => c.guid === item.id)) continue
      const meta = [item.owner, item.due].filter(Boolean).join(' · ')
      patches.set(source.guid, {
        ...patch,
        comments: [...patch.comments!, {
          guid: item.id, date: item.createdAt, author, local: true,
          text: meta ? `${item.text} (${meta})` : item.text,
        }],
        ...(item.kind === 'action' && item.owner ? { assignedTo: item.owner } : {}),
        ...(item.kind === 'action' && item.due ? { dueDate: item.due } : {}),
      })
      continue
    }
    if (item.kind !== 'action' || byGuid.has(item.id)) continue
    create.push({
      guid: item.id,
      title: item.text.length > 120 ? `${item.text.slice(0, 119)}…` : item.text,
      description: [item.text.length > 120 ? item.text : '', item.stepTitle ?? ''].filter(Boolean).join('\n\n') || undefined,
      status: item.done ? 'Closed' : 'Open',
      topicType: 'Request',
      priority: 'Normal',
      dueDate: item.due,
      assignedTo: item.owner,
      creationDate: item.createdAt,
      creationAuthor: author,
      viewpoints: item.viewpoint ? [item.viewpoint] : [],
      comments: [],
      source: 'generated',
    })
  }
  return { create, update: [...patches].map(([guid, patch]) => ({ guid, patch })) }
}

// ── Section planes ───────────────────────────────────────────────────────────

/**
 * The planes a stop plays with. A presentation where no stop recorded planes
 * never touches the cuts (undefined); in one that did, a stop without them
 * shows the model whole rather than with the previous stop's cut.
 */
export function planesForStop(tour: Tour, step: TourStep): BcfClippingPlane[] | undefined {
  if (step.clippingPlanes) return step.clippingPlanes
  return tour.steps.some((s) => (s.clippingPlanes?.length ?? 0) > 0) ? [] : undefined
}
