// The workspace with the company's colour and logo. Only after a yes to a look
// (lib/brand/look): a colour that was saved before for the reports does not paint it.

import { useEffect, useMemo } from 'react'
import { usePlan } from '../../../../hooks/usePlan'
import { useStoredCompanyBrand } from '../../../../hooks/useCompanyBrand'
import { GROUNDS, sheetOf, signsOf } from '../../../../lib/brand/accent'
import { brandAllowed, type CompanyBrand } from '../../../../lib/brand/company-brand'
import { useTheme } from '../../../../theme/ThemeProvider'
import { Mark } from './Piece'
import './brand.css'

export function useWorkspaceBrand(round: boolean): CompanyBrand | null { const b = useStoredCompanyBrand(), plan = usePlan(); return b?.look?.workspace && (round || brandAllowed(plan)) ? b : null }

/** The colours, for the whole document while the workspace is open: what floats is out of it. */
export function BrandSheet({ brand }: { brand: CompanyBrand | null }) {
  const { resolvedTheme: theme } = useTheme(), accent = brand?.accent, sheet = useMemo(() => (accent ? sheetOf(accent) : ''), [accent])
  useEffect(() => {
    if (!accent) return
    const el = document.documentElement, signs = Object.entries(signsOf(accent, theme)); for (const [k, v] of signs) el.setAttribute(k, v)
    return () => { for (const [k] of signs) el.removeAttribute(k) }
  }, [accent, theme])
  return sheet ? <style data-testid="brand-sheet">{sheet}</style> : null
}
/** In the place of our name. */
export function BrandMark({ brand }: { brand: CompanyBrand }) {
  const { resolvedTheme: theme } = useTheme()
  return brand.logo ? <Mark logo={brand.logo} look={brand.look} ground={GROUNDS[theme].bg} alt={brand.name} className="h-[28px] max-w-[132px] sm:max-w-[180px]" /> : <span className="block max-w-[40vw] truncate">{brand.name}</span>
}
