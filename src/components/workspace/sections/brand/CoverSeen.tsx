// A cover as it will be printed: the same page, in the size of an A4, made small.

import { useMemo } from 'react'
import type { CompanyBrand } from '../../../../lib/brand/company-brand'
import { dressOf, type Facts } from '../../../../lib/brand/dress'

export default function CoverSeen({ brand, facts, title, label, lang, className = '' }: { brand: CompanyBrand; facts: Facts; title: string; /** What it is, for who does not see it. */ label: string; lang: string; className?: string }) {
  const html = useMemo(() => {
    const d = dressOf({ ...brand, look: brand.look && { ...brand.look, on: ['client'] } }, 'client', facts, lang)
    // theme-allow-color: a cover is on white paper
    return d ? `<!doctype html><html lang="${lang}"><meta charset="utf-8"><body>${d.cover(title)}${d.tail}<style>html,body{margin:0;background:#fff;overflow:hidden}body{padding:6.667vw}.own{display:none}.cv{--u:calc(100vw/210)!important;margin:0!important}</style></body></html>` : ''
  }, [brand, facts, title, lang])
  // theme-allow-color: a cover is on white paper
  return <iframe key={html.length + (brand.accent ?? '') + brand.look?.cover} title={label} tabIndex={-1} sandbox="" srcDoc={html} scrolling="no" className={`block w-full aspect-[210/297] pointer-events-none border border-[var(--border)] bg-white ${className}`} />
}
