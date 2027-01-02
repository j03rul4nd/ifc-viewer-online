import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import path from 'path'
import { HOME_LANGS } from './home-copy'
import { STORY } from './home-story'
import { SHORT, WORKSPACE_COPY, clipFor, seeAll } from './home-workspace'
import { VIDEOS_COPY, videosPath } from '../../lib/videos/videos-page'
import { NOT_YET } from '../../../scripts/seo/not-yet'
import { storySectionsHtml, workspaceHtml } from '../../../scripts/seo/home-story-html'

const ROOT = path.resolve(__dirname, '..', '..', '..')

function strings(o: unknown): string[] {
  if (typeof o === 'string') return [o]
  if (o && typeof o === 'object') return Object.values(o).flatMap(strings)
  return []
}

describe('home workspace section', () => {
  it('every language has every line, no em dash, and does not say that the plans are still to open', () => {
    for (const l of HOME_LANGS) {
      const c = WORKSPACE_COPY[l]
      for (const s of strings(c)) {
        expect(s.trim(), l).not.toBe('')
        expect(s, l).not.toContain('—')
      }
      expect(c.film, l).toContain('{s}')
      for (const said of [c.label, c.body, VIDEOS_COPY[l].bottomP, STORY[l].paid.label, STORY[l].paid.body, STORY[l].paid.cta]) expect(said, l).not.toMatch(NOT_YET[l])
    }
  })

  it('shows one film and a button to the videos page that is generated', () => {
    for (const l of HOME_LANGS) {
      const all = seeAll(l)
      expect(all.href, l).toBe(videosPath(l))
      expect(existsSync(path.join(ROOT, 'public', all.href, 'index.html')), all.href).toBe(true)
      const html = workspaceHtml(l)
      expect(html, l).toContain(`${all.href}"`)
      expect(html.match(/<img /g)?.length, l).toBe(1)
    }
    const src = readFileSync(path.join(ROOT, 'src/components/landing/HomeStory.tsx'), 'utf8')
    const ws = src.slice(src.indexOf('export function WorkspaceSection'), src.indexOf('// ── 6.'))
    expect(ws.match(/<ClipPlayer /g)?.length).toBe(1)
    expect(ws).toContain('seeAll(l)')
  })

  it('plays the page language when recorded, else English, and every file exists', () => {
    for (const l of HOME_LANGS) {
      for (const id of ['launch', ...SHORT, 'film-door', 'ws-week'].filter((x) => clipFor(x, 'en'))) {
        const v = clipFor(id, l)
        expect(v, `${id} ${l}`).not.toBeNull()
        const recorded = existsSync(path.join(ROOT, 'public/media/launch', l, `${id}.mp4`))
        expect(v!.lang, `${id} ${l}`).toBe(recorded ? l : 'en')
        expect(existsSync(path.join(ROOT, 'public', v!.src)), v!.src).toBe(true)
        expect(existsSync(path.join(ROOT, 'public', v!.poster)), v!.poster).toBe(true)
      }
    }
    expect(clipFor('launch', 'es')!.lang).toBe('es')
  })

  it('loads nothing up front: lazy posters, video only after a click with preload none', () => {
    const src = readFileSync(path.join(ROOT, 'src/components/landing/HomeStory.tsx'), 'utf8')
    const ws = src.slice(src.indexOf('function ClipPlayer'), src.indexOf('// ── 6.'))
    expect(ws).toContain('preload="none"')
    expect(ws).toContain('loading="lazy"')
    expect(ws).toContain('useState(false)')
    for (const l of HOME_LANGS) {
      const html = workspaceHtml(l)
      expect(html, l).not.toContain('<video')
      expect(html.match(/<img /g)?.length, l).toBe((html.match(/loading="lazy"/g) ?? []).length)
    }
  })

  it('sits between trust and the paid step in the static first paint', () => {
    for (const l of HOME_LANGS) {
      const html = storySectionsHtml(l)
      const t = (s: string) => html.indexOf(s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'))
      expect(t(STORY[l].trust.title), l).toBeLessThan(t(WORKSPACE_COPY[l].title))
      expect(t(WORKSPACE_COPY[l].title), l).toBeLessThan(t(STORY[l].paid.title))
    }
  })
})
