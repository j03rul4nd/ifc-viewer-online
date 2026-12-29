// ─── Words of the map of the photos ──────────────────────────────────────────
// As ../strings: the key is the English text; each row lists es, ca, fr, de, it,
// pt, ja, zh, th. What is not here is asked there.

import { own } from '../../../../../lib/workspace/theirs/words'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS } from '../../projects/strings'
import { many as manyOf } from '../../round/strings'
import { siteT } from '../strings'

const SHEET = `
Photos on the map|Fotos en el mapa|Fotos al mapa|Photos sur la carte|Fotos auf der Karte|Foto sulla mappa|Fotos no mapa|地図上の写真|地图上的照片|รูปถ่ายบนแผนที่
All the projects|Todos los proyectos|Tots els projectes|Tous les projets|Alle Projekte|Tutti i progetti|Todos os projetos|すべてのプロジェクト|所有项目|ทุกโครงการ
Map|Mapa|Mapa|Plan|Karte|Mappa|Mapa|地図|地图|แผนที่
Aerial photo|Foto aérea|Foto aèria|Photo aérienne|Luftbild|Foto aerea|Foto aérea|空中写真|航拍图|ภาพถ่ายทางอากาศ
What is under the photos|Qué hay debajo de las fotos|Què hi ha sota les fotos|Ce qu’il y a sous les photos|Was unter den Fotos liegt|Cosa c’è sotto le foto|O que há por baixo das fotos|写真の背景|照片下面显示什么|สิ่งที่อยู่ใต้รูปถ่าย
Zoom in|Acercar|Apropar|Zoom avant|Vergrößern|Ingrandisci|Aproximar|拡大|放大|ซูมเข้า
Zoom out|Alejar|Allunyar|Zoom arrière|Verkleinern|Riduci|Afastar|縮小|缩小|ซูมออก
See all of them|Verlas todas|Veure-les totes|Les voir toutes|Alle zeigen|Vederle tutte|Ver todas|すべて表示|查看全部|ดูทั้งหมด
{{photos}}, the newest of {{day}}|{{photos}}, la más nueva del {{day}}|{{photos}}, la més nova del {{day}}|{{photos}}, la plus récente du {{day}}|{{photos}}, das neueste vom {{day}}|{{photos}}, la più recente del {{day}}|{{photos}}, a mais recente de {{day}}|{{photos}}、最新は {{day}}|{{photos}}，最新的拍摄于 {{day}}|{{photos}} ล่าสุดเมื่อ {{day}}
Part them on the map|Separarlas en el mapa|Separar-les al mapa|Les séparer sur la carte|Auf der Karte auseinanderziehen|Separarle sulla mappa|Separá-las no mapa|地図上で分ける|在地图上分开|แยกบนแผนที่
All of them were taken in the same place.|Todas se hicieron en el mismo sitio.|Totes es van fer al mateix lloc.|Elles ont toutes été prises au même endroit.|Alle wurden an derselben Stelle aufgenommen.|Sono state scattate tutte nello stesso punto.|Foram todas tiradas no mesmo sítio.|すべて同じ場所で撮影されました。|它们都在同一地点拍摄。|ทั้งหมดถ่ายที่จุดเดียวกัน
Back to the photos|Volver a las fotos|Tornar a les fotos|Retour aux photos|Zurück zu den Fotos|Torna alle foto|Voltar às fotos|写真一覧に戻る|返回照片|กลับไปที่รูปถ่าย
Open the model of that day in 3D|Abrir en 3D el modelo de ese día|Obrir en 3D el model d’aquell dia|Ouvrir en 3D la maquette de ce jour-là|Das Modell dieses Tages in 3D öffnen|Apri in 3D il modello di quel giorno|Abrir em 3D o modelo desse dia|その日のモデルを 3D で開く|以 3D 打开当天的模型|เปิดโมเดลของวันนั้นแบบ 3D
Open the model of today in 3D|Abrir en 3D el modelo de hoy|Obrir en 3D el model d’avui|Ouvrir en 3D la maquette actuelle|Das heutige Modell in 3D öffnen|Apri in 3D il modello di oggi|Abrir em 3D o modelo de hoje|現在のモデルを 3D で開く|以 3D 打开当前模型|เปิดโมเดลปัจจุบันแบบ 3D
No version had come yet by that day|Ese día aún no había llegado ninguna versión|Aquell dia encara no havia arribat cap versió|Aucune version n’était encore arrivée ce jour-là|An diesem Tag war noch keine Version da|Quel giorno non era ancora arrivata nessuna versione|Nesse dia ainda não tinha chegado nenhuma versão|その日にはまだどの版も届いていませんでした|当天还没有任何版本|วันนั้นยังไม่มีเวอร์ชันใดเข้ามา
Versions of that day|Versiones de ese día|Versions d’aquell dia|Versions de ce jour-là|Versionen dieses Tages|Versioni di quel giorno|Versões desse dia|その日の版|当天的版本|เวอร์ชันของวันนั้น
Version it was linked to|Versión a la que se unió|Versió a la qual es va unir|Version à laquelle elle est liée|Verknüpfte Version|Versione a cui è collegata|Versão a que foi ligada|関連付けられた版|关联的版本|เวอร์ชันที่เชื่อมไว้
{{n}} photo does not say where it was taken/{{n}} photos do not say where they were taken|{{n}} foto no dice dónde se hizo/{{n}} fotos no dicen dónde se hicieron|{{n}} foto no diu on es va fer/{{n}} fotos no diuen on es van fer|{{n}} photo ne dit pas où elle a été prise/{{n}} photos ne disent pas où elles ont été prises|{{n}} Foto sagt nicht, wo es entstand/{{n}} Fotos sagen nicht, wo sie entstanden|{{n}} foto non dice dove è stata scattata/{{n}} foto non dicono dove sono state scattate|{{n}} foto não diz onde foi tirada/{{n}} fotos não dizem onde foram tiradas|{{n}} 枚は撮影場所の記録がありません|{{n}} 张照片没有拍摄地点|{{n}} รูปไม่ได้บอกว่าถ่ายที่ไหน
Put on the plan|Poner en el plano|Posar al plànol|Placer sur le plan|Auf den Plan setzen|Mettere sulla pianta|Colocar na planta|図面に配置する|放到平面图上|วางลงบนแบบแปลน
No photo here says where it was taken|Ninguna foto dice aquí dónde se hizo|Cap foto no diu aquí on es va fer|Aucune photo ici ne dit où elle a été prise|Kein Foto hier sagt, wo es entstand|Qui nessuna foto dice dove è stata scattata|Nenhuma foto aqui diz onde foi tirada|撮影場所のわかる写真がまだありません|这里没有照片记录拍摄地点|ยังไม่มีรูปที่บอกว่าถ่ายที่ไหน
Photos taken with a phone usually keep their place. Add some to a project and they appear here.|Las fotos hechas con el móvil suelen guardar su sitio. Añade algunas a un proyecto y aparecerán aquí.|Les fotos fetes amb el mòbil solen desar el seu lloc. Afegeix-ne algunes a un projecte i apareixeran aquí.|Les photos prises au téléphone gardent en général leur lieu. Ajoutez-en à un projet et elles apparaîtront ici.|Handyfotos speichern meist ihren Ort. Fügen Sie einem Projekt welche hinzu, dann erscheinen sie hier.|Le foto fatte con il telefono di solito conservano il luogo. Aggiungine alcune a un progetto e appariranno qui.|As fotos tiradas com o telemóvel costumam guardar o local. Adicione algumas a um projeto e aparecem aqui.|スマートフォンの写真には通常、撮影場所が記録されています。プロジェクトに追加するとここに表示されます。|手机拍摄的照片通常会保存地点。把照片添加到项目后就会显示在这里。|รูปจากโทรศัพท์มักเก็บตำแหน่งไว้ เพิ่มรูปลงในโครงการแล้วจะปรากฏที่นี่
Draw the streets under your photos?|¿Dibujar las calles debajo de tus fotos?|Dibuixar els carrers sota les teves fotos?|Dessiner les rues sous vos photos ?|Straßen unter Ihren Fotos zeichnen?|Disegnare le strade sotto le tue foto?|Desenhar as ruas por baixo das suas fotos?|写真の下に道路を表示しますか?|要在照片下面绘制街道吗？|วาดถนนไว้ใต้รูปของคุณไหม
Whoever gives the map sees which area you look at. Your photos do not leave this browser.|Quien da el mapa ve qué zona miras. Tus fotos no salen de este navegador.|Qui dona el mapa veu quina zona mires. Les teves fotos no surten d’aquest navegador.|Le fournisseur de la carte voit la zone que vous regardez. Vos photos ne quittent pas ce navigateur.|Der Kartenanbieter sieht, welches Gebiet Sie ansehen. Ihre Fotos verlassen diesen Browser nicht.|Chi fornisce la mappa vede quale zona guardi. Le tue foto non escono da questo browser.|Quem fornece o mapa vê que zona está a ver. As suas fotos não saem deste navegador.|地図の提供元には表示中の地域がわかります。写真がこのブラウザーの外に出ることはありません。|地图提供方会知道你在看哪个区域。你的照片不会离开此浏览器。|ผู้ให้บริการแผนที่จะเห็นว่าคุณดูพื้นที่ใด รูปของคุณไม่ออกจากเบราว์เซอร์นี้
To the north|Al norte|Al nord|Vers le nord|Nach Norden|Verso nord|Para norte|北|北方|ทิศเหนือ
To the north-east|Al noreste|Al nord-est|Vers le nord-est|Nach Nordosten|Verso nord-est|Para nordeste|北東|东北方|ทิศตะวันออกเฉียงเหนือ
To the east|Al este|A l’est|Vers l’est|Nach Osten|Verso est|Para este|東|东方|ทิศตะวันออก
To the south-east|Al sureste|Al sud-est|Vers le sud-est|Nach Südosten|Verso sud-est|Para sudeste|南東|东南方|ทิศตะวันออกเฉียงใต้
To the south|Al sur|Al sud|Vers le sud|Nach Süden|Verso sud|Para sul|南|南方|ทิศใต้
To the south-west|Al suroeste|Al sud-oest|Vers le sud-ouest|Nach Südwesten|Verso sud-ovest|Para sudoeste|南西|西南方|ทิศตะวันตกเฉียงใต้
To the west|Al oeste|A l’oest|Vers l’ouest|Nach Westen|Verso ovest|Para oeste|西|西方|ทิศตะวันตก
To the north-west|Al noroeste|Al nord-oest|Vers le nord-ouest|Nach Nordwesten|Verso nord-ovest|Para noroeste|北西|西北方|ทิศตะวันตกเฉียงเหนือ
Looking north|Miraba al norte|Mirava al nord|Vers le nord|Blick nach Norden|Verso nord|Virada a norte|北向き|朝北|หันไปทางเหนือ
Looking north-east|Miraba al noreste|Mirava al nord-est|Vers le nord-est|Blick nach Nordosten|Verso nord-est|Virada a nordeste|北東向き|朝东北|หันไปทางตะวันออกเฉียงเหนือ
Looking east|Miraba al este|Mirava a l’est|Vers l’est|Blick nach Osten|Verso est|Virada a este|東向き|朝东|หันไปทางตะวันออก
Looking south-east|Miraba al sureste|Mirava al sud-est|Vers le sud-est|Blick nach Südosten|Verso sud-est|Virada a sudeste|南東向き|朝东南|หันไปทางตะวันออกเฉียงใต้
Looking south|Miraba al sur|Mirava al sud|Vers le sud|Blick nach Süden|Verso sud|Virada a sul|南向き|朝南|หันไปทางใต้
Looking south-west|Miraba al suroeste|Mirava al sud-oest|Vers le sud-ouest|Blick nach Südwesten|Verso sud-ovest|Virada a sudoeste|南西向き|朝西南|หันไปทางตะวันตกเฉียงใต้
Looking west|Miraba al oeste|Mirava a l’oest|Vers l’ouest|Blick nach Westen|Verso ovest|Virada a oeste|西向き|朝西|หันไปทางตะวันตก
Looking north-west|Miraba al noroeste|Mirava al nord-oest|Vers le nord-ouest|Blick nach Nordwesten|Verso nord-ovest|Virada a noroeste|北西向き|朝西北|หันไปทางตะวันตกเฉียงเหนือ
Not now|Ahora no|Ara no|Pas maintenant|Jetzt nicht|Non ora|Agora não|今はしない|暂不|ไม่ใช่ตอนนี้
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }))

export function mapT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const row = DICT[text]
  if (!row) return siteT(lang, text, vars)
  const said = own(lang, text, row[(LANGS as readonly string[]).indexOf(lang.slice(0, 2))] || text)
  return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said
}
export function useMapWords(): { t: (text: string, vars?: Record<string, unknown>) => string; many: (text: string, n: number, vars?: Record<string, unknown>) => string } {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en'
  return { t: useCallback((text, vars) => mapT(lang, text, vars), [lang]), many: useCallback((text, n, vars) => manyOf(mapT(lang, text), n, lang, vars), [lang]) }
}
