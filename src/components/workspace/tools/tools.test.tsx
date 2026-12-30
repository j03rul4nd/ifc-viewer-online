// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FUNCTIONS } from '../../covers/functions'
import { NOT_YET, ROUND_NAV, SAMPLE_ONLY, SECTIONS, forOwn, forRound } from '../registry'
import { withOwnProjects, scenarioData } from '../sample-data'
import { ALL_TOOLS, GOALS, toolsFor } from './list'
import ToolsPage from './ToolsPage'

const actions = { go() {}, newJob() {}, topUp() {}, buy() {}, contact() {}, openProject() {}, tour() {} }
const own = SECTIONS.map(forRound).flatMap((s) => forOwn(s, true))

describe('the tools', () => {
  it('every section that is not in the menu nor of the account is a tool, once', () => {
    // The list of issues is Work, and its address opens it there.
    const rest = SECTIONS.filter((s) => s.group !== 'account' && s.id !== 'issues' && !ROUND_NAV.includes(s.id)).map((s) => s.id)
    expect(ALL_TOOLS.flatMap((t) => t.section ?? []).sort()).toEqual([...rest].sort())
    expect(new Set(ALL_TOOLS.map((t) => t.id)).size).toBe(ALL_TOOLS.length)
  })
  it('each one says what you get, and opens somewhere', () => { for (const t of ALL_TOOLS) { expect(t.fn ? FUNCTIONS[t.fn].says : t.says, t.id).toBeTruthy(); expect(!!t.section !== !!t.inProject, t.id).toBe(true); expect(GOALS.some((g) => g.id === t.goal), t.id).toBe(true) } })
  it('what only shows invented data, or is to come, has no card', () => {
    const here = toolsFor(own, true)
    for (const t of here) if (t.section) { expect(SAMPLE_ONLY.has(t.section), t.id).toBe(false); expect(NOT_YET.has(t.section), t.id).toBe(false); expect(t.def?.soon, t.id).toBeFalsy() }
    expect(here.map((t) => t.id)).toEqual(['compare', 'clashes', 'jobs', 'quality', 'photos', 'minutes', 'scenes', 'files', 'certificates', 'value'])
    expect(toolsFor(own, false).some((t) => t.id === 'photos')).toBe(false)
  })
  it('the page: one title, one field, a card for each one', () => {
    const html = renderToStaticMarkup(createElement(ToolsPage, { data: withOwnProjects(scenarioData('active'), [], 'Me'), actions, visible: own }))
    expect(html.match(/<h1/g)).toHaveLength(1); expect(html.match(/data-testid="tool"/g)).toHaveLength(toolsFor(own, false).length)
    expect(html).toContain('href="/workspace/files"'); expect(html).not.toMatch(/Integrations|Middleware|Soon/)
  })
})
