// ─── Keeping the sketch ───────────────────────────────────────────────────────
// IndexedDB in this browser, nothing on a server. Float32Arrays and Blobs are
// stored as they are, so a save is cheap enough to run after every few strokes.
// Failures resolve to null or false: the studio must keep drawing in a private
// window, and says so instead of pretending the work was saved.

import type { SketchBrand } from './brand'
import { drawable } from '../photos/heic'
import { isSketchDoc } from './document'
import type { ReferenceImage, SketchDoc } from './types'

const DB = 'ifc-sketch-studio'
const DOCS = 'docs'
const IMAGES = 'images'
const CURRENT = 'current'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(DOCS)
      req.result.createObjectStore(IMAGES, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(store: string, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode)
      const req = op(tx.objectStore(store))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function loadDoc(): Promise<SketchDoc | null> {
  try {
    const raw = await run<unknown>(DOCS, 'readonly', (s) => s.get(CURRENT))
    return isSketchDoc(raw) ? raw : null
  } catch {
    return null
  }
}

export async function saveDoc(doc: SketchDoc): Promise<boolean> {
  try {
    await run(DOCS, 'readwrite', (s) => s.put(doc, CURRENT))
    return true
  } catch {
    return false
  }
}

/** What sits under the sketch: a model as GLB, or a sampled scan as plain points. */
export interface ContextPoints { positions: Float32Array; colors?: Uint8Array }

export type ContextItem =
  | { id: string; name: string; kind: 'mesh'; blob: Blob }
  | ({ id: string; name: string; kind: 'points' } & ContextPoints)

export const contextBytes = (item: ContextItem): number =>
  item.kind === 'mesh' ? item.blob.size : item.positions.byteLength + (item.colors?.byteLength ?? 0)

const CONTEXT = 'context'

export async function loadContext(): Promise<ContextItem[]> {
  try {
    const saved = await run<unknown>(DOCS, 'readonly', (s) => s.get(CONTEXT) as IDBRequest<unknown>)
    if (!Array.isArray(saved)) return []
    // Saved before items had a kind: a name and a GLB.
    return (saved as (ContextItem | { name: string; blob: Blob })[]).map((item, i) =>
      'kind' in item ? item : { id: `saved-${i}`, name: item.name, kind: 'mesh' as const, blob: item.blob })
  } catch {
    return []
  }
}

export async function saveContext(items: ContextItem[]): Promise<boolean> {
  try {
    await run<unknown>(DOCS, 'readwrite', (s) => (items.length ? s.put(items, CONTEXT) : s.delete(CONTEXT)) as IDBRequest<unknown>)
    return true
  } catch {
    return false
  }
}

/** A finished sketch waiting for the viewer's Clip Studio or cover studio to take it. */
export interface SketchOutbox { image?: Blob; video?: Blob; width: number; height: number }

const OUTBOX = 'outbox'

export async function saveOutbox(outbox: SketchOutbox): Promise<boolean> {
  try {
    const current = await loadOutbox()
    await run<unknown>(DOCS, 'readwrite', (s) => s.put({ ...current, ...outbox }, OUTBOX) as IDBRequest<unknown>)
    return true
  } catch {
    return false
  }
}

export async function loadOutbox(): Promise<SketchOutbox | null> {
  try {
    return (await run<unknown>(DOCS, 'readonly', (s) => s.get(OUTBOX) as IDBRequest<unknown>) as SketchOutbox | undefined) ?? null
  } catch {
    return null
  }
}

const BRAND = 'brand'

export async function loadBrand(): Promise<SketchBrand | null> {
  try {
    return (await run<unknown>(DOCS, 'readonly', (s) => s.get(BRAND) as IDBRequest<unknown>) as SketchBrand | undefined) ?? null
  } catch {
    return null
  }
}

export async function saveBrand(brand: SketchBrand): Promise<boolean> {
  try {
    await run<unknown>(DOCS, 'readwrite', (s) => s.put(brand, BRAND) as IDBRequest<unknown>)
    return true
  } catch {
    return false
  }
}

export async function loadImages(): Promise<ReferenceImage[]> {
  try {
    return await run<ReferenceImage[]>(IMAGES, 'readonly', (s) => s.getAll() as IDBRequest<ReferenceImage[]>)
  } catch {
    return []
  }
}

export async function saveImage(image: ReferenceImage): Promise<boolean> {
  try {
    await run(IMAGES, 'readwrite', (s) => s.put(image))
    return true
  } catch {
    return false
  }
}

export async function deleteImage(id: string): Promise<void> {
  try {
    await run(IMAGES, 'readwrite', (s) => s.delete(id))
  } catch { /* it stays in the store; the document no longer points at it */ }
}

/** The longest side a reference keeps: sharp on any phone, and small enough to store many. */
const MAX_IMAGE_SIDE = 2048

export async function readImageFile(file: File, id: string): Promise<ReferenceImage | null> {
  try {
    const bitmap = await createImageBitmap(await drawable(file, MAX_IMAGE_SIDE))
    const k = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * k)
    const height = Math.round(bitmap.height * k)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
    return blob ? { id, name: file.name, width, height, blob } : null
  } catch {
    return null
  }
}
