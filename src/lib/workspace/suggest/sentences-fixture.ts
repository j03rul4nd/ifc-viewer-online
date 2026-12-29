// What people write in the line, and what a person who reads it would do with
// it: written before the code that reads them (docs/WORK_FAST.md, "N. Work").
// Sunday 27 December 2026. On the right: the title | @who | day or first..last |
// hours | how often and its first day | >project | high. What is asked begins
// with ?, what is said and not taken with !, somebody new with +.

import { FOUND, FRESH } from './sentences-more-fixture'

export const PEOPLE = ['Julia', 'Luis', 'Ana García', 'Ana Ruiz', 'Íñigo', 'Mar', 'Rosa', 'Jordi', 'Carlos Mayo', 'Domingo', '田中 太郎', '张伟', 'สมชาย']
export const PROJECTS = ['Casa del muro', 'Escuela', 'Nave']

/** The office of the examiner: her fifteen, and the ones she tried after. */
const JULIA = `
Revisar la losa de la casa mañana Ana García 3h => Revisar la losa de la casa | @Ana García | 2026-12-28 | 3h
Llamar a Fontanería Vila el martes por el baño, 30 min => Llamar a Fontanería Vila por el baño | 2026-12-29 | 0.5h
Acta de obra cada viernes Marta => Acta de obra Marta | week 2027-01-01 | +Marta
Pedir las puertas el 31 de febrero Íñigo => Pedir las puertas el 31 de febrero | @Íñigo | !31 de febrero
Medir el garaje el lunes Íñigo 2 horas => Medir el garaje | @Íñigo | 2026-12-28 | 2h
Planos de cubierta para el 8 de enero Ana Ruiz 12h => Planos de cubierta | @Ana Ruiz | 2027-01-08 | 12h
Contestar a la licencia pasado mañana Ana 1h => Contestar a la licencia Ana | 2026-12-29 | 1h | ?@Ana García | ?@Ana Ruiz
Luis tiene que enviar el presupuesto antes del jueves => Luis tiene que enviar el presupuesto | 2026-12-30 | ?@Luis
Avisar al ayuntamiento hoy yo, urgente => Avisar al ayuntamiento | @Julia | 2026-12-27 | high
Comprobar pilares del 4 al 8 de enero Luis 20h => Comprobar pilares | @Luis | 2027-01-04..2027-01-08 | 20h
Marta y Luis visitan la obra el miércoles a las 10 => Marta y Luis visitan la obra a las 10 | 2026-12-30 | ?@Luis | !a las 10
Comprar café => Comprar café
Facturar a Casa Muro a fin de mes => Facturar a Casa Muro | 2026-12-31
Repasar la escalera en dos semanas Nines media jornada => Repasar la escalera Nines media jornada | 2027-01-10 | ?4h | +Nines
Preguntar a José Ángel por las ventanas 15/1 1,5 h => Preguntar a José Ángel por las ventanas | 2027-01-15 | 1.5h`
const SENTENCES: Record<string, string> = {
  es: `${JULIA}
Baños y desagües Casa del muro jueves 10h Pepe Vila => Baños y desagües Pepe Vila | 2026-12-31 | 10h | >Casa del muro | +Pepe Vila
Planos de fachada Escuela Luis miércoles 8h => Planos de fachada | @Luis | 2026-12-30 | 8h | >Escuela
Mañana a primera hora hormigonar la zapata 3 Luis => A primera hora hormigonar la zapata 3 | @Luis | 2026-12-28 | !a primera hora
El lunes que viene replanteo de la planta 2 con Rosa => Replanteo de la planta 2 con Rosa | 2026-12-28
Medir Sant Jordi 8 el viernes => Medir Sant Jordi 8 | 2027-01-01
Enviar P02 a la propiedad antes del 15/1 Íñigo => Enviar P02 a la propiedad | @Íñigo | 2027-01-14
Revisar la fachada Mar mañana => Revisar la fachada | @Mar | 2026-12-28
Limpiar el paseo del mar el jueves => Limpiar el paseo del mar | 2026-12-31
Reunión de obra todos los martes a las 9 => Reunión de obra a las 9 | week 2026-12-29 | !a las 9
Llamar a Carlos Mayo el 3 de mayo => Llamar a Carlos Mayo | 2027-05-03
Pilares del 4 al 8 Luis => Pilares del 4 al 8 | @Luis | ?2027-01-04..2027-01-08
La reunión del lunes la prepara Rosa => La reunión del lunes la prepara Rosa | @Rosa | ?2026-12-28
Montar el andamio lunes y martes => Montar el andamio lunes y martes | ?2026-12-28 | ?2026-12-29
Podar los árboles en mayo => Podar los árboles en mayo | !en mayo
Entregar las llaves mañana por la mañana => Entregar las llaves por la mañana | 2026-12-28 | !por la mañana
Cortar el agua de 9 a 11h el martes => Cortar el agua de 9 a 11h | 2026-12-29 | !de 9 a 11h
Medir ayer Luis => Medir ayer | @Luis | !ayer
Cambiar el tubo de 1/2 del baño => Cambiar el tubo de 1/2 del baño
Revisar la caldera Domingo => Revisar la caldera | @Domingo
Revisar la caldera el domingo => Revisar la caldera | 2027-01-03
Visitar la nave Luis, Íñigo mañana 2h30 => Visitar la nave | @Luis | @Íñigo | 2026-12-28 | 2.5h
Engrasar la grúa cada 15 días => Engrasar la grúa | 2weeks
Engrasar la grúa cada 10 días => Engrasar la grúa cada 10 días | !cada 10 días
Tapar el hueco del ascensor hoy Rosa y Luis => Tapar el hueco del ascensor | @Luis | @Rosa | 2026-12-27
Pedir cristal el viernes a Marta => Pedir cristal a Marta | 2027-01-01 | +Marta
Pedir cristal el viernes a Rosa => Pedir cristal a Rosa | 2027-01-01 | ?@Rosa
el viernes a Marta => A Marta | 2027-01-01 | +Marta
Comprar tornillos para la obra de Paco mañana => Comprar tornillos para la obra de Paco | 2026-12-28`,
  ca: `
Revisar la llosa demà la Rosa 3h => Revisar la llosa | @Rosa | 2026-12-28 | 3h
Comprovar pilars del 4 al 8 de gener Luis 20h => Comprovar pilars | @Luis | 2027-01-04..2027-01-08 | 20h
Acta d’obra cada divendres Marta => Acta d’obra Marta | week 2027-01-01 | +Marta
Demanar les portes el 31 de febrer => Demanar les portes el 31 de febrer | !31 de febrer
Enviar el pressupost abans de dijous Luis => Enviar el pressupost | @Luis | 2026-12-30
Visitar l’obra dimecres a les 10 => Visitar l’obra a les 10 | 2026-12-30 | !a les 10
Facturar a Casa Muro a final de mes => Facturar a Casa Muro | 2026-12-31
Mesurar Sant Jordi 8 divendres => Mesurar Sant Jordi 8 | 2027-01-01
Demà passat trucar al guixaire => Trucar al guixaire | 2026-12-29
Repassar l’escala d’aquí a dues setmanes mitja jornada => Repassar l’escala mitja jornada | 2027-01-10 | ?4h
Parlar amb la Rosa de la planta 2 => Parlar amb la Rosa de la planta 2`,
  en: `
Check the slab tomorrow Rosa 3h => Check the slab | @Rosa | 2026-12-28 | 3h
Check pillars from 4 to 8 January Luis 20h => Check pillars | @Luis | 2027-01-04..2027-01-08 | 20h
Order the doors January 4-8 => Order the doors | 2027-01-04..2027-01-08
Site report every Friday Marta => Site report Marta | week 2027-01-01 | +Marta
Order the doors by 31 February => Order the doors by 31 February | !31 February
Luis has to call the council before Thursday => Luis has to call the council | 2026-12-30 | ?@Luis
Walk the site on Wednesday at 10 => Walk the site at 10 | 2026-12-30 | !at 10
Friday meeting notes => Friday meeting notes | ?2027-01-01
Room 2 may flood => Room 2 may flood
Invoice Casa Muro at the end of the month => Invoice Casa Muro | 2026-12-31
Go over the stairs in two weeks half a day => Go over the stairs half a day | 2027-01-10 | ?4h
Measure the gap the day after tomorrow 90 min => Measure the gap | 2026-12-29 | 1.5h
Deliver the plans 1/15 => Deliver the plans 1/15 | ?2027-01-15
Paint the doors 8h Luis => Paint the doors | @Luis | 8h`,
  fr: `
Vérifier la dalle demain Rosa 3h => Vérifier la dalle | @Rosa | 2026-12-28 | 3h
Contrôler les poteaux du 4 au 8 janvier Luis 20h => Contrôler les poteaux | @Luis | 2027-01-04..2027-01-08 | 20h
Compte rendu chaque vendredi Marta => Compte rendu Marta | week 2027-01-01 | +Marta
Commander les portes le 31 février => Commander les portes le 31 février | !31 février
Envoyer le devis avant jeudi Luis => Envoyer le devis | @Luis | 2026-12-30
Réunion mercredi à 10h => Réunion à 10h | 2026-12-30 | !à 10h
Facturer Casa Muro fin janvier => Facturer Casa Muro | 2027-01-31
Livraison du béton après-demain => Livraison du béton | 2026-12-29
Revoir l’escalier dans deux semaines demi-journée => Revoir l’escalier demi-journée | 2027-01-10 | ?4h
Peindre le mur côté mer => Peindre le mur côté mer
Revoir les plans lundi 4 janvier 2h30 => Revoir les plans | 2027-01-04 | 2.5h
Appeler Rosa => Appeler Rosa | ?@Rosa`,
  de: `
Decke prüfen morgen Rosa 3 Std. => Decke prüfen | @Rosa | 2026-12-28 | 3h
Stützen prüfen vom 4. bis 8. Januar Luis 20h => Stützen prüfen | @Luis | 2027-01-04..2027-01-08 | 20h
Baubericht jeden Freitag Marta => Baubericht Marta | week 2027-01-01 | +Marta
Türen bestellen am 31. Februar => Türen bestellen am 31. Februar | !31. Februar
Angebot schicken vor Donnerstag Luis => Angebot schicken | @Luis | 2026-12-30
Baustelle besuchen am Mittwoch um 10 Uhr => Baustelle besuchen um 10 Uhr | 2026-12-30 | !um 10 Uhr
Rechnung stellen Ende des Monats => Rechnung stellen | 2026-12-31
Treppe prüfen in zwei Wochen halber Tag => Treppe prüfen halber Tag | 2027-01-10 | ?4h
Pläne abgeben am 4.1. => Pläne abgeben | 2027-01-04
Fenster im 2. OG messen übermorgen => Fenster im 2. OG messen | 2026-12-29
Beton bestellen am Morgen => Beton bestellen am Morgen | !am Morgen
Kapitel 4.1 lesen => Kapitel 4.1 lesen
Freitag Geländer streichen Luis => Geländer streichen | @Luis | 2027-01-01`,
  it: `
Controllare la soletta domani Rosa 3 ore => Controllare la soletta | @Rosa | 2026-12-28 | 3h
Verificare i pilastri dal 4 all’8 gennaio Luis 20h => Verificare i pilastri | @Luis | 2027-01-04..2027-01-08 | 20h
Verbale di cantiere ogni venerdì Marta => Verbale di cantiere Marta | week 2027-01-01 | +Marta
Ordinare le porte il 31 febbraio => Ordinare le porte il 31 febbraio | !31 febbraio
Inviare il preventivo prima di giovedì Luis => Inviare il preventivo | @Luis | 2026-12-30
Sopralluogo mercoledì alle 10 => Sopralluogo alle 10 | 2026-12-30 | !alle 10
Fatturare a Casa Muro a fine mese => Fatturare a Casa Muro | 2026-12-31
Rivedere la scala tra due settimane mezza giornata => Rivedere la scala mezza giornata | 2027-01-10 | ?4h
Dipingere il muro lato mar => Dipingere il muro lato mar
Dopodomani chiamare il gruista => Chiamare il gruista | 2026-12-29
Misurare via Sant Jordi 8 domenica => Misurare via Sant Jordi 8 | 2027-01-03`,
  pt: `
Rever a laje amanhã Rosa 3 horas => Rever a laje | @Rosa | 2026-12-28 | 3h
Verificar pilares de 4 a 8 de janeiro Luis 20h => Verificar pilares | @Luis | 2027-01-04..2027-01-08 | 20h
Ata de obra todas as sextas-feiras Marta => Ata de obra Marta | week 2027-01-01 | +Marta
Encomendar as portas no dia 31 de fevereiro => Encomendar as portas no dia 31 de fevereiro | !31 de fevereiro
Enviar o orçamento antes de quinta-feira Luis => Enviar o orçamento | @Luis | 2026-12-30
Visitar a obra na quarta às 10 => Visitar a obra às 10 | 2026-12-30 | !às 10
Faturar a Casa Muro no fim do mês => Faturar a Casa Muro | 2026-12-31
Dar a segunda demão no corredor => Dar a segunda demão no corredor
Rever a escada daqui a duas semanas meia jornada => Rever a escada meia jornada | 2027-01-10 | ?4h
Pintar as 3 portas depois de amanhã => Pintar as 3 portas | 2026-12-29
Medir o vão segunda Luis => Medir o vão | @Luis | 2026-12-28`,
  ja: `
スラブ確認 明日 田中 3時間 => スラブ確認 | @田中 太郎 | 2026-12-28 | 3h
明日スラブを確認する => スラブを確認する | 2026-12-28
1月4日から8日まで柱の検査 => 柱の検査 | 2027-01-04..2027-01-08
現場日報を送る 毎週金曜日 Marta => 現場日報を送る Marta | week 2027-01-01 | +Marta
2月31日までにドアを注文 => 2月31日までにドアを注文 | !2月31日
木曜日より前に見積を送る => 見積を送る | 2026-12-30
水曜日10時に現場確認 => 10時に現場確認 | 2026-12-30 | !10時
月曜日の会議の資料 => 月曜日の会議の資料 | ?2026-12-28
今月末までに請求書を出す => 請求書を出す | 2026-12-31
2週間後に階段を見直す 半日 => 階段を見直す 半日 | 2027-01-10 | ?4h
明日香の図面を送る => 明日香の図面を送る
図面を1/4に提出 => 図面を提出 | 2027-01-04`,
  zh: `
检查楼板 明天 张伟 3小时 => 检查楼板 | @张伟 | 2026-12-28 | 3h
明天检查楼板 => 检查楼板 | 2026-12-28
1月4日到8日检查柱子 => 检查柱子 | 2027-01-04..2027-01-08
发送工地日报 每周五 Marta => 发送工地日报 Marta | week 2027-01-01 | +Marta
2月31日前订门 => 2月31日前订门 | !2月31日
周四之前发报价 => 发报价 | 2026-12-30
周三上午10点去工地 => 上午10点去工地 | 2026-12-30 | !上午10点
检查3号楼 => 检查3号楼
月底开发票 => 开发票 | 2026-12-31
两周后检查楼梯 半天 => 检查楼梯 半天 | 2027-01-10 | ?4h
周一的会议资料 => 周一的会议资料 | ?2026-12-28
每周一次检查楼板 => 检查楼板 | week`,
  th: `
ตรวจแผ่นพื้น พรุ่งนี้ สมชาย 3 ชม. => ตรวจแผ่นพื้น | @สมชาย | 2026-12-28 | 3h
พรุ่งนี้ตรวจแผ่นพื้น => ตรวจแผ่นพื้น | 2026-12-28
ตรวจเสา วันที่ 4 ถึง 8 มกราคม => ตรวจเสา | 2027-01-04..2027-01-08
ส่งรายงานหน้างาน ทุกวันศุกร์ Marta => ส่งรายงานหน้างาน Marta | week 2027-01-01 | +Marta
สั่งประตู วันที่ 31 กุมภาพันธ์ => สั่งประตู วันที่ 31 กุมภาพันธ์ | !31 กุมภาพันธ์
ส่งใบเสนอราคาก่อนวันพฤหัสบดี => ส่งใบเสนอราคา | 2026-12-30
ไปหน้างานวันพุธ เวลา 10.00 น. => ไปหน้างาน เวลา 10.00 น. | 2026-12-30 | !เวลา 10.00 น.
วางบิลสิ้นเดือน => วางบิล | 2026-12-31
ตรวจบันได อีกสองสัปดาห์ ครึ่งวัน => ตรวจบันได ครึ่งวัน | 2027-01-10 | ?4h
ตรวจชั้น 2 => ตรวจชั้น 2
เอกสารประชุมของวันจันทร์ => เอกสารประชุมของวันจันทร์ | ?2026-12-28`,
}
/** Looked at after the code was made with the ones above. */
const AFTER: Record<string, string> = {
  es: `
Pedir puertas Luis 31/2/2027 => Pedir puertas 31/2/2027 | @Luis | !31/2/2027
Ana Ruiz: enviar los planos el lunes => Enviar los planos | @Ana Ruiz | 2026-12-28
Luis y Rosa, medir el patio mañana => Medir el patio | @Luis | @Rosa | 2026-12-28
Recoger los planos la semana que viene Luis => Recoger los planos la semana que viene | @Luis | ?2026-12-28 | ?2027-01-01
Certificación de diciembre para el 30 Rosa => Certificación de diciembre para el 30 | @Rosa | ?2026-12-30
Revisar planos A-101 y A-102 lunes Íñigo 3h y media => Revisar planos A-101 y A-102 | @Íñigo | 2026-12-28 | 3.5h
Preguntar precio 3 puertas a Carpintería Soler antes del 20 de enero => Preguntar precio 3 puertas a Carpintería Soler | 2027-01-19
Repasar acta del 15/1 mañana Luis => Repasar acta del 15/1 | @Luis | 2026-12-28
Reunión 10h mañana Luis => Reunión 10h | @Luis | 2026-12-28 | ?10h
Enviar fotos 3 y 4 de enero => Enviar fotos 3 y 4 de enero | ?2027-01-04
Revisar Casa del muro => Revisar Casa del muro | >Casa del muro
Planos de Casa del muro mañana Rosa => Planos de Casa del muro | @Rosa | 2026-12-28 | >Casa del muro
Domingo revisa la caldera el lunes => Domingo revisa la caldera | 2026-12-28 | ?@Domingo
Alquilar grúa de lunes a miércoles => Alquilar grúa | 2026-12-28..2026-12-30
Cambiar el horario de 8h a 7h => Cambiar el horario de 8h a 7h | !de 8h a 7h`,
  en: `
Drawings for monday's meeting => Drawings for monday's meeting | ?2026-12-28
Weekly report to the client => Weekly report to the client | ?week
Paint wall Jan 5th to Jan 9th Luis => Paint wall | @Luis | 2027-01-05..2027-01-09
Check A and B on Monday and Thursday => Check A and B on Monday and Thursday | ?2026-12-28 | ?2026-12-31`,
  de: `
Rechnung vom 4.1. prüfen => Rechnung vom 4.1. prüfen | ?2027-01-04
Maße nehmen im EG am Do. => Maße nehmen im EG | 2026-12-31`,
  pt: `
Limpar a obra às segundas => Limpar a obra | week 2026-12-28`,
  ja: `
毎週金曜日に日報を送る => 日報を送る | week 2027-01-01
3時間で終わる作業 => 3時間で終わる作業 | ?3h`,
  zh: `
下周三前提交图纸 => 提交图纸 | 2026-12-29
给张伟打电话 明天 => 给张伟打电话 | 2026-12-28`,
  th: `
เทคอนกรีต 5 ม.ค. 2570 สมชาย => เทคอนกรีต | @สมชาย | 2027-01-05`,
}
export const TABLE = [SENTENCES, AFTER, FOUND, FRESH].flatMap((all) => Object.entries(all)).flatMap(([lang, rows]) => rows.trim().split('\n').map((r) => { const [line, answer] = r.split(' => '); return { lang, line, answer } }))
