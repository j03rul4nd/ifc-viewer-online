export type Kid = Node | string | false | null | undefined
/** An element with its text: a string is always text, never HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Record<string, string | boolean | ((e: Event) => void)>>, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (typeof v === 'function') e.addEventListener(k, v); else if (v === true) e.setAttribute(k, ''); else if (typeof v === 'string') e.setAttribute(k, v)
  e.append(...kids.filter((k): k is Node | string => !!k))
  return e
}
