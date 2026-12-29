// What a rule found leads to the pieces, and not to the form of the rule.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { IdsElement, IdsSpecification } from '../../../../lib/ids/ids-types'
import { runOne } from './ask-results'
import type { ModelElements } from './model-elements'
import Result from './Result'
import { rulesT } from './rules-i18n'

vi.mock('../round/viewer/ReviewViewer', () => ({ default: () => null }))
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const is = (simpleValue: string) => ({ simpleValue })
const door = (n: number, rated: boolean): IdsElement => ({ expressId: n, ifcClass: 'IFCDOOR', name: `Door ${n}`, globalId: `g${n}`, attributes: { Name: `Door ${n}`, GlobalId: `g${n}` }, psets: rated ? { Pset_DoorCommon: { FireRating: 'EI30' } } : {}, storey: 'Ground' }) as IdsElement
const spec = (cls: string): IdsSpecification => ({ name: 'Fire', cardinality: 'required', applicability: [{ kind: 'entity', name: is(cls) }], requirements: [{ facet: { kind: 'property', propertySet: is('Pset_DoorCommon'), baseName: is('FireRating') }, cardinality: 'required' }] })
const r = ((t: string, v?: Record<string, unknown>) => rulesT('en', t, v as never)) as Parameters<typeof Result>[0]['r']
let box: HTMLDivElement, root: Root
beforeEach(() => { box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const show = (s: IdsSpecification, model: ModelElements): void => { act(() => root.render(<Result o={runOne(s, model.elements)} r={r} specs={[s]} model={model} title="Fire" />)) }

it('the ones that do not have it are one press away, by their name and only them', async () => {
  show(spec('IFCDOOR'), { name: 'casa.ifc', elements: [door(1, false), door(2, true), door(3, false)], bytes: 1, schema: 'IFC4' })
  const b = box.querySelector<HTMLButtonElement>('[data-testid="see-pieces"]')!
  expect(b.textContent).toBe('2 of 3 do not have it')
  act(() => b.click())
  await vi.waitFor(() => { if (!document.querySelector('[data-testid="pieces"]')) throw new Error('not yet') }, { timeout: 20_000 })
  const list = [...document.querySelectorAll('[data-testid="pieces"] li')].map((x) => x.textContent)
  expect(list).toHaveLength(2); expect(list[0]).toContain('Door 1'); expect(list[1]).toContain('Door 3'); expect(list[0]).toContain('g1')
})
it('a model without any is told that at least one is required, and there is nothing to open', () => {
  show(spec('IFCSPACE'), { name: 'casa.ifc', elements: [door(1, true)], bytes: 1, schema: 'IFC4' })
  expect(box.textContent).toBe('At least one is required, and your model has none'); expect(box.querySelector('button')).toBeNull()
})
