// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ProxyFixPreview from './ProxyFixPreview'
import type { ProxyProbeResult } from '../../workers/probes/proxy'

const probe: ProxyProbeResult = {
  kind: 'proxy', schema: 'IFC4', truncated: false,
  proxies: [
    { id: 1, name: 'Wall-01', objectType: '', typed: false },
    { id: 2, name: 'wall_2', objectType: '', typed: false },
    { id: 3, name: 'Door 1', objectType: '', typed: true, typeId: 50 },
  ],
  types: [{ id: 50, name: 'DT', proxyType: true, related: [3, 99] }],
}

describe('ProxyFixPreview', () => {
  it('shows one row per name stem and says why a typed proxy is skipped', () => {
    const html = renderToStaticMarkup(<ProxyFixPreview probe={probe} issues={[]} selection={null} onSelectionChange={() => {}} />)
    expect(html.match(/data-testid="proxy-fix-group"/g)).toHaveLength(1)
    expect(html).toContain('proxy-fix-skipped')
    expect(html).toContain('skip.type-outside')
  })
})
