# T-366 — Fix the Obra bugs found in QA (T-365)

## Objetivo
Corregir los bugs reales de `.orchestra/tasks/T-365-obra-qa.md` (leerlo primero) en la pestaña Obra.

## Contexto mínimo
- Worktree: C:/repo/ifc/.claude/worktrees/obra-mature-f3790e (node_modules es junction; NO borrarlo).
- Código: src/components/site/*, src/lib/site/*. Tests vitest junto a cada lib.
- Muestras: public/Ifc2x3_Duplex_Architecture.ifc; fixtures/residential/*.ifc (CC BY 4.0).
- No tocar: nada fuera de site/ salvo el mínimo imprescindible (p. ej. dónde se calcula el storey de un item). Sin regresiones en iPhone (no cambiar layout móvil). Commits en inglés, sin mencionar IA.

## Criterios de aceptación
- [ ] 1. Viviendas conserva lista y coloreado 3D al cambiar de sub-pestaña y volver (estado elevado a store/SiteHub o caché por modelo; colores solo se limpian al desactivar el toggle o al salir de la pestaña Obra).
- [ ] 2. Avance "Por planta" agrupa por IfcBuildingStorey real (subir por la cadena espacial: espacio → planta). Duplex: solo Level 1/Level 2/Roof/T/O... sin grupos A102…
- [ ] 3. Viviendas: cada espacio muestra su planta real; área si existe (Qto/GrossFloorArea/NetFloorArea o pset). Si hay IfcZone, la zona es la vivienda; si no, espacios.
- [ ] 4. Incidencias: unidad guarda id + `unitName`; formulario, sugerencias, CSV (`unit` = nombre, añadir `unit_id` si hace falta), búsqueda y orden usan el nombre. Compatibilidad con registros antiguos (sin unitName → resolver por id o mostrar id).
- [ ] 5. PDF de incidencias muestra nombre/tipo del elemento (GlobalId solo como secundario o nada); PDF de inspección muestra título de la incidencia, no id interno; CSV `model_id` estable (nombre de fichero sin timestamp).
- [ ] 6. Acta de entrega: guardar nombre del comprador en change (debounce) y `patch` sobre el estado más reciente (sin perder marcas rápidas).
- [ ] 7. Checkbox "Solo vencidas" con nombre accesible.
- [ ] 8. Avance: revisar el % (1/50 = 0 %): si se pondera por volumen, mostrar también recuento o usar recuento cuando no hay volumen; documentar.
- [ ] Tests unitarios nuevos para 2, 4, 6 y 8; `npx tsc --noEmit -p .` limpio; `npx vitest run src/lib/site src/components/site` en verde.

## Formato de vuelta (≤ 250 palabras)
STATUS · CAMBIOS · VERIFICADO · RIESGOS · SIGUIENTE

## Informe
STATUS: done (sin QA en navegador; tests unitarios + tsc).

1. Viviendas: `units`, `unitsKey` y `unitsColorOn` viven en `siteStore`. UnitsPanel ya no limpia colores al desmontar (solo deshace el aislamiento). SiteHub limpia colores y apaga el toggle al salir de la pestaña Obra, al cambiar de proyecto, o cuando Avance pinta (listener movido a SiteHub).
2. `lib/site/storey-index.ts`: recorre `getSpatialStructure()` (con nodos-grupo) y asigna a cada item el IfcBuildingStorey superior; se usa en `collectProgressElements` y `collectUnits`. Fallback: storey de `parseItemData`.
3. Viviendas: planta real vía (2); `spaceArea` añade fallback a psets (NetFloorArea/GrossFloorArea/Area). IfcZone = vivienda ya existía.
4. Snags: formulario edita nombre (`unit`), `resolveUnitInput` lo enlaza a la clave de una vivienda conocida (store o snags previos) o texto libre; datalist de nombres; `distinctUnits` ordena por nombre; búsqueda por nombre; CSV `unit`=nombre + `unit_id`. Registros antiguos: nombre vía unidades leídas o id.
5. `SnagLocation.label` ("Nombre · Clase") desde la selección; PDF/formulario lo muestran antes que GlobalId. PDF inspección: `snagTitles`. CSV `model_id` = `fileNameOfModelId`.
6. HandoverPanel: `createLatest` (ref al registro más reciente) para patch/mark/nota/firma/PDF; comprador/DNI con `debounce` 400 ms + flush en blur, cambio de acta, firma, PDF y desmontaje.
7. Checkbox "Solo vencidas": id/htmlFor + aria-label.
8. `headlinePercent`: volumen solo si todos los elementos del grupo tienen volumen; si no, recuento. Barra muestra "Terminado d/n · por recuento" y el otro criterio. Nuevo `volumeCount` en ProgressRow. Textos ×10.

Tests: `src/lib/site/obra-fixes.test.ts` (14). vitest site/stores 178 OK.
Riesgos: storey de espacios sin GlobalId cambia su clave `~storey/name` (estados antiguos de esos espacios no casan); un extra `getSpatialStructure` por modelo.

## Verificación
Navegador integrado, localhost:3364 (servidor reiniciado: Vite re-optimizaba deps), Duplex + Schependomlaan (cargado vía `?model=/@fs/.../fixtures/residential/IFC_Schependomlaan.ifc`). 2026-12-03.

1. PASS — Leer viviendas + «Colorear por estado» → Incidencias → Viviendas: lista sigue (sin «Leer viviendas»), checkbox sigue marcado. Color 3D no comprobado a ojo (casi todo «Disponible»).
2. PASS — Duplex «Por planta»: Total, Level 1 (111), Level 2 (103), Roof (8), T/FDN (14); sin grupos A102… Schependomlaan: -1 fundering…04 dak.
3. PASS — Viviendas agrupadas Level 1·10 / Level 2·10 / Roof·1 con superficie (A101 Foyer 17,9 m²…). Schependomlaan: plantas reales y áreas. (Sin IfcZone en ninguno → espacios.)
4. PASS — Nueva incidencia con «B102 Living Room» → IDB `unitId 0BTBFw6f90Nfh9rP1dl_CZ`, `unitName`. Editar muestra nombre; datalist de nombres; filtro ordenado por nombre; búsqueda «Living» filtra; CSV `unit`=nombre + `unit_id`. Antiguos (A-1, B-2) bien.
5. PARCIAL — CSV `model_id`=`Ifc2x3_Duplex_Architecture.ifc` (estable); PDF inspección «Incidencia: Recepción de materiales - …» (título). PDF incidencias muestra «Ubicación: Windows #6531 · IFCWINDOW» solo si se usa «Vincular elemento seleccionado». **Bug**: con un elemento seleccionado, «Nueva incidencia» prerrellena la ubicación SIN `label` (`SnagPanel.tsx:224`), así que formulario y PDF siguen mostrando el GlobalId en el flujo principal.
6. PASS — Comprador tecleado sin blur y cambio de pestaña inmediato (<400 ms) → `buyerName` guardado; tres marcas en el mismo tick (ok/defect/ok) todas persistidas.
7. PASS — `#snag-overdue-only`, label asociado + aria-label «Solo vencidas».
8. PASS — «Total 0,4 % · Terminado 1/236 · por recuento · 0 % por volumen».

Consola: solo 504 «Outdated Optimize Dep»/WebSocket del reinicio de Vite; ningún error de la app. Móvil 375 px: sin scroll horizontal (scrollWidth 375), tabla de viviendas en contenedor overflow-x auto, Obra usable.
