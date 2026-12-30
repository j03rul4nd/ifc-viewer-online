// @vitest-environment jsdom
// The pages that open from Tools: short with the round on, and with it off word
// for word the ones of before.
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import type { SectionProps } from '../registry'
import { scenarioData, withOwnProjects } from '../sample-data'
import DataSources from '../sections/DataSources'
import DeliveryQa from '../sections/DeliveryQa'
import Files from '../sections/Files'
import Jobs from '../sections/Jobs'
import Quality from '../sections/Quality'
import Scenes from '../sections/Scenes'
import Workflows from '../sections/Workflows'
import { RoundContext } from '../sections/round/on'

const sample = scenarioData('active'), bare = withOwnProjects(sample, [], 'Ana', 'Casa')
const actions = { go: () => undefined, newJob: () => undefined } as unknown as SectionProps['actions']
const see = (C: ComponentType<SectionProps>, on: boolean, data = bare): string =>
  renderToStaticMarkup(createElement(RoundContext.Provider, { value: on }, createElement(C, { data, actions }))).replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, '’')
beforeEach(() => { localStorage.clear() })

describe('with the round on', () => {
  it('no page says where things are kept, nor explains itself in two lines', () => {
    for (const C of [Files, Jobs, Scenes, DataSources, DeliveryQa, Workflows]) expect(see(C, true), C.name).not.toMatch(/this device|this browser|your browser|never leave|not uploaded/)
  })
  it('nothing to judge is an empty page, and never invented versions', () => {
    expect(see(Quality, true)).toContain('Nothing to check yet'); expect(see(Quality, true)).not.toContain('HCA')
    // The guided demo says that it is one, and keeps them.
    expect(see(Quality, true, sample)).toContain('HCA')
  })
  it('the made-up folder is only for who has nothing of their own', () => {
    expect(see(Jobs, true)).toContain('Try the example folder')
    expect(see(Jobs, true, { ...bare, projects: sample.projects })).not.toContain('Try the example folder')
  })
  it('three zeros are not shown', () => expect(see(DeliveryQa, true)).not.toContain('Gate policies'))
})

it('with the round off, what was there is there', () => {
  for (const [C, said] of [
    [Files, ['Your project files in one place', 'Assigned to me', 'Upload files']], [Scenes, ['Models, scans and data, framed to show something', 'It opens in seconds and stays on this device']],
    [DataSources, ['set up once, reused everywhere', 'You test it before saving']], [DeliveryQa, ['The checks that run before a model reaches you', 'Gate policies', 'In this browser']],
    [Workflows, ['Typical jobs step by step']], [Quality, ['Every upload is validated', 'HCA']], [Jobs, ['Cloud jobs']],
  ] as const) for (const x of said) expect(see(C, false), `${C.name}: ${x}`).toContain(x)
})
