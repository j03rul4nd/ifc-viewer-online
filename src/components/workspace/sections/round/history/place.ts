// The address of a comparison of any two versions: it can be sent to somebody
// who has the same project. For openWorkspace.

/** /workspace/round/<project>/compare?from=<version>&to=<version> */
export const comparePath = (projectId: string, from: string, to: string): string => `round/${projectId}/compare?${new URLSearchParams({ from, to })}`
export function compareFromPath(pathname: string): { projectId: string } | null {
  const m = /\/workspace\/round\/([^/]+)\/compare\/?$/.exec(pathname)
  return m ? { projectId: m[1] } : null
}
export const askedVersions = (search: string): { from: string; to: string } => { const q = new URLSearchParams(search); return { from: q.get('from') ?? '', to: q.get('to') ?? '' } }
