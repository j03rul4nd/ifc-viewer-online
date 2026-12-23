import type { ReadElement } from './read'
export type DesignReason = 'opening' | 'insulation' | 'twice' | 'mounted'
export interface Tested extends ReadElement { d: number; stream: string; box: ArrayLike<number> }
export function byDesign(_a: Tested, _b: Tested): DesignReason | null { return null }
