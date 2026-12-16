import { beforeEach, describe, expect, it } from 'vitest'
import { agendaFromTopics, bcfSync, groupMinutes, isOverdue, planesForStop, type MeetingItem } from './meeting'
import { minutesCsv, minutesHtml, minutesText, type MinutesStrings } from './minutes'
import { commandFor } from './keys'
import { deletePresentation, loadPresentations, relinkModels, savePresentation, sortForModels, type SavedPresentation } from './storage'
import { payloadToTour, tourToPayload, encodeTourPayload, decodeTourPayload } from '../share/tourShareLink'
import { useMeetingStore, startAutosave } from '../../stores/meetingStore'
import { usePresentationStore } from '../../stores/presentationStore'
import type { BcfTopic, Tour } from '../../types'

const item = (p: Partial<MeetingItem>): MeetingItem => ({ id: 'i', kind: 'action', text: 'Move duct', done: false, createdAt: '2026-12-16T10:00:00.000Z', ...p })
const topic = (p: Partial<BcfTopic>): BcfTopic => ({
  guid: 't', title: 'Clash', viewpoints: [{ guid: 'v', cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -2 } }], comments: [], source: 'imported', ...p,
})
const cam = { position: { x: 0, y: 0, z: 0 }, target: { x: 1, y: 0, z: 0 } }
const tour = (p: Partial<Tour> = {}): Tour => ({ id: 'tour', title: 'Weekly', createdFrom: 'manual', steps: [{ id: 's1', camera: cam }], ...p })
const S: MinutesStrings = { minutes: 'Minutes', models: 'Models', decisions: 'Decisions', actions: 'Actions', carried: 'Earlier', action: 'Action', owner: 'Owner', due: 'Due', view: 'View', status: 'Status', open: 'Open', done: 'Done', type: 'Type', decision: 'Decision', nothing: 'Nothing' }

describe('minutes groups', () => {
  const start = '2026-12-16T09:00:00.000Z', before = '2026-12-09T09:00:00.000Z'
  it('carries open actions over, and shows a closed one only in the meeting that closed it', () => {
    const g = groupMinutes([
      item({ id: 'new' }), item({ id: 'dec', kind: 'decision' }),
      item({ id: 'old-open', createdAt: before }),
      item({ id: 'old-closed-now', createdAt: before, done: true, doneAt: '2026-12-16T10:00:00.000Z' }),
      item({ id: 'old-closed-then', createdAt: before, done: true, doneAt: before }),
      item({ id: 'old-decision', kind: 'decision', createdAt: before }),
    ], start)
    expect(g.actions.map((i) => i.id)).toEqual(['new'])
    expect(g.decisions.map((i) => i.id)).toEqual(['dec'])
    expect(g.carried.map((i) => i.id)).toEqual(['old-open', 'old-closed-now'])
  })
  it('is overdue only the day after', () => {
    expect(isOverdue(item({ due: '2026-12-16' }), '2026-12-16')).toBe(false)
    expect(isOverdue(item({ due: '2026-12-15' }), '2026-12-16')).toBe(true)
    expect(isOverdue(item({ due: '2026-12-15', done: true }), '2026-12-16')).toBe(false)
  })
})

describe('agenda from issues', () => {
  it('keeps open issues with a view, by priority then date', () => {
    const t = agendaFromTopics([
      topic({ guid: 'low', priority: 'Low' }), topic({ guid: 'closed', status: 'Closed' }), topic({ guid: 'blind', viewpoints: [] }),
      topic({ guid: 'late', priority: 'High', dueDate: '2027-01-02' }), topic({ guid: 'soon', priority: 'High', dueDate: '2026-12-20' }),
    ], 'Coordination')
    expect(t.steps.map((s) => s.topicGuid)).toEqual(['soon', 'late', 'low'])
    expect(t.steps[0].camera.target).toEqual({ x: 1, y: 2, z: -5 })
  })
})

describe('back to BCF', () => {
  it('comments on the issue the stop came from, creates one otherwise, and is repeatable', () => {
    const topics = [topic({ guid: 'A', comments: [] })]
    const items = [item({ id: '1', topicGuid: 'A', owner: 'MEP', due: '2026-12-20' }), item({ id: '2', topicGuid: 'A', kind: 'decision', text: 'Lower ceiling' }), item({ id: '3' }), item({ id: '4', kind: 'decision' })]
    const r = bcfSync(items, topics, 'me')
    expect(r.create.map((t) => t.guid)).toEqual(['3'])
    expect(r.update).toHaveLength(1)
    expect(r.update[0].patch.comments?.map((c) => c.guid)).toEqual(['1', '2'])
    expect(r.update[0].patch).toMatchObject({ assignedTo: 'MEP', dueDate: '2026-12-20' })
    const after = [{ ...topics[0], ...r.update[0].patch }, ...r.create]
    expect(bcfSync(items, after, 'me')).toEqual({ create: [], update: [] })
  })
})

describe('minutes export', () => {
  const items = [item({ text: 'Move <b>duct</b>', owner: 'Ana', due: '2026-12-20', stepTitle: 'Level 2' })]
  const input = { title: 'Weekly', date: '16 Dec', models: ['arc.ifc'], items, startedAt: null, strings: S }
  it('text and HTML carry owner, date and view, and HTML is escaped', () => {
    expect(minutesText(input)).toContain('- [ ] Move <b>duct</b> (Ana · 2026-12-20 · View: Level 2)')
    expect(minutesHtml(input)).toContain('Move &lt;b&gt;duct&lt;/b&gt;')
    expect(minutesText({ ...input, items: [] })).toContain('Nothing')
  })
  it('CSV quotes separators and never lets a cell run as a formula', () => {
    const csv = minutesCsv({ items: [item({ text: '=HYPERLINK("x")', owner: 'A, B' })], strings: S })
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
    expect(csv).toContain('"A, B"')
  })
})

describe('presenter keys', () => {
  const k = (key: string, o: object = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...o })
  it('understands a wireless presenter', () => {
    expect(commandFor(k('PageDown'), true)).toBe('advance')
    expect(commandFor(k('PageUp'), true)).toBe('prev')
    expect(commandFor(k('.'), true)).toBe('blank')
  })
  it('leaves typing, shortcuts and focused buttons alone', () => {
    expect(commandFor(k('n', { target: document.createElement('input') }), true)).toBeNull()
    expect(commandFor(k('f', { ctrlKey: true }), true)).toBeNull()
    expect(commandFor(k(' ', { target: document.createElement('button') }), true)).toBeNull()
  })
  it('gives the audience of a shared link navigation only', () => {
    expect(commandFor(k('n'), false)).toBeNull()
    expect(commandFor(k('ArrowRight'), false)).toBe('next')
  })
})

describe('share link', () => {
  it('never carries private notes or the issue guid; carries the cuts', () => {
    const t = tour({ steps: [{ id: 's', camera: cam, notes: 'SECRET budget', topicGuid: 'TOPIC', clippingPlanes: [{ location: { x: 1, y: 2, z: 3 }, direction: { x: 0, y: 1, z: 0 } }] }] })
    expect(JSON.stringify(tourToPayload(t))).not.toMatch(/SECRET|TOPIC/)
    const back = payloadToTour(decodeTourPayload(encodeTourPayload(tourToPayload(t)))!)
    expect(back.steps[0].clippingPlanes).toEqual(t.steps[0].clippingPlanes)
    expect(back.steps[0].notes).toBeUndefined()
  })
})

describe('section cuts per stop', () => {
  const cut = [{ location: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } }]
  it('leaves the cuts alone unless some stop uses one', () => {
    const a = { id: 'a', camera: cam }, b = { id: 'b', camera: cam, clippingPlanes: cut }
    expect(planesForStop(tour({ steps: [a] }), a)).toBeUndefined()
    expect(planesForStop(tour({ steps: [a, b] }), a)).toEqual([])
    expect(planesForStop(tour({ steps: [a, b] }), b)).toBe(cut)
  })
})

describe('saved presentations', () => {
  beforeEach(() => localStorage.clear())
  const saved = (p: Partial<SavedPresentation> = {}): SavedPresentation => ({ id: 'p', tour: tour({ id: 'p' }), templateId: null, items: [], models: ['a.ifc'], modelFiles: {}, updatedAt: '2026-12-01', ...p })
  it('round-trips without snapshots and survives garbage', () => {
    savePresentation(saved({ items: [item({ viewpoint: { guid: 'v', snapshotBase64: 'data:big', cameraPosition: { x: 0, y: 0, z: 0 }, cameraDirection: { x: 1, y: 0, z: 0 } } })] }))
    expect(localStorage.getItem('ifc-presentations:v1')).not.toContain('data:big')
    expect(loadPresentations()[0].items[0].viewpoint?.cameraPosition).toEqual({ x: 0, y: 0, z: 0 })
    localStorage.setItem('ifc-presentations:v1', '[{"id":"x","tour":{"steps":[{"camera":{}}]}},5,null]')
    expect(loadPresentations()).toEqual([])
    localStorage.setItem('ifc-presentations:v1', '{bad')
    expect(loadPresentations()).toEqual([])
  })
  it('puts the ones for the open model first', () => {
    const l = sortForModels([saved({ id: 'other', models: ['z.ifc'], updatedAt: '2026-12-10' }), saved({ id: 'mine' })], ['a.ifc'])
    expect(l.map((p) => p.id)).toEqual(['mine', 'other'])
  })
  it('ties highlights back by file name and drops them when the model is not open', () => {
    const t = tour({ steps: [{ id: 's', camera: cam, modelId: 'old', highlightedExpressIds: [5] }] })
    expect(relinkModels(t, { old: 'a.ifc' }, [{ id: 'new', fileName: 'a.ifc' }]).steps[0]).toMatchObject({ modelId: 'new', highlightedExpressIds: [5] })
    expect(relinkModels(t, { old: 'a.ifc' }, [{ id: 'new', fileName: 'b.ifc' }]).steps[0].highlightedExpressIds).toBeUndefined()
  })
  it('autosaves, reopens with items as earlier ones, and another tour starts clean', () => {
    const stop = startAutosave()
    usePresentationStore.getState().setTour(tour({ id: 'live' }))
    useMeetingStore.getState().start()
    useMeetingStore.getState().addItem({ kind: 'action', text: 'Check' })
    stop()
    expect(loadPresentations().map((p) => [p.id, p.items.length])).toEqual([['live', 1]])
    usePresentationStore.getState().setTour(tour({ id: 'next' }))
    expect(useMeetingStore.getState().items).toEqual([])
    useMeetingStore.getState().open(loadPresentations()[0])
    expect(useMeetingStore.getState()).toMatchObject({ startedAt: null })
    expect(useMeetingStore.getState().items).toHaveLength(1)
    deletePresentation('live')
    expect(loadPresentations()).toEqual([])
  })
})
