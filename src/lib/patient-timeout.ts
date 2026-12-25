/**
 * A time limit that does not run out on work that is going on: when it ends
 * while `working()` says yes, it starts again. For a map link on a slow
 * computer, or with the consent sheet still open: the map was coming up, and
 * the visitor was told that it could not open.
 */
export function patientTimeout(onEnd: () => void, ms: number, working?: () => boolean): () => void {
  let timer: ReturnType<typeof setTimeout>
  const arm = (): void => { timer = setTimeout(() => (working?.() ? arm() : onEnd()), ms) }
  arm()
  return () => clearTimeout(timer)
}
