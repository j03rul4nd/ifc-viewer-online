import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'

const session = vi.hoisted(() => ({ status: 'anonymous', email: null as string | null, getToken: null }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }) }))
vi.mock('../../stores/cloudAccountStore', () => ({ useCloudAccountStore: (pick: (s: typeof session) => unknown) => pick(session) }))
vi.mock('./JobResultPanel', () => ({ JobResultPanel: () => null, SendQuota: () => null, DELIVERABLES_PATH: '/' }))
vi.mock('../pricing/NotifyMeForm', () => ({ default: () => null }))

import LargeFragOffer from './LargeFragOffer'

const render = (): string => {
  const file = new File(['x'], 'tower.ifc')
  Object.defineProperty(file, 'size', { value: 90 * 1_048_576 })
  return renderToStaticMarkup(<LargeFragOffer file={file} source="failure" />)
}

const LOCALES = ['en', 'es', 'ca', 'de', 'fr', 'it', 'ja', 'pt', 'th', 'zh']
const read = (l: string): { large: Record<string, string> } => JSON.parse(readFileSync(`src/locales/${l}/honey-jobs.json`, 'utf8'))

describe('the conversion offer', () => {
  it('asks to sign in only when there is no session', () => {
    session.status = 'anonymous'
    expect(render()).toMatch(/large\.offer(?!SignedIn)/)
    session.status = 'signed-in'
    expect(render()).toContain('large.offerSignedIn')
    expect(render()).not.toMatch(/large\.offer(?!SignedIn)/)
  })

  it.each(LOCALES)('%s: signed-in copy exists, keeps the parameters and does not ask to sign in', (l) => {
    const { offer, offerSignedIn } = read(l).large
    expect(offerSignedIn).toBeTruthy()
    expect(offerSignedIn).not.toBe(offer)
    for (const p of ['{{name}}', '{{size}}', '150']) expect(offerSignedIn).toContain(p)
    expect(offerSignedIn).not.toMatch(/sign in|inicia ses|inicia la ses|melden sie sich|connectez-vous|accedi|サインイン|ログイン|inicie sess|เข้าสู่ระบบ|登录/i)
  })
})
