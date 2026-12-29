// ─── What a client page takes to the net ─────────────────────────────────────
// Only what the client reads: the page as it is written, the versions of its
// projects with their date and their number, and small pictures. No IFC, no
// names of files, no findings, nobody of the team who is not the contact.

import type { FileScene } from '../workspace/cde/file-scenes'
import { localCdeStore } from '../workspace/cde/store'
import { viewThumbKey } from '../workspace/scenes/views'
import type { SampleProject } from '../../components/workspace/sample-data'
import { sanitizePage, type ClientPage } from './config'

export interface PublishedPage {
  v: 1
  lang: string
  page: ClientPage
  projects: SampleProject[]
  /** Issues somebody follows that are still open. */
  open?: number
  scene: FileScene | null
}
const MAX_VIEWS = 5

/** Without the pictures of the views, which are read apart. */
export function toPublish(page: ClientPage, projects: readonly SampleProject[], scene: FileScene | undefined, open: number | undefined, lang: string): PublishedPage {
  return {
    v: 1, lang,
    // Its name inside and its last hour are of the studio.
    page: { ...page, name: '', slug: 'page', blocks: page.blocks.filter((b) => b !== 'documents'), statusAt: page.statusAt || page.updatedAt, updatedAt: '' },
    projects: projects.map((p) => ({ id: p.id, name: p.name, client: '', discipline: p.discipline, versions: p.versions.map((v) => ({ ...(v.stream ? { stream: v.stream, model: v.model } : {}), label: v.label, date: v.date, score: v.score, issues: v.issues, newIssues: 0, fixedIssues: 0 })) })),
    ...(open === undefined ? {} : { open }),
    scene: scene ? { id: scene.id, name: scene.name, fileIds: [], map: false, terrain: false, created: '', views: (scene.views ?? []).slice(0, MAX_VIEWS).map((v) => ({ id: v.id, name: v.name } as NonNullable<FileScene['views']>[number])) } : null,
  }
}
export async function hashOf(p: PublishedPage): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(p))))].map((x) => x.toString(16).padStart(2, '0')).join('')
}

async function small(b: Blob, side: number): Promise<string> {
  const img = await createImageBitmap(b), k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); img.close()
  return c.toDataURL('image/jpeg', 0.82)
}
/** The pictures of its views, inside: the first is the large one. One that cannot be read is left out, not the page. */
export async function withPictures(p: PublishedPage, own: FileScene | undefined): Promise<PublishedPage> {
  if (!p.scene?.views?.length) return p
  const views = await Promise.all(p.scene.views.map(async (v, i) => {
    const b = await localCdeStore.getBlob(viewThumbKey(v.id)).catch(() => null), kept = own?.views?.find((x) => x.id === v.id)?.thumb
    const thumb = b ? await small(b, i ? 560 : 1600).catch(() => undefined) : kept
    return { ...v, ...(thumb ? { thumb } : {}) }
  }))
  return { ...p, scene: { ...p.scene, views: views.filter((v) => v.thumb) } }
}

const text = (v: unknown, most: number): string => (typeof v === 'string' ? v.slice(0, most) : ''), count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const picture = (v: unknown): string | undefined => (typeof v === 'string' && /^(data:image\/(jpeg|png|webp);base64,|\/[\w./-]+$)/.test(v) ? v : undefined)
/** What comes from the net is somebody else's: only what the page knows how to draw goes in. */
export function readPublished(raw: unknown): PublishedPage | null {
  const r = raw as Partial<PublishedPage> | null, page = r?.v === 1 ? sanitizePage(r.page) : null
  if (!r || !page) return null
  const s = r.scene as FileScene | null | undefined
  return {
    v: 1, lang: /^[a-z]{2}$/.test(String(r.lang)) ? r.lang! : 'en', page,
    projects: (Array.isArray(r.projects) ? r.projects : []).slice(0, 200).map((p) => ({ id: text(p.id, 80), name: text(p.name, 200), client: '', discipline: text(p.discipline, 200), versions: (Array.isArray(p.versions) ? p.versions : []).map((v) => ({ ...(v.stream && v.model ? { stream: text(v.stream, 80), model: v.model } : {}), label: text(v.label, 80), date: text(v.date, 40), score: count(v.score), issues: count(v.issues), newIssues: 0, fixedIssues: 0 })) })),
    ...(typeof r.open === 'number' ? { open: r.open } : {}),
    scene: s && Array.isArray(s.views) ? { id: text(s.id, 80), name: text(s.name, 200), fileIds: [], map: false, terrain: false, created: '', views: s.views.slice(0, MAX_VIEWS).flatMap((v) => { const thumb = picture(v.thumb); return thumb ? [{ id: text(v.id, 80), name: text(v.name, 200), thumb } as NonNullable<FileScene['views']>[number]] : [] }) } : null,
  }
}
/** Dark until there is a server behind it; the address and the button open together. */
export const clientPagesOpen = (): boolean => import.meta.env.VITE_FEATURE_CLIENT_PAGES === 'true'
export const clientPageUrl = (origin: string, token: string): string => `${origin}/client-page#t=${token}`
export const clientToken = (hash: string): string => /(?:^#|&)t=(pag_[a-z0-9]{32})(?:&|$)/.exec(hash)?.[1] ?? ''
