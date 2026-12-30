// @vitest-environment jsdom
// The validation panel with one, two and three models: whose score is on screen,
// and whose travels in the share link, the badge and Copy for AI.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../i18n'

const copied = vi.hoisted(() => vi.fn(async (_: string) => undefined))
vi.mock('./project/ProjectOverview', () => ({ default: () => null }))

import ValidationPanel from './ValidationPanel'
import { composeMultiModelResult, calculateQualityScore } from '../lib/validator'
import { useSceneStore } from '../stores/sceneStore'
import { useUIStore } from '../stores/uiStore'
import { useValidationStore } from '../stores/validationStore'
import type { ValidationResult } from '../types'

const FILES = { a: 'Alpha.ifc', b: 'Beta.ifc', c: 'Gamma.ifc' } as const
type Id = keyof typeof FILES
const own = (modelId: Id, n: number): ValidationResult => {
  const issues = Array.from({ length: n }, (_, i) => ({
    id: `${modelId}${i}`, ruleId: ['RULE_DUPLICATE_GUID', 'RULE_EMPTY_NAME'][i % 2], severity: 'error' as const, expressId: i + 1,
    globalId: `${modelId}g${i}`, ifcClass: 'IfcWall', elementName: 'w', message: 'x', path: [], autoFixable: false, modelId,
  }))
  const base = { issues, stats: { total: n, errors: n, warnings: 0, info: 0, byRule: { RULE_DUPLICATE_GUID: n } }, durationMs: 5 }
  return { ...base, qualityScore: calculateQualityScore(base) }
}
const OWN: Record<Id, ValidationResult> = { a: own('a', 1), b: own('b', 9), c: own('c', 40) }

let host: HTMLDivElement
let root: Root
const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text) || b.title === text)
const load = async (ids: Id[]) => {
  const cached = Object.fromEntries(ids.map((id) => [id, OWN[id]]))
  useSceneStore.setState({ models: ids.map((id) => ({ id, fileName: FILES[id], elementCount: 1, categories: [] })) as never, activeModelId: ids[0] })
  useValidationStore.setState({ cachedResultsByModel: cached, result: composeMultiModelResult(cached, ids), validationStatus: 'complete' })
  await act(async () => { root.render(<ValidationPanel />) })
}
const copyForAi = async () => {
  copied.mockClear()
  const b = button(i18n.t('validation:actions.copyForAi')) ?? button(i18n.t('validation:actions.copyForAiTitle'))
  expect(b).toBeTruthy()
  await act(async () => { b!.click() })
  return String(copied.mock.calls[0]?.[0])
}

const shared = async () => {
  copied.mockClear()
  await act(async () => { (button(i18n.t('validation:actions.shareReportTitle')) ?? button(i18n.t('validation:actions.shareReport')))!.click() })
  const url = decodeURIComponent(String(copied.mock.calls[0]?.[0])).replace(/-/g, '+').replace(/_/g, '/')
  return JSON.parse(atob(/(?:#report=|[?&]d=)([A-Za-z0-9+/=]+)/.exec(url)![1])) as { file: string; score: number }
}

beforeEach(async () => {
  await i18n.loadNamespaces(['validation', 'toolbar'])
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('null')))
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copied } })
  useValidationStore.getState().reset()
  useUIStore.setState({ validationPanelOpen: true })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('one model: no label, its own score', async () => {
  await load(['a'])
  expect(host.querySelector('[data-testid="score-scope"]')).toBeNull()
  expect(await copyForAi()).toMatch(new RegExp(`Score: ${OWN.a.qualityScore}/100[^]*File: Alpha.ifc`))
  expect(await shared()).toMatchObject({ file: 'Alpha.ifc', score: OWN.a.qualityScore })
})

it.each([[['a', 'b']], [['a', 'b', 'c']]] as Id[][][])('several models (%s): the joint score says how many; a picked model has its own', async (ids) => {
  await load(ids)
  const scope = () => host.querySelector('[data-testid="score-scope"]')!
  expect(scope().textContent).toContain(`${ids.length} models`)
  expect(await copyForAi()).toContain(`Files: ${ids.length} models`)
  expect(await shared()).toMatchObject({ file: `${ids.length} models`, score: useValidationStore.getState().result!.qualityScore })
  await act(async () => { button('Beta')!.click() })
  expect(scope().textContent).toContain('Beta')
  expect(scope().parentElement!.textContent).toContain(`9E${OWN.b.qualityScore}`)
  expect(await shared()).toMatchObject({ file: 'Beta.ifc', score: OWN.b.qualityScore })
})
