// ─── Which documents go ──────────────────────────────────────────────────────
// Giving one too many cannot be undone, and one that is missing can be given
// tomorrow. At first only the ones that somebody linked to something of the job
// are ticked: a contract or an invoice hangs from nothing.

import { isVideo } from '../../evidence/video'
import { lookOf, spotsOf } from '../../evidence/spots'
import { saidOf } from '../../evidence/facts'
import type { Proof, TableJoin } from '../../evidence/types'
import type { Issue } from '../issues/model'
import type { Job, Paper } from './job'

const TRACK = /\.(srt|gpx|kml|kmz|tcx|fit|nmea|igc)$/i
/** Small films of a drone or a sports camera, and pictures as the camera made them, that nobody here can clean. */
const RAW = /\.(lrf|lrv|dng|tiff?|hei[cf]|avif|cr[23]|nef|arw|raf|orf|rw2)$/i
type Its = Pick<Proof, 'name' | 'type' | 'kind'>
/** By its name and its type too: attached with the paper clip, a video is a document like any other. */
export const isFilm = (p: Its): boolean => p.kind === 'video' || lookOf(p.name) === 'video' || isVideo(p) || /\.lr[fv]$/i.test(p.name)
export const isTrack = (p: Pick<Proof, 'name'>): boolean => TRACK.test(p.name)
/** It can say where it was recorded, and nothing in it can be covered. */
export const saysWhere = (p: Its): boolean => isFilm(p) || isTrack(p) || RAW.test(p.name)

/** A table whose rows are of pieces of the model. */
export const joinOf = (p: Pick<Proof, 'said'>): TableJoin | null => saidOf(p, 'table')?.value ?? null
export const isLinked = (p: Pick<Proof, 'id' | 'said'>, issues: readonly Issue[]): boolean => spotsOf(p).some((s) => s.to !== 'task') || !!joinOf(p) || issues.some((i) => i.site?.proof === p.id)
/** Or one that it takes the place of was: the paper that is good now is not left out because nobody linked it again. */
const lineOf = (p: Proof, later: Job['later']): Proof[] => [p, ...[...later.values()].flatMap((x) => (x.now.id === p.id ? [x.was] : []))]
const inUse = (p: Proof, { issues, later }: Pick<Job, 'issues' | 'later'>): boolean => lineOf(p, later).some((x) => isLinked(x, issues))
/** Linked by its rows and by nothing else: it was joined to work with it, not to give it, and tables of quantities have prices. */
const onlyRows = (p: Proof, { issues, later }: Pick<Job, 'issues' | 'later'>): boolean => lineOf(p, later).every((x) => !isLinked({ id: x.id, said: x.said.filter((s) => s.what !== 'table') }, issues))
/** Why it is not ticked at first. */
export const whyNot = (x: Paper, job: Pick<Job, 'issues' | 'later'>): 'not-here' | 'where' | 'older' | 'table' | 'loose' | null => (!x.from ? 'not-here' : saysWhere(x.p) ? 'where' : job.later.has(x.p.id) ? 'older' : !inUse(x.p, job) ? 'loose' : onlyRows(x.p, job) ? 'table' : null)
export const startsTicked = (job: Pick<Job, 'documents' | 'issues' | 'later'>): Set<string> => new Set(job.documents.filter((x) => whyNot(x, job) === null).map((x) => x.p.id))
