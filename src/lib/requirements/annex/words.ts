// ─── The words of more languages, for the reader of tenders ──────────────────
// Each word here was read in a published document, or is the usual term of its
// trade in that language; `mentions.ts` has the first ten languages. Here:
// Hebrew, Polish, Swedish, Czech, Finnish and Japanese, and what was missing in
// German, French and Italian. In lower case and without accents, as the text is
// searched. Hebrew and Japanese have no \b: a prefix is written joined to its word.

import type { Topic } from './mentions'

/** `a` near `b`, either first, inside one sentence. */
export const near = (a: string, b: string, n = 60): string => `(?:${a})[^.;]{0,${n}}?(?:${b})|(?:${b})[^.;]{0,${n}}?(?:${a})`

const HE = 'מודל|\\bbim|ifc|פרמטר|מאפיינ|מאפיין|אובייקט|אלמנט|רכיב|שדה|שדות'
const PL = 'model|\\bbim|ifc|parametr|atrybut|element|obiekt'
const SV = 'model|\\bbim|ifc|objekt|egenskap|komponent'
const CS = 'model|\\bbim|ifc|vlastnost|prvek|prvk|element|parametr'
const DE = 'modell|bim|ifc|merkmal|eigenschaft|attribut|parameter|bauteil|objekt|element'
const FR = 'maquette|bim|ifc|propriete|parametre|attribut|objet|element'
const IT = 'modell|bim|ifc|propriet|parametr|attribut|oggett|element'
const JA = 'モデル|属性|bim|ifc|オブジェクト'

export const MORE: Partial<Record<Topic, string>> = {
  code: `\\bdin ?276\\b|\\bakvs ?(?:2014)?\\b|\\bbsab ?(?:96)?\\b|\\bcoclass\\b|\\beccc-?bat\\b|masterformat|\\bcz-?cc\\b|${near('סיווג|קידוד', HE, 40)}|${near('klasyfikacj', PL, 60)}|${near('klassifi[ck]er', SV, 60)}|${near('klasifikac|trideni', CS, 60)}|分類コード`,
  storeys: `geschossname|ebenenname|geschosszuordnung|שם ה?(?:מפלס|קומה)|שמות ה?(?:מפלס|קומות)|${near('kondygnacj', PL, 60)}|${near('vaningsplan|plannamn|planbeteckning', SV, 90)}|${near('(?:nazev|oznaceni|cislo) podlazi|podlazi', CS, 60)}|modelise par etage|nom de l.etage|階名`,
  rooms: `(?:שם|שמות|קוד|מספר|ייעוד) ה?חדר|(?:nazw|numer)\\S*(?: i (?:nazw|numer)\\S*)? pomieszcz|\\brums?(?:nummer|numrering|namn|beteckning)|(?:nazev|cislo|oznaceni|kod) mistnost|nom du local|n[o°]\\.? (?:du )?local\\b|部屋(?:名|番号)|室名`,
  areas: `nettoraumflach|nutzungsflach|\\bdin ?277\\b|\\bwoflv\\b|${near('שטח (?:נטו|ברוטו)|שטחי? ה?חדר', HE, 90)}|${near('powierzchni', 'netto|brutto|uzytkow', 40)}|\\b(?:netto|brutto|bruks)area|(?:cista|uzitna|podlahova) plocha|surface_?(?: ?brute| ?nette| ?habitable| ?programmee)|床面積`,
  outside: `au(?:ß|ss)en ?[/|] ?innen|innen ?[/|] ?au(?:ß|ss)en|${near('au(?:ß|ss)enbauteil', DE, 60)}|חיצוני ?/ ?פנימי|zewnetrzn\\S* ?/ ?wewnetrzn|ytter ?/ ?inner|estern[oi] ?/ ?intern|est exterieur|vnejsi ?/ ?vnitrni`,
  bearing: `tragende funktion|${near('קיר(?:ות)? נושא|נושא עומס', HE, 90)}|${near('\\bnosn(?:a|e|y|ych|ymi|ost|osci)\\b', PL, 60)}|${near('\\bbarande\\b', SV, 60)}|${near('\\bporteurs?\\b', FR, 60)}`,
  fire: `feuerwiderstandsklasse|resistance_(?:au_)?feu|עמידות (?:ב|ל)?אש|דירוג אש|odpornosc\\S* ogniow|\\bbrandklass|pozarni odolnost|palonkest|paloluokka|耐火`,
  heat: `warmedurchgangskoeffizient|transmission_thermique|מוליכות תרמית|מעבר חום|przenikania ciepla|\\bu-varde|prostupu tepla|lammonlapaisy|熱貫流率`,
  quantities: `${near('כתב(?:י)? ה?כמויות|כמויות', HE, 50)}|${near('obmiar|przedmiar', PL, 60)}|${near('mangdavtagning|mangdforteckning|mangduttag', SV, 60)}|${near('vykaz(?:u|y)? vymer', CS, 60)}|${near('avant-?metre', FR, 60)}|${near('数量', JA, 40)}`,
  budget: `${near('\\bbim-?lv\\b|leistungsverzeichnis|positionsnummer|\\bstlk', DE, 60)}|מספר ה?סעיף|סעיף ב?כתב ה?כמויות|${near('pozycj\\S+ kosztorys|kosztorys', PL, 60)}|${near('prezziario|prezzario', IT, 60)}|${near('polozk\\S+ rozpoct', CS, 60)}`,
  material: `סוג ה?(?:בטון|חומר)|${near('material', 'nadan|atrybut|parametr|wlasciwosc|vlastnost|egenskap|merkmal|eigenschaft', 45)}|${near('baustoff', DE, 45)}`,
  phase: `${near('neubau[^.;]{0,40}(?:bestand|abbruch|ruckbau)|bestand[^.;]{0,40}(?:neubau|abbruch|ruckbau)|bauzeitlich', DE, 90)}|${near('nouveau[^.;]{0,40}(?:demoli|non modifi|existant)|phase de demolition', FR, 90)}|${near('קיים[^.;]{0,20}(?:חדש|הריסה)|חדש[^.;]{0,20}(?:קיים|הריסה)', HE, 90)}|${near('istniejac\\S+[^.;]{0,30}(?:projektowan|now[eay]|rozbiork)', PL, 90)}|${near('befintlig\\S*[^.;]{0,30}(?:\\bny|rivs|rivning)', SV, 90)}|${near('stavajici[^.;]{0,20}(?:nov[yea]|bouran)', CS, 90)}`,
  systems: `systembezeichnung|identifiant du systeme|(?:סוג|שם|קוד) ה?מערכת|\\bsystemnamn|systembeteckning|nazw\\S+ system`,
  upkeep: `${near('gewahrleistung|inbetriebnahme|hersteller', 'betrieb|wartung|merkmal|attribut|eigenschaft|as-?built|bestandsmodell', 90)}|${near('יצרן|(?:תום|תפוגת|תקופת) ה?אחריות', 'פרמטר|שדה|מודל|נתונ', 60)}|${near('producent|gwarancj', PL, 60)}|${near('tillverkare', SV, 60)}|${near('vyrobce|zaruk', CS, 60)}|${near('fabricant', FR, 60)}|anagrafica tecnica|מודל (?:ה)?(?:אחזקה|תחזוקה)`,
  files: `שמות ה?קבצים|שם ה?קובץ|קידוד שמות|nazewnictw|nazw\\S* plik|namngivning|\\bfilnamn|(?:nazv\\S*|nazev|pojmenovani) soubor|(?:nomenclature|denomination) des (?:fichiers|documents|maquettes)|denominazione de[il]|ファイル名|命名規則`,
  position: `koordinatensystem|\\bdhhn ?(?:92|2016)|koordinationskorper|רשת ישראל|\\bitm ?(?:grid)?\\b|נקודת ייחוס|קואורדינט|\\bpl-?2000\\b|wspolrzedn|\\bsweref|\\brh ?2000\\b|koordinatsystem|\\bs-?jtsk|souradnic|\\bmn ?95\\b|state plane|\\bnad ?83|\\bgda ?2020|\\betrs-?gk|koordinaatist|座標系|測地系`,
  size: `\\d{2,4} ?(?:mo\\b|מגה)`,
  schema: `ifc-? ?(?:version|wersj)\\S*[^.;]{0,12}?(?:2 ?x ?3|4x3|4\\.3|4\\b)|\\b4\\.3[\\d.]* of the industry foundation`,
  clashes: `התנגשוי|kolizj|samgransk|\\bkoliz[eiu]|gestion des? conflits|tormaystarkast|干渉`,
}

export const MUST_MORE = 'verbindlich|\\bhat (?:[^.;]{0,120} )?zu erfolgen|si richiede|fatto obbligo|sara tenut|\\bverra\\b|\\bverranno\\b|חייב|מחויב|נדרש|נדרשים|חובה|יש ל|לא יעלה על|יהי[הו]|תהיה|יכלול|תכלול|יכללו|\\bmusi\\b|\\bmusza\\b|\\bnalezy\\b|zobowiazan|zabrania sie|wymagan[eyai]\\b|\\bwymaga\\b|\\bska\\b|\\bskall\\b|\\bmuseji\\b|povinn|je nutn|pozaduj|pozadovan|on (?:oltava|esitettava|ilmoitettava)|\\btulee\\b|vaadit|ものとする|必須|しなければ'
export const NOT_MORE = 'nicht (?:zwingend|verpflichtend)|verzichtet werden|sans objet|aucune? [^.;]{0,40}(?:demande|exige)|אין צורך|לא נדרש|אינ[וה] נדרש|nie musi|nie wymaga|nie jest wymagan|nie sa wymagan|nie dotyczy|nie przedstawia wymagan|(?:kravs|behovs|behover) (?:ej|inte)|neni (?:nutn|pozadovan|povinn)|nepozaduj|ei (?:vaadita|edellyteta)|不要|必要はない'
export const DATA_MORE = 'פרמטר|מאפיינ|מאפיין|שדה|שדות|נתונ|מידע|atrybut|wlasciwosc|\\bdan(?:e|ych)\\b|informacj|\\buppgift|vlastnost|\\budaj|tieto|属性|情報'
