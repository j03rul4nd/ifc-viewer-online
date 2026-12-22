// ─── Rebuild a model for a new WebGL context ──────────────────────────────────
// The engine drops each tile's arrays once the GPU has them, so after a lost
// context the main thread has nothing to draw from. Its worker still holds the
// whole model, with what is hidden and coloured. So: take the bytes and that
// state from the worker, build the model again under the SAME id, and put the
// state back. Nothing keyed by the model id (filters, groups, issues) notices,
// and no file is read or converted again.

export interface PaintableModel {
  getItemsByVisibility(visible: boolean): Promise<number[]>
  getHighlightItemIds(): Promise<number[]>
  getHighlight(localIds?: number[]): Promise<unknown[]>
  highlight(localIds: number[] | undefined, material: never): Promise<void>
  setVisible(localIds: number[] | undefined, visible: boolean): Promise<void>
}

export interface RebuildableModel extends PaintableModel {
  getBuffer(raw?: boolean): Promise<ArrayBuffer>
  dispose(): Promise<void>
}

export interface ModelPaint {
  hidden: number[]
  colours: { ids: number[]; material: unknown }[]
}

/** What is hidden and coloured, whoever did it: a filter, an issue view or a click. */
export async function readPaint(model: PaintableModel): Promise<ModelPaint> {
  const hidden = await model.getItemsByVisibility(false)
  const ids = await model.getHighlightItemIds()
  const materials = ids.length ? await model.getHighlight(ids) : []
  const groups = new Map<string, ModelPaint['colours'][number]>()
  ids.forEach((id, i) => {
    const material = materials[i]
    if (!material) return
    const key = JSON.stringify(material)
    const group = groups.get(key)
    if (group) group.ids.push(id)
    else groups.set(key, { ids: [id], material })
  })
  return { hidden, colours: [...groups.values()] }
}

export async function applyPaint(model: PaintableModel, paint: ModelPaint): Promise<void> {
  if (paint.hidden.length) await model.setVisible(paint.hidden, false)
  for (const { ids, material } of paint.colours) await model.highlight(ids, material as never)
}

export interface RebuildSteps<M extends RebuildableModel> {
  /** Drop what the engine still has queued for the old model. */
  forget(): void
  /** Load raw bytes under the same id. The caller shows the model once this is done. */
  load(bytes: ArrayBuffer): Promise<M>
}

/**
 * Throws, with the old model gone, if any step fails after the bytes are out:
 * the caller then loads the model from its file.
 */
export async function rebuildModel<M extends RebuildableModel>(old: M, steps: RebuildSteps<M>): Promise<M> {
  const paint = await readPaint(old)
  const bytes = await old.getBuffer(true)
  if (!bytes?.byteLength) throw new Error('the engine returned no data for the model')
  await old.dispose()
  steps.forget()
  const next = await steps.load(bytes)
  await applyPaint(next, paint)
  return next
}
