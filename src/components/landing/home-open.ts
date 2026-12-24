// ─── Home page: open, look around, read, measure ─────────────────────────────
// People arrive searching for a viewer («ifc viewer», «ifc datei öffnen», «ouvrir
// un fichier ifc»), so the first sections after the hero answer that: what
// you do with a file here, how to export one from your program, samples to open,
// and, when SPEED_PUBLISHED is on, how long opening takes. The page (HomeOpen.tsx) and the static first paint
// (scripts/seo/home-open-html.ts) both read this file.
//
// Menu names are quoted from each vendor's own help, in the reader's language
// where the vendor publishes it (PROGRAMS links the page). Re-read it before
// changing a version. Portuguese and Thai readers get the menus the vendor
// documents: Brazilian Portuguese or English when there is nothing closer.

import type { HomeLang } from './home-copy'
import { OPEN_COPY_1 } from './home-open-copy-1'
import { OPEN_COPY_2 } from './home-open-copy-2'

/** The four captures, in page order. `properties` is described in home-showcase.ts. */
export type UseShot = 'section' | 'properties' | 'measure' | 'together'
export const USE_ORDER: UseShot[] = ['section', 'properties', 'measure', 'together']

export type ProgramId = 'revit' | 'archicad' | 'tekla' | 'civil3d' | 'allplan'
/** The version whose help was read (24 December 2026), and the page. */
export const PROGRAMS: Array<{ id: ProgramId; name: string; help: string }> = [
  { id: 'revit', name: 'Revit 2026', help: 'https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-14037C31-EBAD-41A8-9099-E6DD65BB626E.htm' },
  { id: 'archicad', name: 'Archicad 29', help: 'https://help.graphisoft.com/AC/29/INT/_AC29_Help/121_IFC/121_IFC-4.htm' },
  { id: 'tekla', name: 'Tekla Structures 2026', help: 'https://help.trimble.com/doc/tekla-structures/2026/int_exporting_into_ifc' },
  { id: 'civil3d', name: 'Civil 3D 2026', help: 'https://help.autodesk.com/cloudhelp/2026/ENU/Civil3D-IFC/files/GUID-D2711E3E-F990-4D76-B31C-30E321697C04.htm' },
  { id: 'allplan', name: 'Allplan 2026', help: 'https://help.allplan.com/Allplan/2026-0/1033/Allplan/371013.htm' },
]

export type SampleId = 'steel' | 'vela' | 'vienna' | 'cras'
/** Real files on our own host. `mb` as the viewer shows it (1 MB = 1,048,576 bytes). */
export const SAMPLES: Array<{ id: SampleId; files: string[]; mb: number; schema: string; thumb: string }> = [
  { id: 'steel', files: ['/models/steel-demo/steel-hall.ifc'], mb: 0.2, schema: 'IFC4', thumb: '/images/home/sample-steel.webp' },
  { id: 'vela', files: ['A', 'S', 'M'].map((d) => `/models/hotel-vela/BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`), mb: 6.6, schema: 'IFC4', thumb: '/images/home/sample-vela.webp' },
  { id: 'vienna', files: ['/models/tuwien-vienna/vienna-apartment-building.ifc'], mb: 12.9, schema: 'IFC4', thumb: '/images/home/sample-vienna.webp' },
  { id: 'cras', files: ['/models/cras/model.ifc'], mb: 63.2, schema: 'IFC2x3', thumb: '/images/home/sample-cras.webp' },
]

/** Link that opens a sample in the viewer, from the home in `lang`. */
export function sampleHref(lang: HomeLang, id: SampleId): string {
  return `${lang === 'en' ? '' : `${lang}/`}?model=${SAMPLES.find((s) => s.id === id)!.files.join(',')}`
}

/**
 * The table of opening times is off, on the page and in the static HTML: on
 * 24 December 2026 two sets of runs disagreed too much (Shanghai Tower took 17
 * to 32 s). Turn it on with medians from an idle machine.
 */
export const SPEED_PUBLISHED: boolean = false

/**
 * Opening times measured on the live site, 24 December 2026: median of six
 * runs, file dropped from disk, new browser profile. The files are copies with
 * another date in their header, so the prepared geometry we ship for our own
 * samples (public/models-frag, matched by content) was not used. `elements`
 * counts building elements in the file. To measure again, on an idle machine:
 * node scripts/seo/landing-captures/measure-opening.cjs
 */
export const SPEED: Array<{ file: string; mb: number; elements: number; seconds: number }> = [
  { file: 'helsinki-cathedral.ifc', mb: 1, elements: 273, seconds: 4.5 },
  { file: 'helsinki-central-station.ifc', mb: 6.5, elements: 860, seconds: 6.8 },
  { file: 'vienna-apartment-building.ifc', mb: 12.9, elements: 3146, seconds: 10.0 },
  { file: 'cras-labs.ifc', mb: 63.2, elements: 203, seconds: 11.1 },
  { file: 'shanghai-tower.ifc', mb: 89.9, elements: 2173, seconds: 16.5 },
]

type Steps = [string, string, string]
interface Qa { q: string; a: string; link: string }

export interface OpenCopy {
  use: {
    title: string
    lead: string
    /** Under the pictures: what is free. */
    free: string
    pricing: string
    clip: { alt: string; caption: string }
    items: Record<Exclude<UseShot, 'properties'>, { title: string; body: string; alt: string }>
  }
  programs: {
    title: string
    intro: string
    steps: Record<ProgramId, Steps>
    /** After any of the five. */
    then: string
    /** File size, memory, phones. */
    limits: string
    help: string
    which: Qa
    what: Qa
  }
  samples: { title: string; body: string; items: Record<SampleId, { name: string; body: string }>; open: string }
  speed: { title: string; body: string; head: [string, string, string, string]; how: string; machine: string; method: string }
}

export const OPEN_COPY = { ...OPEN_COPY_1, ...OPEN_COPY_2 } as Record<HomeLang, OpenCopy>

/** A number as the language writes it. */
export function num(lang: HomeLang, n: number, digits = 0): string {
  return n.toLocaleString(lang === 'th' ? 'en' : lang, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: 'always' as never })
}
