// A second list, written after the code and before it was run on it, with the
// ways in which people do not say things as in the first one: other languages,
// other orders, mistakes and half sentences. Same signs as ./sentences-fixture.
// `|` between two: either is right.

const TRAPS: Record<string, string> = {
  es: `
acaba la 12 => do finish t12
la 12 ya está hecha => do finish t12
12 hecha => do finish t12
marca 12 y 13 como hechas => do finish t12 t13
marca 12 como casi hecha => no words|search
termina 12 mañana => no words
termina 12 el viernes => no words
pasa la 13 a Rosa para el viernes => do give t13 @Rosa 2027-01-01
pasa la 13 a Rosa y a Luis => do give t13 @Rosa @Luis
dale a Rosa la 13 => do give t13 @Rosa
quita 12 a Luis => search|no words
no le des 12 a Rosa => no not
nunca borres 12 => no not
mueve 12 y 13 al viernes => do day t12 t13 2027-01-01 +t17 2027-01-04
mueve 12 al 32 de enero => no day|no words
mueve 12 a ayer => no day
mueve 12 al lunes o al martes => no words|no day
retrasa 12 una semana => do day t12 2027-01-06 +t17 2027-01-07
adelanta 12 dos días => do day t12 2026-12-28
da los planos de fachada a Rosa => do give t12 @Rosa
da planos fachda a Rosa => ask which t12
da 12 a Rosa o a Marc => no words|ask who @Rosa @Marc
da 12 a Rosa si Luis no puede => no words|no not
da 12 a Luis => no already t12
da el 50% a Luis => search|no words
reabre la 16 => do reopen t16
reabre la 12 => no already t12
etiqueta 13 como topografía => do label t13 #topografía
marca 13 como urgente => do change t13
pon la 13 para Rosa => do give t13 @Rosa
12 => search
12 puertas para Rosa => do make task "12 puertas" @Rosa|search
revisar 12 puertas el viernes => do make task "Revisar 12 puertas" 2027-01-01
llamar a Luis el lunes => do make task "Llamar a Luis" 2026-12-28|ask who @Luis
terminar los planos de la escuela para el lunes Rosa => do make task "Terminar los planos de la escuela" @Rosa 2026-12-28
enviar planos mañana Luis => do make task "Enviar planos" @Luis 2026-12-28
enviar el acta a la propiedad => open send
borra todo => no many|open delete|search
cierra la incidencia 14 => do finish i14
cierra la incidencia 12 => no none 12
termina la P02 => search|no words|ask which t18
crea una tarea: medir la nave => do make task "Medir la nave"
cancela el plan => open plan`,
  ca: `
acaba la 12 => do finish t12
dona la 13 a la Rosa => do give t13 @Rosa
mou 12 a divendres => do day t12 2027-01-01 +t17 2027-01-04
no tanquis la 12 => no not
portes per divendres Luis => do make task "Portes" @Luis 2027-01-01
esborra 12 => open delete t12`,
  en: `
12 is done => do finish t12
12 is not done => no not
is 12 done? => search
don't close 12 => no not
finish 12 and 13 => do finish t12 t13
finish 12, then 13 => no words|no two
finish 12 and email Luis => no two|no words
give Rosa 12 => do give t12 @Rosa
give 12 to Rosa and Marc => do give t12 @Rosa @Marc
give issue 3 to Rosa and Marc => no one
give 12 back to Luis => no already t12|no words
move 12 to Friday => do day t12 2027-01-01 +t17 2027-01-04
move 12 to 1/8 => ask day 2027-01-08 2027-08-01|do day t12 2027-01-08 +t17 2027-01-11|no words
move 12 to viernes => ask day 2027-01-01
move 12 to the archive => no words
move 12 up => no words|ask who @up
assign 12 to Ana => ask who @Ana García @Ana Ruiz
assign 12 to Ana Ruiz => do give t12 @Ana Ruiz
assign 12 to an => no words|ask who @an|no who
close issue 14 => do finish i14
close #14 => ask which t14 i14
finish 12.5 => search|no words
finish 1,2 => no none 1|no none 2|search
order 20 doors for Friday => do make task "Order 20 doors" 2027-01-01
delete all done tasks => no many
who has 12 => search
comment on 12: not finished yet => do comment t12 "not finished yet"`,
  de: `
schließe 12 ab => do finish t12
12 ist fertig => do finish t12
12 ist nicht fertig => no not
gib 12 an Rosa => do give t12 @Rosa
verschiebe 12 auf Freitag => do day t12 2027-01-01 +t17 2027-01-04
lösche 12 => open delete t12
Türen bis Freitag Luis => do make task "Türen" @Luis 2027-01-01`,
  fr: `
ne ferme pas 12 => no not
donne 12 à Rosa => do give t12 @Rosa
reporte 12 à vendredi => do day t12 2027-01-01 +t17 2027-01-04
la 12 est terminée => do finish t12
supprime la tâche 12 => open delete t12`,
  it: `
chiudi la 12 => do finish t12
non chiudere la 12 => no not
assegna 12 a Rosa => do give t12 @Rosa
sposta 12 a venerdì => do day t12 2027-01-01 +t17 2027-01-04
porte per venerdì Luis => do make task "Porte" @Luis 2027-01-01`,
  pt: `
conclui a 12 => do finish t12
não feches a 12 => no not
passa a 12 para a Rosa => do give t12 @Rosa
move a 12 para sexta => do day t12 2027-01-01 +t17 2027-01-04
portas para sexta Luis => do make task "Portas" @Luis 2027-01-01`,
  ja: `
12を完了 => do finish t12
12を完了しないで => no not
12をRosaに渡す => do give t12 @Rosa
12を削除 => open delete t12`,
  zh: `
完成12 => do finish t12
不要完成12 => no not
把12交给Rosa => do give t12 @Rosa
把12移到星期五 => do day t12 2027-01-01 +t17 2027-01-04
删除12 => open delete t12`,
  th: `
ปิดงาน 12 => do finish t12
ไม่ปิดงาน 12 => no not
มอบ 12 ให้ Rosa => do give t12 @Rosa
ลบ 12 => open delete t12`,
}
export const TRAP_TABLE = Object.entries(TRAPS).flatMap(([lang, l]) => l.trim().split('\n').map((x) => { const [line, must] = x.split(' => '); return { lang, line, must } }))
