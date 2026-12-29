// "Walls : Basic Wall : W-190", as Revit 2025 writes the name of an element:
// category, family and type. The class says the category already, and a family
// of the program itself ("Basic Wall", "Floor") is only that again. One made by
// somebody stays with its type, because "vertical" or "200x400" alone is nothing.

export function bareName(n: string): string {
  const parts = n.split(/\s+:\s+/).filter(Boolean)
  if (parts.length < 3) return n
  const [, family, ...type] = parts
  return (/[\d_]/.test(family) ? [family, ...type] : type).join(' : ')
}
