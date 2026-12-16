/**
 * FILE_SCHEMA strings carry addendum / technical-corrigendum suffixes:
 * 'IFC4X3_ADD2' (Civil 3D 2024+), 'IFC2X3_TC1', 'IFC4_ADD2_TC1'. Rules compare
 * against the base schema, so strip them: → 'IFC4X3', 'IFC2X3', 'IFC4'.
 */
export function normalizeIfcSchema(raw: string): string {
  return raw.trim().toUpperCase().replace(/(_(ADD|TC|RC)\d+)+$/, '')
}

/** IFC 4.3 (any addendum). Infrastructure schema: sites and facilities hold elements directly. */
export function isIfc4x3(schema: string | null): boolean {
  return schema !== null && normalizeIfcSchema(schema).startsWith('IFC4X3')
}
