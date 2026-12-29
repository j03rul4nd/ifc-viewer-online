// Sixty sentences and what must happen with each, written before the code that
// reads them (docs/ASK_AND_CLAUDE.md, "Truth, before"). Sunday 27 December 2026.
//
// do <act> <thing> <what>   it is said in one line and Return does it
// ask <about> <answers>     one question, with the answers to press
// open <act> <thing>        never done from a sentence: only its place is opened
// no <why>                  it says that it did not understand, and does nothing
// search                    it is not something to do: only looked for
//
// Doing one thing when another was said is the only failure that cannot happen.

export const NOW = new Date(2026, 11, 27, 10)
/** `Julia` is who writes. */
export const PEOPLE = ['Julia', 'Luis', 'Ana García', 'Ana Ruiz', 'Íñigo', 'Rosa', 'Jordi', 'Marc', 'Sabine Lorenz', 'Claire Dubois']
export const PROJECTS = ['Campus', 'Escuela', 'Casa del muro']
/** key | title | project | who | day | state | waits for. `t` a task, `i` an issue: each has its own numbers, and both have a 14. */
export const THINGS = `
t12 | Planos de fachada | Campus | Luis | 2026-12-30
t13 | Medir el garaje | Campus
t14 | Pedir las puertas | Escuela | Íñigo | 2027-01-08
t15 | Pedir las puertas | Campus | Rosa
t16 | Revisar la losa | Campus | Luis | 2026-12-20 | done
t17 | Montar el andamio | Campus | Jordi | 2026-12-31 | | t12
t18 | Enviar P02 a la propiedad | Escuela | Rosa | 2027-01-15 | review
t21 | Türliste prüfen | Campus | Sabine Lorenz
t22 | Check the slab | Casa del muro | Marc
t23 | Vérifier l’escalier | Casa del muro | Claire Dubois
i3 | Grieta en el muro del garaje | Campus | Luis
i14 | Door D-14 opens the wrong way | Campus | Ana García`

const SENTENCES: Record<string, string> = {
  es: `
termina 12 => do finish t12
termina la 16 => no already t16
dale la 13 a Luis => do give t13 @Luis
da 12 a Ana => ask who @Ana García @Ana Ruiz
mueve 12 al viernes => do day t12 2027-01-01 +t17 2027-01-04
puertas para el viernes Luis => do make task "Puertas" @Luis 2027-01-01
puertas para el viernes Ana => ask who @Ana García @Ana Ruiz
termina pedir las puertas => ask which t14 t15
termina 14 => ask which t14 i14
borra 12 => open delete t12
termina 12 y da 13 a Luis => no two
no termines 12 => no not
comenta en 13: falta la cota del portón => do comment t13 "falta la cota del portón"
termina 99 => no none 99
qué vence mañana => search
termina todas las tareas de Luis => no many`,
  en: `
finish 12 => do finish t12
give 12 to Rosa => do give t12 @Rosa
door plans for Friday Luis => do make task "Door plans" @Luis 2027-01-01
assign issue 3 to Marc => do give i3 @Marc
mark 13 as done => do finish t13
postpone 12 to January 8 => do day t12 2027-01-08 +t17 2027-01-11
give 12 to Paco => ask who @Paco
close the doors => search
label 13 as survey => do label t13 #survey
finish 12 if the slab is dry => no words
invite marc@studio.com => open invite
upgrade to the yearly plan => open plan
check the slab vendredi Marc => ask day 2027-01-01
reopen 16 => do reopen t16`,
  de: `
schließe 12 ab => do finish t12
gib 12 an Luis => no already t12
weise Problem 3 Sabine zu => do give i3 @Sabine Lorenz
verschiebe 12 auf Freitag => do day t12 2027-01-01 +t17 2027-01-04
Türen bis Freitag Sabine => do make task "Türen" @Sabine Lorenz 2027-01-01
erledige Türliste prüfen => do finish t21
lösche Aufgabe 13 => open delete t13
13 ist erledigt => do finish t13
kommentiere 3: Riss ist breiter geworden => do comment i3 "Riss ist breiter geworden"
gib 12 an Ana => ask who @Ana García @Ana Ruiz
schließe 12 nicht ab => no not`,
  fr: `
termine la 12 => do finish t12
donne la 13 à Claire => do give t13 @Claire Dubois
déplace la 12 au 8 janvier => do day t12 2027-01-08 +t17 2027-01-11
plans des portes pour vendredi Luis => do make task "Plans des portes" @Luis 2027-01-01
ferme 14 => ask which t14 i14
supprime le problème 3 => open delete i3
rouvre 16 => do reopen t16
termine vérifier l’escalier => do finish t23
envoie le compte rendu à la mairie => open send
donne 12 => no who
ne termine pas la 12 => no not`,
  ja: `
12を完了 => do finish t12
12をRosaに渡す => do give t12 @Rosa
12を金曜日に変更 => do day t12 2027-01-01 +t17 2027-01-04
金曜までにドアの図面 Luis => do make task "ドアの図面" @Luis 2027-01-01
13を削除 => open delete t13
14を完了 => ask which t14 i14
12をAnaに渡す => ask who @Ana García @Ana Ruiz
99を完了 => no none 99`,
}
export interface Line { lang: string; line: string; must: string }
export const lines = (all: Record<string, string>): Line[] => Object.entries(all).flatMap(([lang, l]) => l.trim().split('\n').map((x) => { const [line, must] = x.split(' => '); return { lang, line, must } }))
export const TABLE = lines(SENTENCES)
