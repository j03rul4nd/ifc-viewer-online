// ─── What a version costs ────────────────────────────────────────────────────
// Only with prices the person wrote, and always an estimate that says what it
// could not measure.

export type PriceUnit = 'unit' | 'm3'
export interface Price { unit: PriceUnit; price: number }
/** Kept in the project. Key: IFC class, upper case. */
export interface PriceList { currency: string; prices: Record<string, Price>; updated: string }

export interface CostLine {
  ifcClass: string
  countBefore: number; countAfter: number
  volumeBefore: number; volumeAfter: number
  price: Price | null
  /** Money, after − before. Null when it cannot be said. */
  amount: number | null
  /**
   * - `no-price`: nobody wrote one.
   * - `not-measured`: priced by m³ and the volume of none was measured.
   * - `partly`: some were not measured: `amount` speaks only for the rest, and only when both versions miss the same ones.
   */
  why?: 'no-price' | 'not-measured' | 'partly'
  /** Elements without a volume in each version. */
  missing: { before: number; after: number }
  /** Of the volume, the m³ that the file draws twice in the same place. */
  twice?: { before: number; after: number }
}

export interface Cost {
  currency: string
  lines: CostLine[]
  /** Sum of the lines that have an amount. Null when none has. */
  total: number | null
  /** Lines that changed and are not in the total. */
  left: number
}

/**
 * Why nothing can be said of the money, whatever the prices. New identifiers, a
 * moved origin or repeated ids do not matter here: adding up does not need to
 * know which element is which.
 */
export type NoCost =
  /** The two models were not measured (`Round.model.failure` says why). */
  | 'no-model'
  /** Some lines of a file could not be read: they count as built in one version and not in the other. */
  | 'unreadable'
