// ─── useCompanyBrand ─────────────────────────────────────────────────────────
// The company brand to print (W7), or null when the plan does not include it
// or nothing is set. Re-renders when the workspace saves a new brand (this tab
// via COMPANY_BRAND_EVENT, other tabs via 'storage').

import { useEffect, useState } from 'react'
import { usePlan } from './usePlan'
import { COMPANY_BRAND_EVENT, COMPANY_BRAND_KEY, effectiveBrand, loadCompanyBrand, type CompanyBrand } from '../lib/brand/company-brand'

/** The stored brand, whatever the plan (for the settings form). */
export function useStoredCompanyBrand(): CompanyBrand | null {
  const [b, setB] = useState<CompanyBrand | null>(() => loadCompanyBrand())
  useEffect(() => {
    const on = () => setB(loadCompanyBrand())
    const onStorage = (e: StorageEvent) => { if (e.key === COMPANY_BRAND_KEY) on() }
    window.addEventListener(COMPANY_BRAND_EVENT, on)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener(COMPANY_BRAND_EVENT, on); window.removeEventListener('storage', onStorage) }
  }, [])
  return b
}

export function useCompanyBrand(): CompanyBrand | null {
  const plan = usePlan()
  return effectiveBrand(plan, useStoredCompanyBrand())
}
