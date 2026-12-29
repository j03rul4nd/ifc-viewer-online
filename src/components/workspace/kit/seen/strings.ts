// ─── Words of what is seen and not read ───────────────────────────────────────
// docs/SEEN_AT_ONCE.md. The key is the English text; each row lists es, ca, fr,
// de, it, pt, ja, zh, th. strings.test.ts checks every row.

import { own } from '../../../../lib/workspace/theirs/words'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS } from '../../sections/projects/strings'
import { many as manyOf } from '../../sections/round/strings'

const SHEET = `
{{n}} new/{{n}} new|{{n}} nuevo/{{n}} nuevos|{{n}} nou/{{n}} nous|{{n}} nouveau/{{n}} nouveaux|{{n}} neu/{{n}} neu|{{n}} nuovo/{{n}} nuovi|{{n}} novo/{{n}} novos|新規 {{n}}|新增 {{n}}|ใหม่ {{n}}
{{n}} moved or changed/{{n}} moved or changed|{{n}} movido o cambiado/{{n}} movidos o cambiados|{{n}} mogut o canviat/{{n}} moguts o canviats|{{n}} déplacé ou modifié/{{n}} déplacés ou modifiés|{{n}} verschoben oder geändert/{{n}} verschoben oder geändert|{{n}} spostato o cambiato/{{n}} spostati o cambiati|{{n}} movido ou alterado/{{n}} movidos ou alterados|移動・変更 {{n}}|移动或更改 {{n}}|ย้ายหรือเปลี่ยน {{n}}
{{n}} gone/{{n}} gone|{{n}} quitado/{{n}} quitados|{{n}} tret/{{n}} trets|{{n}} supprimé/{{n}} supprimés|{{n}} entfernt/{{n}} entfernt|{{n}} tolto/{{n}} tolti|{{n}} retirado/{{n}} retirados|削除 {{n}}|移除 {{n}}|เอาออก {{n}}
{{n}} problem/{{n}} problems|{{n}} problema/{{n}} problemas|{{n}} problema/{{n}} problemes|{{n}} problème/{{n}} problèmes|{{n}} Problem/{{n}} Probleme|{{n}} problema/{{n}} problemi|{{n}} problema/{{n}} problemas|問題 {{n}} 件|{{n}} 个问题|{{n}} ปัญหา
{{n}} is only a repeated name/{{n}} are only repeated names|{{n}} es solo un nombre repetido/{{n}} son solo nombres repetidos|{{n}} és només un nom repetit/{{n}} són només noms repetits|{{n}} n’est qu’un nom répété/{{n}} ne sont que des noms répétés|{{n}} ist nur ein doppelter Name/{{n}} sind nur doppelte Namen|{{n}} è solo un nome ripetuto/{{n}} sono solo nomi ripetuti|{{n}} é só um nome repetido/{{n}} são só nomes repetidos|うち {{n}} 件は名前の重複のみ|其中 {{n}} 个只是名称重复|{{n}} เป็นแค่ชื่อซ้ำ
Problems before: {{a}}. Now: {{b}}.|Problemas antes: {{a}}. Ahora: {{b}}.|Problemes abans: {{a}}. Ara: {{b}}.|Problèmes avant : {{a}}. Maintenant : {{b}}.|Probleme vorher: {{a}}. Jetzt: {{b}}.|Problemi prima: {{a}}. Ora: {{b}}.|Problemas antes: {{a}}. Agora: {{b}}.|以前の問題：{{a}}。現在：{{b}}。|之前的问题：{{a}}。现在：{{b}}。|ปัญหาก่อนหน้า: {{a}} ตอนนี้: {{b}}
{{n}} new problem/{{n}} new problems|{{n}} nuevo/{{n}} nuevos|{{n}} nou/{{n}} nous|{{n}} nouveau/{{n}} nouveaux|{{n}} neues/{{n}} neue|{{n}} nuovo/{{n}} nuovi|{{n}} novo/{{n}} novos|新しい問題 {{n}}|新问题 {{n}}|ปัญหาใหม่ {{n}}
{{n}} still there/{{n}} still there|{{n}} sigue ahí/{{n}} siguen ahí|{{n}} encara hi és/{{n}} encara hi són|{{n}} toujours là/{{n}} toujours là|{{n}} noch da/{{n}} noch da|{{n}} ancora lì/{{n}} ancora lì|{{n}} continua lá/{{n}} continuam lá|まだある {{n}}|仍存在 {{n}}|ยังอยู่ {{n}}
{{n}} fixed/{{n}} fixed|{{n}} arreglado/{{n}} arreglados|{{n}} arreglat/{{n}} arreglats|{{n}} corrigé/{{n}} corrigés|{{n}} behoben/{{n}} behoben|{{n}} risolto/{{n}} risolti|{{n}} corrigido/{{n}} corrigidos|修正済み {{n}}|已修正 {{n}}|แก้แล้ว {{n}}
{{n}} whose element is gone/{{n}} whose element is gone|{{n}} sin su elemento, que se quitó/{{n}} sin su elemento, que se quitó|{{n}} sense el seu element, que es va treure/{{n}} sense el seu element, que es va treure|{{n}} dont l’élément a été supprimé/{{n}} dont l’élément a été supprimé|{{n}} ohne Bauteil, es wurde entfernt/{{n}} ohne Bauteil, es wurde entfernt|{{n}} il cui elemento è stato tolto/{{n}} il cui elemento è stato tolto|{{n}} cujo elemento foi retirado/{{n}} cujo elemento foi retirado|要素が削除された {{n}}|构件已移除 {{n}}|{{n}} ที่ชิ้นงานถูกเอาออก
{{n}} that nobody can tell/{{n}} that nobody can tell|{{n}} que no se sabe/{{n}} que no se saben|{{n}} que no se sap/{{n}} que no se saben|{{n}} dont on ne sait rien/{{n}} dont on ne sait rien|{{n}} unbekannt/{{n}} unbekannt|{{n}} che non si sa/{{n}} che non si sanno|{{n}} que não se sabe/{{n}} que não se sabem|不明 {{n}}|无法确定 {{n}}|{{n}} ที่ไม่รู้
It is behind something in this picture.|En esta imagen está detrás de algo.|En aquesta imatge és darrere d’alguna cosa.|Sur cette image, il est derrière quelque chose.|In diesem Bild liegt es hinter etwas.|In questa immagine è dietro a qualcosa.|Nesta imagem está atrás de algo.|この画像では何かの後ろにあります。|在这张图中它被挡住了。|ในภาพนี้มันอยู่หลังบางอย่าง
The outlined ones are behind something.|Los de solo contorno están detrás de algo.|Els que només tenen contorn són darrere d’alguna cosa.|Ceux en contour sont derrière quelque chose.|Die nur umrandeten liegen hinter etwas.|Quelli solo contornati sono dietro a qualcosa.|Os que só têm contorno estão atrás de algo.|輪郭だけの番号は何かの後ろにあります。|仅有轮廓的编号被其他构件挡住了。|หมายเลขที่มีแต่ขอบอยู่หลังบางอย่าง
No place in the picture|Sin sitio en la imagen|Sense lloc a la imatge|Sans place sur l’image|Kein Platz im Bild|Senza posto nell’immagine|Sem lugar na imagem|画像の中に場所がありません|图中没有位置|ไม่มีตำแหน่งในภาพ
The picture could not say where they are.|La imagen no ha podido decir dónde están.|La imatge no ha pogut dir on són.|L’image n’a pas pu dire où ils sont.|Das Bild konnte nicht zeigen, wo sie sind.|L’immagine non ha potuto dire dove sono.|A imagem não conseguiu dizer onde estão.|画像から場所を特定できませんでした。|无法从图中确定它们的位置。|ภาพบอกไม่ได้ว่าอยู่ตรงไหน
See all {{n}}|Ver las {{n}}|Veure les {{n}}|Voir les {{n}}|Alle {{n}} ansehen|Vedi tutte le {{n}}|Ver as {{n}}|{{n}} 件すべてを見る|查看全部 {{n}} 项|ดูทั้งหมด {{n}}
Only what is new|Solo lo nuevo|Només el que és nou|Uniquement les nouveautés|Nur das Neue|Solo il nuovo|Só o que é novo|新規のみ|仅新增|เฉพาะที่ใหม่
Only what moved or changed|Solo lo movido o cambiado|Només el que s’ha mogut o canviat|Uniquement ce qui a bougé ou changé|Nur Verschobenes oder Geändertes|Solo ciò che è stato spostato o cambiato|Só o que mudou de lugar ou de forma|移動・変更のみ|仅移动或更改|เฉพาะที่ย้ายหรือเปลี่ยน
Only what is gone|Solo lo quitado|Només el que s’ha tret|Uniquement ce qui a été supprimé|Nur Entferntes|Solo ciò che è stato tolto|Só o que foi retirado|削除のみ|仅移除|เฉพาะที่เอาออก
Maps and drawings|Mapas y dibujos|Mapes i dibuixos|Cartes et dessins|Karten und Zeichnungen|Mappe e disegni|Mapas e desenhos|地図と図面|地图和图纸|แผนที่และแบบ
See every change|Ver todos los cambios|Veure tots els canvis|Voir tous les changements|Alle Änderungen ansehen|Vedi tutti i cambiamenti|Ver todas as alterações|すべての変更を見る|查看全部更改|ดูการเปลี่ยนแปลงทั้งหมด
{{part}}: fewer problems than in {{v}}|{{part}}: menos problemas que en {{v}}|{{part}}: menys problemes que a {{v}}|{{part}} : moins de problèmes qu’en {{v}}|{{part}}: weniger Probleme als in {{v}}|{{part}}: meno problemi che in {{v}}|{{part}}: menos problemas do que em {{v}}|{{part}}：{{v}} より問題が減りました|{{part}}：问题比 {{v}} 少|{{part}}: ปัญหาน้อยกว่าใน {{v}}
{{part}}: more problems than in {{v}}|{{part}}: más problemas que en {{v}}|{{part}}: més problemes que a {{v}}|{{part}} : plus de problèmes qu’en {{v}}|{{part}}: mehr Probleme als in {{v}}|{{part}}: più problemi che in {{v}}|{{part}}: mais problemas do que em {{v}}|{{part}}：{{v}} より問題が増えました|{{part}}：问题比 {{v}} 多|{{part}}: ปัญหามากกว่าใน {{v}}
{{part}}: as many problems as in {{v}}|{{part}}: los mismos problemas que en {{v}}|{{part}}: els mateixos problemes que a {{v}}|{{part}} : autant de problèmes qu’en {{v}}|{{part}}: so viele Probleme wie in {{v}}|{{part}}: tanti problemi quanti in {{v}}|{{part}}: tantos problemas como em {{v}}|{{part}}：問題の数は {{v}} と同じです|{{part}}：问题数量与 {{v}} 相同|{{part}}: ปัญหาเท่ากับใน {{v}}
not known|no se sabe|no se sap|inconnu|nicht bekannt|non si sa|não se sabe|不明|未知|ไม่ทราบ
All the problems that it has now, new and old|Todos los problemas que tiene ahora, nuevos y de antes|Tots els problemes que té ara, nous i d’abans|Tous les problèmes qu’elle a maintenant, nouveaux et anciens|Alle Probleme, die sie jetzt hat, neue und alte|Tutti i problemi che ha ora, nuovi e di prima|Todos os problemas que tem agora, novos e antigos|いまある問題のすべて（新規と以前から）|现在的全部问题，包括新的和原有的|ปัญหาทั้งหมดที่มีตอนนี้ ทั้งใหม่และเดิม
What is for each day: {{name}}|Lo que hay para cada día: {{name}}|El que hi ha per a cada dia: {{name}}|Ce qu’il y a pour chaque jour : {{name}}|Was für jeden Tag ansteht: {{name}}|Cosa c’è per ogni giorno: {{name}}|O que há para cada dia: {{name}}|各日の予定：{{name}}|每天要做的事：{{name}}|งานของแต่ละวัน: {{name}}
{{n}} thing/{{n}} things|{{n}} cosa/{{n}} cosas|{{n}} cosa/{{n}} coses|{{n}} chose/{{n}} choses|{{n}} Aufgabe/{{n}} Aufgaben|{{n}} cosa/{{n}} cose|{{n}} coisa/{{n}} coisas|{{n}} 件|{{n}} 项|{{n}} รายการ
Waiting since {{date}}|Espera desde el {{date}}|Espera des del {{date}}|En attente depuis le {{date}}|Wartet seit {{date}}|In attesa dal {{date}}|À espera desde {{date}}|{{date}} から待っています|自 {{date}} 起等待|รอตั้งแต่ {{date}}
With nothing pending|Sin nada pendiente|Sense res pendent|Rien en attente|Nichts offen|Senza nulla in sospeso|Sem nada pendente|保留なし|没有待办|ไม่มีอะไรค้าง
What is inside|Lo que hay dentro|El que hi ha a dins|Ce qu’il y a dedans|Was darin ist|Cosa c’è dentro|O que está dentro|中にあるもの|里面有什么|สิ่งที่อยู่ข้างใน
{{n}} open/{{n}} open|{{n}} abierta/{{n}} abiertas|{{n}} oberta/{{n}} obertes|{{n}} ouvert/{{n}} ouverts|{{n}} offen/{{n}} offen|{{n}} aperto/{{n}} aperti|{{n}} aberto/{{n}} abertos|未解決 {{n}}|{{n}} 个未解决|เปิดอยู่ {{n}}
{{n}} photo/{{n}} photos|{{n}} foto/{{n}} fotos|{{n}} foto/{{n}} fotos|{{n}} photo/{{n}} photos|{{n}} Foto/{{n}} Fotos|{{n}} foto/{{n}} foto|{{n}} foto/{{n}} fotos|写真 {{n}} 枚|{{n}} 张照片|{{n}} รูป
{{n}} document/{{n}} documents|{{n}} documento/{{n}} documentos|{{n}} document/{{n}} documents|{{n}} document/{{n}} documents|{{n}} Dokument/{{n}} Dokumente|{{n}} documento/{{n}} documenti|{{n}} documento/{{n}} documentos|書類 {{n}} 件|{{n}} 份文件|{{n}} เอกสาร
From {{a}} to {{b}}|Del {{a}} al {{b}}|Del {{a}} al {{b}}|Du {{a}} au {{b}}|Vom {{a}} bis {{b}}|Dal {{a}} al {{b}}|De {{a}} a {{b}}|{{a}} ～ {{b}}|{{a}} 至 {{b}}|{{a}} ถึง {{b}}
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))
export function seenT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2)), said = own(lang, text, (i >= 0 && DICT[text]?.[i]) || text)
  return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said
}
export interface Seen { lang: string; t: (text: string, vars?: Record<string, unknown>) => string; /** One or several: `many(t('{{n}} open/{{n}} open'), 3)`. */ many: (said: string, n: number) => string }
export function useSeen(): Seen { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useMemo(() => ({ lang, t: (text, vars) => seenT(lang, text, vars), many: (said, n) => manyOf(said, n, lang) }), [lang]) }
