import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { UNSUBSCRIBE_PLACEHOLDER, isWebLink, renderLetter, type Letter } from './letter'
import UnsubscribePage, { unsubscribeToken } from './UnsubscribePage'
import { mailError, reachable } from './ClientMailLive'
import { unsubscribeByLink, type ApiContact } from '../../../../lib/cloud/paid-client'
import { SECTIONS } from '../../registry'

const letter: Letter = { company: 'Estudio <Norte>', headline: 'Model accepted', body: 'Hello,\n\nFirst line\nsecond line', accent: '#1f4e79', lang: 'es' }

describe('the letter a client receives', () => {
  it('carries the unsubscribe placeholder in both versions, in the contact\'s language', () => {
    const r = renderLetter(letter)
    expect(r.html.split(UNSUBSCRIBE_PLACEHOLDER)).toHaveLength(2)
    expect(r.text).toContain(`Darte de baja: ${UNSUBSCRIBE_PLACEHOLDER}`)
  })
  it('escapes what people write and keeps their paragraphs', () => {
    const r = renderLetter({ ...letter, body: '<script>x</script>\n\nA & B', result: { file: '"><img src=x>.ifc', score: 91.4 } })
    expect(r.html).not.toMatch(/<script>|<img/)
    expect(r.html).toContain('Estudio &lt;Norte&gt;')
    expect(r.html).toContain('91/100')
    expect(r.text).toContain('A & B')
  })
  it('shows no figure that was not given', () => {
    const r = renderLetter(letter)
    expect(r.html).not.toMatch(/\/100|Llevant|Marta/)
    expect(renderLetter({ ...letter, result: { file: 'a.ifc', score: null } }).text).not.toContain('/100')
  })
  it('a button only leads to a web address', () => {
    expect(isWebLink('https://example.com/x')).toBe(true)
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'example.com', '']) expect(isWebLink(bad)).toBe(false)
    expect(renderLetter({ ...letter, button: { label: 'Open', href: 'javascript:alert(1)' } }).html).not.toContain('javascript')
  })
})

describe('who can be written to', () => {
  const c = { id: '1', email: 'a@b.c', name: null, lang: 'es', consent_at: '2026-12-01', consent_source: 'contract', unsubscribed_at: null, created_at: '' } as ApiContact
  it('agreed and has not left', () => {
    expect(reachable(c)).toBe(true)
    expect(reachable({ ...c, consent_at: null })).toBe(false)
    expect(reachable({ ...c, unsubscribed_at: '2026-12-02' })).toBe(false)
  })
  it('explains the answers a person can act on', () => {
    const mx = (t: string) => t
    expect(mailError('quota_exceeded', mx)).toMatch(/no e-mails left/)
    expect(mailError('consent_required', mx)).toMatch(/consent/)
  })
  it('is open to Pro', () => expect(SECTIONS.find((s) => s.id === 'mail')!.requires).toBe('pro'))
})

describe('/unsubscribe/', () => {
  const token = `uns_${'a2'.repeat(16)}`
  it('reads only a well-formed token from the hash', () => {
    expect(unsubscribeToken(`#t=${token}`)).toBe(token)
    expect(unsubscribeToken('#t=uns_short')).toBe('')
    expect(unsubscribeToken(`#x=${token}`)).toBe('')
  })
  it('asks first: opening the link alone unsubscribes nobody', () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f)
    window.location.hash = `#t=${token}`
    expect(renderToStaticMarkup(createElement(UnsubscribePage))).toContain('Stop these e-mails?')
    expect(f).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
  it('posts the token, and tells a failure from a success', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.test')
    const f = vi.fn(async () => new Response('{}', { status: 200 })); vi.stubGlobal('fetch', f)
    expect(await unsubscribeByLink(token)).toEqual({ ok: true })
    expect((f.mock.calls[0] as unknown[])[0]).toBe('https://api.test/mail/unsubscribe')
    f.mockRejectedValueOnce(new Error('offline'))
    expect(await unsubscribeByLink(token)).toEqual({ ok: false })
    vi.unstubAllGlobals(); vi.unstubAllEnvs()
  })
})
