# T-365 — QA en navegador de la pestaña «Obra» (Duplex IFC2x3, localhost:3364, UI ES)

Fecha: 2026-12-02. Sin cambios de código. Consola: 0 errores/avisos en todo el flujo y tras recargar.

## Qué funciona
- Incidencias: alta ×3 (una vinculada a elemento 3D, una con foto PNG, una vencida 2026-11-01). Filtros estado/gremio/vivienda/«Solo vencidas» correctos (con clic real). Pin 3D aparece («Abrir incidencia: Puerta mal nivelada»).
- CSV con BOM UTF-8, acentos/CJK/€ intactos. PDF: Latin-1 vía Helvetica WinAnsi (á, ñ, é OK); el título con 東京 se rasteriza como imagen → **no aparecen '?'**.
- Borrar la incidencia con foto elimina el blob de `ifc-site-snags/photos` → **sin fotos huérfanas**.
- Viviendas: estado/colorear/CSV ok. Acta de entrega, Inspección («No conforme» crea incidencia) y Parte diario exportan PDF.
- Recarga: incidencias (5), Vendida 1, avance (1 terminado), inspección y parte diario persisten.

## Bugs

### 1. [Alta] Viviendas pierde la lectura y el coloreado al cambiar de subpestaña
Pasos: Viviendas → «Leer viviendas» → activar «Colorear por estado» → ir a Incidencias → volver.
Esperado: lista y coloreado se mantienen. Real: vuelve a «Leer viviendas», lista vacía, checkbox desmarcado y colores 3D quitados (hay que releer; ~100 ms en Duplex, pero escala con el modelo).
Causa: `SiteHub.tsx:116-132` monta las subpestañas condicionalmente; `UnitsPanel.tsx:32` guarda `units` en estado local y `UnitsPanel.tsx:58` limpia colores al desmontar. A diferencia de Avance (elementos en `useSiteStore`, `SiteHub.tsx:43`), Viviendas no cachea. Fix: subir `units` al store o mantener montado.

### 2. [Media] «Avance → Por planta» agrupa por espacio (IfcSpace), no por planta
Grupos: A102, A103, …, B204 (espacios) mezclados con Level 1/Level 2/Roof/T/FDN y 32 «(sin planta)».
Causa: `progress.ts:151` usa `item.storey` de `parseItemData`, que devuelve el contenedor espacial inmediato (IfcSpace para mobiliario/elementos contenidos en espacios), sin subir por IfcRelAggregates hasta IfcBuildingStorey.

### 3. [Media] Viviendas lista 21 habitaciones (IfcSpace) como «viviendas», todas «(sin planta)» y sin superficie
El Duplex tiene 2 viviendas (A/B); se listan Foyer, Kitchen, Bathroom… cada uno como unidad. Planta vacía para todos (mismo problema de resolución de planta que #2: los IfcSpace cuelgan del storey por IfcRelAggregates). Superficie «—» (el modelo no trae Qto de área; el validador ya avisa «Espacio sin área de suelo»).

### 4. [Media] Incidencias: la vivienda se guarda y muestra como GlobalId en varios sitios (confirma «snag filter shows GUID», parcialmente)
Al crear incidencias desde Acta de entrega / Inspección (vivienda elegida), `unitId` = GlobalId del IfcSpace y `unitName` = nombre.
- Desplegable de filtro: muestra el nombre (`unitLabels`), pero ordena por GUID (`snags.ts:164`).
- **Formulario Editar**: el campo «Vivienda / unidad» muestra `0BTBFw6f90Nfh9rP1dlXri` (`SnagPanel.tsx:72`, `formOf` usa `unitId`).
- **Datalist** de sugerencias: GUIDs (`SnagPanel.tsx:187`).
- **CSV**: columna `unit` = GUID, no hay columna de nombre (`snags.ts:202`).
- Búsqueda de texto busca en `unitId`, no en `unitName` (`snags.ts:132`).
- Al crear/editar desde el panel nunca se escribe `unitName` (`SnagPanel.tsx:117`); el campo es texto libre sin vínculo a las viviendas leídas.

### 5. [Baja] PDF/CSV muestran identificadores internos
- PDF incidencias: «Ubicación: 1hOSvn6df7F8_7GcBWlRBU» (GUID crudo, sin nombre/clase del elemento).
- PDF inspección: «Incidencia: snag-mx6hffgc-5-317fz» (id interno).
- CSV incidencias: `model_id` = `Ifc2x3_Duplex_Architecture.ifc-1796237279661` (incluye timestamp de sesión, cambia en cada carga).
- Formulario: «Vinculada a elemento: <GUID>».

### 6. [Baja] Acta de entrega: campos con `onBlur` y `patch` con cierre obsoleto
- Comprador/DNI sólo se guardan en `onBlur` (`HandoverPanel.tsx:161,164`). Si el campo se desmonta sin blur (p. ej. cambio programático, cierre con teclado), se pierde: en la prueba el comprador «María Ibáñez Łódź» quedó `buyerName: ""` en IndexedDB y el PDF salió «Comprador: ». Con clic de ratón normal el blur sí ocurre; revisar con Enter/atajos.
- `patch` (`HandoverPanel.tsx:60`) usa `h` del render: dos marcas seguidas antes de re-render pierden la primera (Puertas=Correcto se perdió al marcar Ventanas=Defecto en el mismo tick). Usar actualización funcional.

### 7. [Baja] Accesibilidad: checkbox «Solo vencidas» sin nombre accesible (aparece como «on»)
`SnagPanel.tsx` filtros: el input no está asociado a su texto.

### 8. [Baja/observación] Avance muestra 0 % con 1/50 terminado
Total y Level 1 muestran «0 %» aunque la barra dice «Terminado 1». Probablemente se muestra el % ponderado por volumen (puerta ≈ 0 m³). Indicar el criterio (recuento vs volumen) en la UI.

### Otras notas
- No existe subpestaña «Acta de entrega»: se abre desde el botón «Entrega» de cada vivienda (Viviendas).
- Firma (canvas) no probada; PDFs probados en estado BORRADOR.
- Nombres de fichero incluyen `.ifc` (`snags-Ifc2x3_Duplex_Architecture.ifc.csv`).
