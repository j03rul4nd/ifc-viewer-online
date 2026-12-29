// A third list, written when the reading was finished and run on it once, to
// know how it does with what it had not seen. What came out that first time is
// written in docs/ASK_AND_CLAUDE.md. Same signs as ./sentences-fixture.

const UNSEEN: Record<string, string> = {
  es: `
da por terminada la 12 => do finish t12
la 13 la hace Marc => do give t13 @Marc|search|no words
la 13 que la haga Marc => do give t13 @Marc|search|no words
termina la 12 si puedes => do finish t12|no words
no hace falta terminar la 12 => no not|no words|search
casi termino la 12 => search|no words
cierra la 12 pero no la 13 => no words|no not|no two
termina 12 a 14 => no words|no many|search|no two
pasa la 12 al viernes 8 de enero => do day t12 2027-01-08 +t17 2027-01-11
pasa la 12 al viernes 9 de enero => no day|no words|ask day 2027-01-09
la 12 para el lunes => do day t12 2026-12-28|ask which t12|search
la 12 ya no es urgente => no words|no not|search
quita la etiqueta EI60 de la 13 => no words|search|no not
¿puedes cerrar la 12? => do finish t12|search|no words
cambia el título de la 12 a Planos de cubierta => no words|search
comenta en la 12 que falta la cubierta => do comment t12 "falta la cubierta"|do comment t12 "que falta la cubierta"|no text
da la grieta a Marc => do give i3 @Marc|ask which i3
termina el andamio => do finish t17|ask which t17
termina el garaje => ask which t13 i3|ask which i3 t13
da pedir las puertas a Marc => ask which t14 t15|ask which t15 t14
termina la tarea 14 => do finish t14
da la 14 a Marc => ask which t14 i14
puertas EI60 para el viernes => do make task "Puertas EI60" 2027-01-01
comprar 3 cascos mañana => do make task "Comprar 3 cascos" 2026-12-28
planta 12 revisada => search|no words
el 12 de enero llamar a Luis => do make task "Llamar a Luis" 2027-01-12|ask who @Luis
la 99 para el viernes => no none 99
hoy no viene Luis => search|no words
invita a Marc al proyecto => open invite
manda la 12 a la papelera => open delete t12|no words|open send
sube la 12 de precio => no words|search`,
  en: `
mark 12 as not done => no not|do reopen t12|no words|no already t12
reopen 16 and give it to Marc => no two
give 13 to Marc by Friday => do give t13 @Marc 2027-01-01
push 12 back a week => do day t12 2027-01-06 +t17 2027-01-07|no words|search
finish everything of Luis => no many|no words|search
is anyone doing 13? => search
give 12 to nobody => no words|ask who @nobody
unassign 12 => no words|search
Rosa finished 12 => do finish t12|no words|search
finish the slab => do finish t22|ask which t22
move Friday to 12 => no words|search
undo => search|no words
give 12 to the electrician => ask who @the electrician|ask who @electrician|no words
label 12 urgent => do label t12 #urgent|do change t12|search
new issue: crack in slab for Marc => ask who @Marc`,
  ca: `
la 13 per a la Rosa => do give t13 @Rosa|search|ask which t13
tanca la 12 i la 13 => do finish t12 t13
comenta a la 12: falta la coberta => do comment t12 "falta la coberta"`,
  fr: `
termine la 12 et la 13 => do finish t12 t13
la 12 n’est pas terminée => no not
commente la 12 : il manque le toit => do comment t12 "il manque le toit"`,
  de: `
12 noch nicht abschließen => no not
verschiebe 12 um eine Woche => do day t12 2027-01-06 +t17 2027-01-07
gib 13 nicht an Rosa => no not`,
  it: `
la 12 non è finita => no not
sposta 12 di una settimana => do day t12 2027-01-06 +t17 2027-01-07`,
  pt: `
a 12 ainda não está feita => no not
fecha a 12 e a 13 => do finish t12 t13`,
  ja: `
12はまだ完了していない => no not|search|no words
12を金曜日に移す => do day t12 2027-01-01 +t17 2027-01-04`,
  zh: `
12还没完成 => no not|search|no words
重新打开16 => do reopen t16`,
  th: `
งาน 12 ยังไม่เสร็จ => no not|search|no words
เปิดงาน 16 อีกครั้ง => do reopen t16`,
}
export const UNSEEN_TABLE = Object.entries(UNSEEN).flatMap(([lang, l]) => l.trim().split('\n').map((x) => { const [line, must] = x.split(' => '); return { lang, line, must } }))
