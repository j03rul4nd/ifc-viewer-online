// ─── "Do it with me" ──────────────────────────────────────────────────────────
// How a thing is done, on the thing itself: which button comes now, and nothing
// is pressed by the page. `at` is the mark of an element (data-do) that exists in
// that screen; with.test.ts looks for each one in the sources. Three at most.

export interface DoStep {
  at: string
  /** English text of components/workspace/help/with/strings. */
  say: string
  /** It is done when what was written is sent, not with a press. */
  write?: true
  /** It is done when what it says is another thing, not when it opens. */
  choose?: true
  /** Of several, the one that the step before has just made. */
  fresh?: true
  /** Only with several projects there is something to choose. */
  maybe?: true
  /** If it is in sight already, the rest was done: one begins here. */
  start?: true
}
export interface With { /** Where it is done, inside the workspace. */ place: string; steps: readonly DoStep[] }

const CHOOSE: DoStep = { at: 'pick-project', say: 'Choose the project.', maybe: true }
export const WITH: Readonly<Record<string, With>> = {
  projects: { place: 'projects', steps: [{ at: 'bring', say: 'Press here and choose the IFC file of your building.' }] },
  work: { place: 'work', steps: [
    { at: 'line', say: 'Write what has to be done, for when and who. Then press Enter.', write: true },
    { at: 'row', say: 'Press the line to open it.', fresh: true },
    { at: 'who', say: 'Press here and choose who does it.', choose: true }] },
  compare: { place: 'tools', steps: [{ at: 'tool-compare', say: 'Press “Compare two versions”.' }, CHOOSE,
    { at: 'compare', say: 'Choose the other version and press “Compare”.' }] },
  clashes: { place: 'tools', steps: [{ at: 'tool-clashes', say: 'Press “Clashes between models”.' }, CHOOSE,
    { at: 'cause', say: 'Press one to see it in the model.', start: true }] },
  photos: { place: 'tools', steps: [{ at: 'tool-photos', say: 'Press “Photos on the plan”.' }, CHOOSE,
    { at: 'photo', say: 'Press a photo to see where it was taken.', start: true }] },
}

/** Where one begins, given what can be seen now. */
export const firstStep = (w: With, seen: (at: string) => boolean): number => Math.max(0, w.steps.findIndex((s) => s.start && seen(s.at)))

/** What comes after step `i`, given what can be seen now. A step that is only there sometimes is not waited for once the next one is in sight. */
export function nextStep(w: With, i: number, seen: (at: string) => boolean): number {
  let k = i
  while (k < w.steps.length && w.steps[k].maybe && !seen(w.steps[k].at) && k + 1 < w.steps.length && seen(w.steps[k + 1].at)) k++
  return k
}
