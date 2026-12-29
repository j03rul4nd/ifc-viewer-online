// The page to decide between two solutions has its own address, to be sent to somebody.

/** The chain of the project itself has no name of its own. */
const OWN = '-'
/** /workspace/projects/<project>/options/<discipline>. For openWorkspace. */
export const optionsPath = (projectId: string, stream: string): string => `projects/${projectId}/options/${stream ? encodeURIComponent(stream) : OWN}`
/** The one of a link, that does not say the discipline: by any of its versions. */
export const optionsOf = (projectId: string, deliveryId: string): string => `projects/${projectId}/options/of/${encodeURIComponent(deliveryId)}`
export function optionsFromPath(pathname: string): { projectId: string; stream: string; of?: string } | null {
  const by = /\/workspace\/projects\/([^/]+)\/options\/of\/([^/]+)\/?$/.exec(pathname)
  if (by) { try { return { projectId: by[1], stream: '', of: decodeURIComponent(by[2]) } } catch { return null } }
  const m = /\/workspace\/projects\/([^/]+)\/options\/([^/]+)\/?$/.exec(pathname)
  if (!m) return null
  try { return { projectId: m[1], stream: m[2] === OWN ? '' : decodeURIComponent(m[2]) } } catch { return null }
}
