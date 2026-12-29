// The first pieces of the workspace, asked for together. A piece that does not arrive is
// asked for again by who draws it (page.tsx), that also says so: here nothing is said.

const quiet = (l: Array<() => Promise<unknown>>): void => { for (const f of l) void f().catch(() => undefined) }

export function bringAhead(path: string): void {
  quiet([() => import('./WorkspacePreview'), () => import('./sections/round/Shell')])
  if (/^\/workspace\/?$/.test(path)) quiet([() => import('./sections/round/TodayPage')])
}
