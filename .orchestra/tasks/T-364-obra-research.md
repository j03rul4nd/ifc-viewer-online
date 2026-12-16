# T-364 · Investigación: qué necesitan promotoras y constructoras en obra, entrega y posventa

Fecha: 2026-12-02. Alcance: pestaña "Obra" (gratis, solo cliente, IndexedDB). Fuentes citadas en línea.
Aviso: los precios de terceros cambian y varían por región; confírmalos en la web del fabricante antes de publicarlos.

## 1. Resumen

- La LOE fija el hito que manda en todo: el **acta de recepción** (art. 6). Desde ella corren las garantías de 1/3/10 años (art. 17). Las reservas que se anoten en el acta son, en la práctica, la "lista de repasos" con plazo.
- El comprador no firma la recepción de la LOE, sino el **acta de entrega de llaves**. Ahí se toma la lista de defectos del comprador, y la posventa del primer año (acabados) se gestiona contra esa lista.
- El Libro del Edificio (art. 7) y sus versiones autonómicas (Cataluña D 67/2015, C. Valenciana D 25/2011, Andalucía D 550/2022 y Ley 5/2025, La Rioja D 1/2013) son el entregable documental de la promotora. Ninguna herramienta de campo lo genera bien en España.
- Lo básico que ofrece toda la competencia: pin sobre plano 2D, uso sin conexión, asignación a subcontrata, fecha límite, flujo de estados, foto anotada, informes PDF y firma. Nos faltan sobre todo **pin en plano 2D, asignación y plazo por gremio, flujo con verificación, foto anotada y firma en el acta**.
- Todo lo de la lista de huecos salvo el portal del comprador y la sincronización entre dispositivos se puede hacer sin servidor.

## 2. Obligaciones legales relevantes

| Obligación | Qué exige | Implicación para Obra | Fuente |
|---|---|---|---|
| Acta de recepción (LOE art. 6) | Documento firmado por promotor y constructor, con visto bueno de la dirección facultativa. Recoge la fecha, el coste final y si la obra se acepta **con o sin reservas**. Las reservas deben concretar los defectos y el plazo para subsanarlos. Se adjunta el certificado final de obra. Si no hay respuesta en 30 días, la recepción se entiende tácita. | Necesitamos un "acta de recepción" a nivel de obra, distinta del acta de entrega por vivienda: reservas = incidencias abiertas con plazo, y exportación a PDF. | https://www.boe.es/buscar/act.php?id=BOE-A-1999-21567 |
| Garantías (LOE art. 17 y 19) | 1 año para defectos de terminación o acabado, que cubre el constructor (seguro opcional). 3 años para defectos que afectan a la habitabilidad (estanqueidad, salubridad). 10 años para daños estructurales, con **seguro decenal obligatorio** en vivienda. Los plazos cuentan desde la recepción o desde que se subsanan las reservas. | Cada incidencia debería poder clasificarse 1A/3A/10A, y la posventa necesita calcular la fecha de fin de garantía por vivienda. | https://www.boe.es/buscar/act.php?id=BOE-A-1999-21567 ; https://www.ocu.org/fincas-y-casas/compraventa/compraventa/analisis/2025/12/reclamar-defectos-nueva-consejo |
| Libro del Edificio (LOE art. 7) | Lo forman el proyecto, sus modificaciones, el acta de recepción, la relación de agentes, las instrucciones de uso y mantenimiento y las garantías. El promotor lo entrega a los usuarios. | Podemos generar un índice y un borrador del Libro desde lo que ya tenemos (agentes, actas, incidencias cerradas, avance). | https://www.boe.es/buscar/act.php?id=BOE-A-1999-21567 ; https://www.dsca.gob.es/ca/consumo/preguntas-frecuentes/que-es-libro-edificio-puedo-pedirlo-comprar-vivienda-nueva |
| Variante Cataluña | Decreto 67/2015 (vivienda nueva y existente), con un modelo estructurado de libro. | Plantilla regional del índice. | https://legado.elnotario.es/images/pdf/LAUT-N62-20-CAT-Decreto-67-2015.pdf |
| Variante C. Valenciana | Decreto 25/2011, libro del edificio para vivienda (DOCV 6486). Hay modelos oficiales del IVE. | Plantilla regional del índice. | https://w3.alicante.es/urbanismo/normativa/descarga_documento.php?codigo=168 |
| Variante Andalucía | Decreto 550/2022. La Ley 5/2025 de Vivienda (art. 31) también lo regula; **hay que comprobar en BOJA la fecha de entrada en vigor**. | Plantilla regional, pendiente de verificar. | https://vlex.es/vid/declaracion-obra-nueva-acabada-828599085 |
| Variante Madrid | Ley 2/1999 de Medidas para la Calidad de la Edificación (Libro del Edificio y control de calidad). | Plantilla regional. | https://www.comunidad.madrid/sites/default/files/doc/vivienda/ley2_1999.pdf |
| Otras CCAA | La Rioja D 1/2013, Murcia Ley 8/2005, Extremadura, etc. | Índice genérico de la LOE como opción por defecto. | https://larioja.org/vivienda/es/cedula-habitabilidad/calidad-edificacion/libro-edificio ; https://borm.es/services/anuncio/413218/pdf |
| CTE Parte I (art. 7 y anejo II) | Durante la obra se documentan el control de recepción de productos, el control de ejecución y el control de la obra terminada. Documentación obligatoria del seguimiento: Libro de Órdenes y Asistencias, Libro de Incidencias (SyS), proyecto con sus modificaciones, licencia, certificado final de obra. | Inspecciones ⇒ debería producir un "registro de control de ejecución" por unidad de obra, con fecha, responsable y resultado. | https://boe.es/buscar/pdf/2006/BOE-A-2006-9896-consolidado.pdf |
| Libro de Órdenes y Asistencias | Lo lleva la dirección facultativa (normalmente en formato oficial del colegio, y cada vez más en digital). Recoge órdenes e instrucciones con fecha y firma. | Fuera del alcance legal: no podemos sustituir el libro oficial. Sí podemos ofrecer un registro de órdenes recibidas vinculado al Parte diario. | https://boe.es/buscar/pdf/2006/BOE-A-2006-9896-consolidado.pdf |
| Certificado final de obra | Lo firman el director de obra y el director de ejecución. Va adjunto al acta de recepción. | Casilla de "documentación adjunta" en el acta. | https://www.boe.es/buscar/act.php?id=BOE-A-1999-21567 |
| Plan de control de calidad | Forma parte del proyecto (CTE anejo I) y lo ejecuta la DEO. Exige ensayos, recepción de materiales con marcado CE y su documentación. | Plantillas de inspección por capítulo (hormigón, impermeabilización, instalaciones) que se puedan exportar. | https://boe.es/buscar/pdf/2006/BOE-A-2006-9896-consolidado.pdf |

## 3. Flujo real de repasos, entrega y posventa

Esquema que siguen las promotoras medianas (procedimiento de posventa tipo ECOA y guías de consumo):

1. **Repaso interno pre-recepción.** La dirección facultativa o el jefe de obra recorre las viviendas y saca una primera lista de repasos. El jefe de obra **la divide por oficios** y la reparte a cada subcontrata. Las subcontratas repasan vivienda a vivienda, y luego el jefe de obra verifica (estado "resuelto" ⇒ "verificado"). (https://biblus.us.es/bibing/proyectos/use/abreproy/3573/fichero/Tomo2%252F13PGC710.pdf)
2. **Recepción LOE** entre promotora y constructora, con o sin reservas y con plazos de subsanación. Habitualmente se retiene un porcentaje del pago como garantía (contractual, en torno al 5 %).
3. **Visita del comprador (pre-entrega).** El responsable de posventa o de entregas cita al comprador. Se recorre la vivienda y se anota su lista de defectos, que firman las dos partes. Lo recomendable es hacerla en el momento de la entrega para evitar reclamaciones posteriores. (https://www.consumer.es/vivienda/desperfectos-en-las-viviendas-nuevas.html)
4. **Subsanación con plazo** (normalmente de 15 a 60 días, según contrato). Cita con el gremio en la vivienda, foto de antes y después, y conformidad del comprador.
5. **Entrega de llaves.** Acta de entrega con lecturas de contadores, número de llaves y mandos, manuales, Libro del Edificio y defectos pendientes.
6. **Posventa del primer año.** El comprador reclama por escrito (correo o portal). La promotora clasifica la reclamación (1A/3A/10A, o uso indebido), la asigna a un gremio, la cita, la cierra y pide conformidad. Los defectos de acabado prescriben al año, la acción por incumplimiento contractual a los 5 años. (https://www.ocu.org/fincas-y-casas/gestion/urbanismo-y-construccion/informe-gratis/que-hacer-ante-defectos-de-construccion ; https://www.rocketlawyer.com/es/es/familia-y-particulares/defensa-consumidor/guia-legal/reclamacion-defectos-vivienda-obra-nueva ; https://www.madrid.es/UnidadesDescentralizadas/Consumo/Publicaciones/TemasInter%C3%A9s/Vivienda_compra%20de%20vivienda%20nueva_v0.pdf)
7. Las quejas públicas más repetidas son "postventa: defectos sin reparar" y retrasos en la subsanación (https://www.ocu.org/reclamar/lista-reclamaciones-publicas/postventa-defectos-sin-reparar/0b5380c4c97db62a8c). El dolor real está en el **seguimiento del plazo** y en **demostrar** que se ha reparado.

Por tanto, una incidencia necesita: vivienda, estancia, gremio, origen (interno, DF, comprador, posventa), tipo de garantía, plazo, estado (abierta, asignada, resuelta, verificada, cerrada o rechazada), fotos de antes y después y firma o conformidad.

## 4. Competidores

| Producto | Funciones clave para obra y entrega | Precio público | Fuente |
|---|---|---|---|
| PlanRadar | Pin en plano 2D o BIM, tickets con estados configurables, subcontratas gratis, sin conexión, formularios, informes PDF, "Handover" para propietarios. Muy usado en España. | Basic ~26–35 €/usuario/mes (1 usuario), Starter ~89–119, Pro ~129–179 | https://www.planradar.com/pricing/ ; https://capterra.com/p/156698/PlanRadar/pricing/ |
| Fieldwire (Hilti) | Tareas sobre plano, punch list, sin conexión, listas de comprobación, anotación de fotos y planos, informes. | Basic gratis (pocos usuarios y proyectos); Pro, Business y Business Plus por usuario/mes (en torno a 39–89 USD) | https://www.fieldwire.com/pricing/ ; https://www.g2.com/compare/dalux-vs-fieldwire-by-hilti |
| Dalux (Box/Field/Handover) | Visor BIM y plano en el móvil, incidencias en 2D y 3D, listas de comprobación, sin conexión. Dalux Handover genera el manual de entrega y el portal del usuario final. Box es gratis. | Field y Handover bajo presupuesto | https://www.dalux.com/ ; https://www.g2.com/compare/dalux-vs-planradar-vs-fieldwire-by-hilti |
| Procore | Punch list con flujo asignar ⇒ resolver ⇒ verificar, observaciones, inspecciones, diario, cierre de obra y manuales. | Según volumen anual de obra, sin precio público | https://www.procore.com/pricing |
| BIMcollab Zoom / Nexus | Incidencias BCF sobre IFC y coordinación. No orientado a posventa. | Zoom gratis; Nexus por usuario | https://www.bimcollab.com/en/pricing |
| Arquímedes / Presto (España) | Presupuesto, mediciones y certificaciones. El control de obra es de oficina y no tiene punch list de campo. | Licencia | https://info.cype.com/es/software/arquimedes/ ; https://www.rib-software.es/presto |
| Software de posventa para promotoras ES (p. ej. portales de cliente a medida, Ubicuo, Prinex) | Portal del comprador, reclamaciones, citas con gremios. | Bajo presupuesto | https://www.prinex.com/ |

**Funciones que todos dan por hechas:** pin en plano 2D (todos), uso sin conexión (todos), asignación a subcontrata o gremio con aviso, fecha límite y vencidas, flujo con paso de verificación, foto anotada, informe PDF por gremio o por vivienda, firma en el acta y plantillas de listas de comprobación. **Diferenciadores:** portal del comprador (Dalux Handover, PlanRadar), modelo 3D/BIM (Dalux, BIMcollab) y gratuidad (Fieldwire Basic, Dalux Box).
**Nuestra ventaja:** IFC en 3D gratis, sin cuenta, datos locales (RGPD) y un modelo de viviendas y ventas nativo, que ninguno de los de campo tiene.

## 5. Lista de huecos, de más a menos valor para el producto gratis y solo cliente

S = días, M = 1–2 semanas, L = más. "Sin servidor" = factible solo con IndexedDB, ficheros y la API Web Share.

| # | Hueco | Por qué importa | Esfuerzo | Plan | Sin servidor | Fuente |
|---|---|---|---|---|---|---|
| 1 | **Flujo de estados con verificación** (abierta ⇒ asignada ⇒ resuelta ⇒ verificada ⇒ cerrada o rechazada), más fecha límite y lista de vencidas | Es el flujo real de repasos (el jefe de obra verifica) y lo tienen todos | S | Gratis | Sí | Procore, ECOA (biblus.us.es) |
| 2 | **Origen y garantía por incidencia** (interno, DF, comprador, posventa; 1A/3A/10A) y fin de garantía por vivienda calculado desde la fecha del acta | Encaja con LOE art. 17 y es la base de la posventa | S | Gratis | Sí | BOE LOE ; OCU |
| 3 | **Pin en plano 2D** (PDF o imagen de planta, o planta generada desde el IFC) además del pin 3D | Lo básico en campo: en obra se trabaja sobre planos y el móvil con 3D es lento | M | Gratis | Sí (pdf.js local) | PlanRadar, Fieldwire |
| 4 | **Foto anotada** (flechas y círculos) y foto de antes y después en la misma incidencia | Prueba de que se ha reparado, que es la queja n.º 1 en OCU | S–M | Gratis | Sí (canvas) | Fieldwire ; OCU |
| 5 | **Firma manuscrita en el acta de entrega y en la conformidad del comprador** (canvas ⇒ PDF), con lecturas de contadores, llaves y documentación entregada | El acta de entrega es el documento que se firma en la visita | S | Gratis | Sí | consumer.es ; madrid.es |
| 6 | **Acta de recepción LOE a nivel de obra**: reservas = incidencias abiertas con plazo, agentes y fecha que pone en marcha las garantías; PDF | Obligación del art. 6 que no cubre ninguna herramienta de campo española de forma nativa | S | Gratis | Sí | BOE LOE art. 6 |
| 7 | **Envío por gremio**: PDF o enlace por subcontrata con sus incidencias y plazo, compartido por WhatsApp o correo (Web Share) | Así se trabaja de verdad (el jefe de obra reparte listas por oficios). Sustituye a la "asignación con aviso" sin servidor | S | Gratis | Sí (aviso automático = Pro) | ECOA ; PlanRadar |
| 8 | **Sin conexión en móvil y transferencia del proyecto** (exportar e importar un .zip de la obra entre dispositivos) | En obra no hay cobertura, y sin servidor la única forma de pasar datos es un fichero | M | Gratis (sincronización = Pro) | Sí con fichero; la sincronización necesita servidor | Fieldwire, Dalux |
| 9 | **Plantillas de inspección CTE y control de calidad** (recepción de materiales, impermeabilización, pruebas de estanqueidad y de instalaciones) y registro exportable | Evidencia del control de ejecución que pide el CTE Parte I | M | Gratis | Sí | BOE CTE |
| 10 | **Borrador del Libro del Edificio** con índice LOE y variantes CAT/CV/AND/MAD que enlaza actas, agentes, garantías y manuales | Entregable obligatorio, con mucho trabajo manual y sin competencia de campo en España | M–L | Índice gratis, documento completo Pro | Sí | LOE art. 7 ; decretos autonómicos |
| 11 | **Panel de posventa**: reclamaciones por vivienda, días abiertos, garantía restante, % dentro de plazo | La métrica que mira dirección y lo que piden las quejas de OCU | S | Gratis | Sí | OCU |
| 12 | **Portal del comprador** (el comprador abre reclamaciones y ve su estado) | Diferenciador de Dalux Handover y PlanRadar | L | Pro (ya planificado) | No | Dalux ; PlanRadar |
| 13 | Registro de órdenes de la DF vinculado al Parte diario | Útil, pero no sustituye al libro oficial | S | Gratis | Sí | CTE anejo II |
| 14 | Exportar e importar BCF de las incidencias para interoperar con BIMcollab y Dalux | Interoperabilidad con BIM. Ya tenemos BcfPanel | S | Gratis | Sí | BIMcollab |

Advertencia legal: las plantillas de actas son modelos orientativos, sin valor de asesoramiento jurídico. Hay que confirmar con el texto consolidado del BOE o del diario oficial autonómico, en especial Andalucía con la Ley 5/2025.
