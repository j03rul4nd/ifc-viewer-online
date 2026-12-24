import { describe, expect, it } from 'vitest'
import { mailHref, mailText, SUPPORT_EMAIL } from './support-mail'

const body = (href: string): string => new URLSearchParams(href.split('?')[1]).get('body')!

describe('a request to support', () => {
  it('goes to our address with what was written and the details that were left on', () => {
    const { href, cut } = mailHref(' No abre & falla ', mailText('Se queda a 0 %\n¿Por qué? ', { Screen: '/workspace/jobs' }))
    expect([href.startsWith(`mailto:${SUPPORT_EMAIL}?`), cut, new URLSearchParams(href.split('?')[1]).get('subject')]).toEqual([true, false, 'No abre & falla'])
    expect(body(href)).toBe('Se queda a 0 %\r\n¿Por qué?\r\n--\r\nScreen: /workspace/jobs')
    expect(mailText('Hola', {})).toBe('Hola')
  })
  it('a long one is cut without breaking a letter, and says so', () => {
    const { href, cut } = mailHref('x', '壁😀'.repeat(2000))
    expect([cut, href.length <= 1900, href.length > 1800]).toEqual([true, true, true])
    expect(body(href).endsWith('…')).toBe(true)
    expect(body(href)).not.toContain('\uFFFD')
  })
})
