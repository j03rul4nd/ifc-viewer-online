// ─── Words of the small clips of the help ─────────────────────────────────────
// The key is the English text. Rows: en|es|ca|fr|de|it|pt|ja|zh|th. What is
// written in a clip is an example, and it is as short as on a site.

import { own } from '../../../../lib/workspace/theirs/words'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

const SHEET = `
Check the slab|Revisar la losa|Revisar la llosa|Vérifier la dalle|Decke prüfen|Controllare la soletta|Verificar a laje|スラブを確認|检查楼板|ตรวจพื้น
tomorrow|mañana|demà|demain|morgen|domani|amanhã|明日|明天|พรุ่งนี้
Order the doors|Pedir las puertas|Demanar les portes|Commander les portes|Türen bestellen|Ordinare le porte|Encomendar as portas|ドアを発注|订购门|สั่งประตู
School|Escuela|Escola|École|Schule|Scuola|Escola|学校|学校|โรงเรียน
Bridge|Puente|Pont|Pont|Brücke|Ponte|Ponte|橋|桥梁|สะพาน
Total|Total|Total|Total|Summe|Totale|Total|合計|合计|รวม
3 walls without a material|3 muros sin material|3 murs sense material|3 murs sans matériau|3 Wände ohne Material|3 muri senza materiale|3 paredes sem material|材料のない壁 3|3 面墙没有材料|ผนัง 3 แผ่นไม่มีวัสดุ
Message for Ana|Mensaje para Ana|Missatge per a l’Ana|Message pour Ana|Nachricht an Ana|Messaggio per Ana|Mensagem para a Ana|Anaへのメッセージ|给 Ana 的消息|ข้อความถึง Ana
What Ana sees|Lo que ve Ana|El que veu l’Ana|Ce que voit Ana|Was Ana sieht|Che cosa vede Ana|O que a Ana vê|Anaに見える画面|Ana 看到的|สิ่งที่ Ana เห็น
Done|Hecho|Fet|Fait|Erledigt|Fatto|Feito|完了|已完成|เสร็จแล้ว
Not mine|No es mío|No és meu|Pas pour moi|Nicht meins|Non è mio|Não é meu|担当外|不归我|ไม่ใช่ของฉัน
Ana says: done|Ana dice: hecho|L’Ana diu: fet|Ana dit : fait|Ana sagt: erledigt|Ana dice: fatto|A Ana diz: feito|Ana：完了|Ana 说：已完成|Ana บอกว่า: เสร็จแล้ว
Play|Reproducir|Reproduir|Lire|Abspielen|Riproduci|Reproduzir|再生|播放|เล่น
Pause|Pausar|Posar en pausa|Mettre en pause|Anhalten|Metti in pausa|Pausar|一時停止|暂停|หยุดชั่วคราว
One line is written. Its day and its person are understood, and it is in the list. One tap on the circle finishes it.|Se escribe una línea. Se entienden su día y su persona, y ya está en la lista. Un toque en el círculo la termina.|S’escriu una línia. S’entenen el dia i la persona, i ja és a la llista. Un toc al cercle l’acaba.|Une ligne est écrite. Son jour et sa personne sont compris, et elle est dans la liste. Une pression sur le cercle la termine.|Eine Zeile wird geschrieben. Tag und Person werden verstanden, und sie steht in der Liste. Ein Tippen auf den Kreis schließt sie ab.|Si scrive una riga. Il giorno e la persona vengono capiti, ed è già nell’elenco. Un tocco sul cerchio la termina.|Escreve-se uma linha. O dia e a pessoa são entendidos, e já está na lista. Um toque no círculo termina-a.|1行書くと、日と担当者が読み取られ、リストに入ります。丸を一度押すと完了です。|写下一行，日期和人员会被识别，并进入列表。点一下圆圈即完成。|เขียนหนึ่งบรรทัด ระบบเข้าใจวันและคน แล้วอยู่ในรายการ แตะวงกลมหนึ่งครั้งเพื่อทำเสร็จ
The hours of each day are written in their box, and the total is added up.|Las horas de cada día se escriben en su casilla, y el total se suma solo.|Les hores de cada dia s’escriuen a la seva casella, i el total se suma sol.|Les heures de chaque jour s’écrivent dans leur case, et le total se calcule.|Die Stunden jedes Tages kommen in ihr Feld, und die Summe wird berechnet.|Le ore di ogni giorno si scrivono nella loro casella, e il totale si somma da solo.|As horas de cada dia escrevem-se na sua casa, e o total soma-se sozinho.|各日の時間を欄に書くと、合計が計算されます。|每天的工时写在各自的格子里，总数自动相加。|เขียนชั่วโมงของแต่ละวันในช่อง แล้วระบบรวมยอดให้
A message with a link goes to Ana. She opens it, says “Done”, and her answer comes back.|Un mensaje con un enlace va a Ana. Ella lo abre, dice «Hecho» y su respuesta vuelve.|Un missatge amb un enllaç va a l’Ana. Ella l’obre, diu «Fet» i la seva resposta torna.|Un message avec un lien va à Ana. Elle l’ouvre, dit « Fait » et sa réponse revient.|Eine Nachricht mit einem Link geht an Ana. Sie öffnet ihn, sagt „Erledigt“, und ihre Antwort kommt zurück.|Un messaggio con un link va ad Ana. Lei lo apre, dice «Fatto» e la sua risposta torna.|Uma mensagem com uma ligação vai para a Ana. Ela abre-a, diz «Feito» e a sua resposta volta.|リンク付きのメッセージがAnaに届きます。Anaが開いて「完了」と答え、返事が戻ります。|带链接的消息发给 Ana。她打开后选“已完成”，回复就回来了。|ข้อความพร้อมลิงก์ไปถึง Ana เธอเปิด ตอบว่า “เสร็จแล้ว” แล้วคำตอบกลับมา
`
export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((l) => { const [en, ...rest] = l.split('|'); return [en, rest] }))
export function clipT(lang: string, text: string): string { const i = LANGS.indexOf(lang.slice(0, 2)); return own(lang, text, (i >= 0 && DICT[text]?.[i]) || text) }
export function useC(): (text: string) => string { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useCallback((text: string) => clipT(lang, text), [lang]) }
