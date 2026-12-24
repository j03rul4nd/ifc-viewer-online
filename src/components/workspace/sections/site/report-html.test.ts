import { describe, expect, it } from 'vitest'
import { reportHtml, reportText, type ReportPage } from './report-html'

const d: ReportPage = { title: 'Report <b>', sub: 'Tuesday', written: ['Sealed "it"\n<script>alert(1)</script>'], out: { title: 'Out', none: 'Nothing', items: [{ what: 'Mecánica 4', why: 'Chain <i>', since: 'since Thursday' }] }, walks: { title: 'Walks', items: ['24 panoramas'] }, photos: { title: 'Photos', groups: [{ level: 'Hall', places: [{ name: 'Room 2', count: '2 photos', photos: [{ src: 'data:image/jpeg;base64,AAAA', under: '01:12', note: 'Fire <seal>' }, { src: 'data:text/html,x"onerror="1', under: '01:13', note: '' }] }] }] }, foot: '' }
describe('the report to take away', () => {
  it('nothing that somebody wrote is a tag, and only a picture is a picture', () => { const h = reportHtml(d, { studio: 'S', logo: null }, 'es'); expect(h).not.toContain('<script>'); expect(h).not.toContain('<seal>'); expect(h).not.toContain('onerror="1'); expect(h.match(/<img/g)).toHaveLength(1); expect(h).toContain('<html lang="es">'); expect(h).not.toMatch(/https?:\/\//) })
  it('as a message it says the same without pictures', () => { expect(reportText(d)).toContain('- Mecánica 4: Chain <i> (since Thursday)'); expect(reportText(d)).toContain('- Room 2 · 2 photos: Fire <seal>') })
  it('with nothing broken it says who said nothing', () => { expect(reportText({ ...d, out: { ...d.out, items: [] } })).toContain('Nothing') })
})
