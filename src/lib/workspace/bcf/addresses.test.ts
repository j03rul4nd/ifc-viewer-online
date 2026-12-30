import { expect, it } from 'vitest'
import { addressesIn } from './addresses'

const m = (t: string): string => `<Markup><Topic Guid="g">${t}</Topic></Markup>`
it('the addresses of each version of the format, once, and only the ones of the web can be pressed', () => {
  const two = m('<ReferenceLink>https://example.org/a?b=1&amp;c=2</ReferenceLink><ReferenceLink>https://example.org/a?b=1&amp;c=2</ReferenceLink><ReferenceLink>javascript:alert(1)</ReferenceLink><DocumentReference isExternal="true"><ReferencedDocument>http://example.org/plan.pdf</ReferencedDocument><Description>The plan</Description></DocumentReference><DocumentReference isExternal="false"><ReferencedDocument>../inside.pdf</ReferencedDocument></DocumentReference>')
  expect(addressesIn({ markup: two, v: '2.1' })).toEqual([{ to: 'https://example.org/a?b=1&c=2', url: 'https://example.org/a?b=1&c=2' }, { to: 'javascript:alert(1)' }, { to: 'http://example.org/plan.pdf', url: 'http://example.org/plan.pdf', text: 'The plan' }])
  const three = m('<ReferenceLinks><ReferenceLink>https://example.org/x</ReferenceLink></ReferenceLinks><DocumentReferences><DocumentReference Guid="1"><Url>https://example.org/y</Url></DocumentReference><DocumentReference Guid="2"><DocumentGuid>z</DocumentGuid></DocumentReference></DocumentReferences>')
  expect(addressesIn({ markup: three, v: '3.0' }).map((x) => x.to)).toEqual(['https://example.org/x', 'https://example.org/y']); expect(addressesIn(undefined)).toEqual([]); expect(addressesIn({ markup: '<broken', v: '2.1' })).toEqual([])
})
