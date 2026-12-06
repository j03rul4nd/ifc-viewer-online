# T-400 — Make every plan/price mention come from one source, fix stale ones

## Objetivo
Joel: hay artículos del blog / md que mencionan planes que ya no existen o precios viejos. Corregirlos, y que en el futuro cambiar un precio, renombrar o retirar un plan sea editar UN archivo y regenerar.

## Contexto mínimo
- Worktree: C:/repo/ifc/.claude/worktrees/pricing-single-source (rama fix/pricing-single-source desde origin/main). Trabaja SOLO aquí. Si falta node_modules, crea una junction a C:/repo/ifc/node_modules (nunca la borres con rm -rf; ver memoria feedback_worktree_junction_delete: quitar con `cmd /c rmdir`).
- Precios vigentes (D-370, 2026-12-04): `scripts/seo/pricing/pricing-data.ts` → `PRICES`: Free 0, Report 19 € (pack 5 = 69), Pro 29 €/mes (24 anual), Project 149 €/mes (119 anual, 5 puestos), Organization desde 490 €/mes, API 99 €/mes (+0,05/check), Enterprise desde 12.000 €/año, Fundador −30 % 10 clientes 12 meses. Billing apagado: todo de pago = early access / lista de espera.
- Planes RETIRADOS (no deben aparecer como planes actuales): Team (35 €/puesto, antes 59), Developer (49 €), Business, Enterprise 6.000 €, Pro 19 €/mes, packs de créditos 5/19/49 € si se presentan como precio público, "conforma 39/119/299". Cuidado: "19 €" ahora es legítimo para Report.
- `src/lib/pricing/catalog.ts` tiene PlanId 'free'|'pro'|'team'|'business' (viejo) — debe alinearse con pricing-data o derivar de ella.
- Fuentes de contenido: blog en `src/lib/blog-posts.ts` + packs de traducción (×10 idiomas, ver generate-blog-pages.ts), landings generadas en scripts/seo/** (core-landings, offer-landings, solution, help, integrations, signup), content/** (medium, wordpress-plugin, launch), public/**/*.html escrito a mano (no generado), README/docs públicos. NO tocar docs-planning/ (privado) ni .orchestra/.
- Generados: nunca editar HTML generado a mano; editar fuente y regenerar con su script.

## Qué hacer
1. Auditoría: grep de nombres de plan viejos y cifras (€/EUR/$ junto a pro/team/developer/business/enterprise/plan/mes/month/seat/puesto) en todas las fuentes y los 10 idiomas. Lista de hallazgos → sección Informe de este archivo.
2. Fuente única: mover/exponer `PRICES` + nombres de plan + slugs en un módulo compartido importable por app y scripts (p. ej. `src/lib/pricing/plans.ts`; pricing-data.ts re-exporta desde ahí para no romper). Incluye una lista `RETIRED_PLAN_TERMS`.
3. Tokens en contenido: en textos de blog/landings, sustituir cifras/nombres literales por placeholders resueltos en build (p. ej. `{{price.pro.monthly}}`, `{{plan.project}}`) con formato por locale (29 € / €29). Implementa el resolver en el pipeline de generación (blog + landings) y en el render del blog en la app si el blog se renderiza en cliente. Si un texto queda mejor sin precio (enlace a /pricing/), prefiérelo.
4. Corregir cada mención obsoleta (en los 10 idiomas).
5. Guard test (vitest): falla si algún contenido fuente contiene un término retirado o una cifra de plan literal fuera del módulo fuente, o un placeholder desconocido. Alinear catalog.ts.
6. Regenerar lo afectado; añadir a CONTEXT/README de pricing 3 líneas: "cambiar un precio = editar plans.ts + regenerar (comandos)".

## Criterios de aceptación
- [ ] 0 menciones de planes retirados / precios viejos en contenido público (grep evidencia).
- [ ] Cambiar `PRICES.pro.monthly` en un solo archivo y regenerar cambia el precio en pricing, blog y landings (demuéstralo con prueba temporal y revierte).
- [ ] Guard test nuevo en verde; `npx tsc --noEmit` sin errores; tests de pricing/blog/landings en verde; `npm run build` OK.
- [ ] Commits en inglés, sin mencionar IA. No push.

## Fuera de alcance
Cambiar precios, rediseño de /pricing/, activar billing.

## Formato de vuelta (≤ 250 palabras)
STATUS · CAMBIOS · VERIFICADO (cifras) · RIESGOS (≤3) · SIGUIENTE

## Informe

### Auditoría (2026-12-06)
Obsoletos encontrados (corregidos):
- `src/locales/*/pro.json` `reserve.body` ×10: "Pro 19 €/mes" + oferta fundador vieja (−40 % anual, 20 equipos). Ahora `{{price}}` desde PRICES, sin oferta (fundador solo Project/Organization).
- `src/components/dashboard/DashboardView.tsx` + `pro.json` ×10 (`perEditor`/`teamNote`/`team1`): columna "Team" por editor (71 €/59 € anual, mín. 3). Ahora Project 149 €/119 €, 5 puestos. Etiqueta plan `org` "Team" → "Organization".
- `src/lib/blog-i18n/ja.ts`: "有料プランは月額€19から" (planes de pago desde 19 €/mes) → `{{price.pro.monthly}}`.
- `src/components/plans/PlansSite.tsx` (solo preview): "Developer API", "Team and Reception", €29/€288 literales.
Sin hallazgos: Team/Developer/Business/Enterprise 6.000/conforma 39-119-299 en blog EN/i18n, landings, mail, help, integrations, README (content/ no existe en el worktree). Cifras 99/19/29/39/2.700 restantes = Solibri/Revizto/BIMcollab (legítimas). "Business" solo en planes de la app Shopify (otro producto).

### Hecho
- Fuente única `src/lib/pricing/plans.ts`: PRICES, PLAN_IDS/PLAN_NAMES(+i18n), RETIRED_PLAN_TERMS, formatEur/formatNumber por idioma, resolver `{{price|n|plan.…}}`. `pricing-data.ts` re-exporta PRICES; `catalog.ts` y `lib/plans/plans.ts` derivan sus cifras (ids internos 'team'/'business'/'reception'/'developer' se mantienen; `PUBLIC_PLAN_OF` mapea).
- Resolver en: `withoutRetired()` (blog app + generador), COPY de core/offer/solution landings, packs de mail (`lead-mail-copy.ts`).
- 413 cifras literales → placeholders (blog EN+9 idiomas, mail ×10, offer/solution ×10) con `scripts/seo/pricing/tokenize-prices.ts`.
- Guard `src/lib/pricing/plans-guard.test.ts` (literales, retirados, placeholders desconocidos, catálogos alineados).
- Regenerados: pricing ×10, core/offer/solution landings (+captions vtt). Cambio visible: formato "19 €"→"€19" en en/ja/zh/th.
- README `src/lib/pricing/README.md`.

### Verificado
- Guard + pricing/plans/leads/landings/blog tests: 917 tests, 31 ficheros en verde (1 test de mail actualizado a PRICES).
- Prueba temporal pro.monthly=31: pricing, offer landing, blog (12 "€31"/24 "31 €"), mail → cambian; revertido.
- `tsc --noEmit`: 82 errores, TODOS por paquetes que faltan en el node_modules compartido (@webgpu/types, mediabunny, pdfjs-dist, 7z-wasm…), ninguno en archivos tocados. `npm run build` NO ejecutado por lo mismo.
