// @vitest-environment jsdom
// The brand is kept in this browser when the server of a connected account does not keep it yet.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { loadCompanyBrand } from '../../../lib/brand/company-brand'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const answer = vi.hoisted(() => ({ code: 'service_disabled' }))
vi.mock('../../../hooks/usePaidQuery', async (o) => ({ ...(await o<object>()), usePaidDataSource: () => 'cloud' }))
vi.mock('../../../lib/cloud/paid-client', async (o) => { const m = await o<{ paidApi: object }>(), no = async () => ({ ok: false, error: { code: answer.code } }); return { ...m, paidApi: { ...m.paidApi, branding: no, setBranding: no, clearBranding: no } } })
const { default: BrandSettings } = await import('./BrandSettings')

const saveAs = async (name: string): Promise<string | undefined> => {
  const box = document.createElement('div'); document.body.append(box); const root = createRoot(box)
  await act(async () => { root.render(<BrandSettings go={() => {}} plan="reception" />) })
  const input = box.querySelector('input:not([type=file]):not([type=color])') as HTMLInputElement
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, name); input.dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => { [...box.querySelectorAll('button')].find((b) => /^Save/.test(b.textContent ?? ''))!.click() })
  act(() => root.unmount()); box.remove(); return loadCompanyBrand()?.name
}
it('off on the server: it stays here', async () => { expect(await saveAs('Estudio Nogal')).toBe('Estudio Nogal') })
it('a server that failed: nothing changes, as it says', async () => { answer.code = 'network'; expect(await saveAs('Another')).toBe('Estudio Nogal') })
