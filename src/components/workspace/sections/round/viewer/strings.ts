// ─── Words of the before / after viewer ──────────────────────────────────────
// The key is the English text; each row lists es, ca, fr, de, it, pt, ja, zh, th
// (as projects/strings.ts). viewer.test.ts checks every row.

import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS, type Jt } from '../../projects/strings'

const SHEET = `
Version shown|Versión que se ve|Versió que es veu|Version affichée|Angezeigte Version|Versione mostrata|Versão mostrada|表示中の版|显示的版本|เวอร์ชันที่แสดง
Before|Antes|Abans|Avant|Vorher|Prima|Antes|変更前|之前|ก่อน
After|Después|Després|Après|Nachher|Dopo|Depois|変更後|之后|หลัง
Opening {{name}}…|Abriendo {{name}}…|Obrint {{name}}…|Ouverture de {{name}}…|{{name}} wird geöffnet…|Apertura di {{name}}…|Abrindo {{name}}…|{{name}} を開いています…|正在打开 {{name}}…|กำลังเปิด {{name}}…
{{name}} could not be opened.|No se ha podido abrir {{name}}.|No s’ha pogut obrir {{name}}.|Impossible d’ouvrir {{name}}.|{{name}} konnte nicht geöffnet werden.|Impossibile aprire {{name}}.|Não foi possível abrir {{name}}.|{{name}} を開けませんでした。|无法打开 {{name}}。|เปิด {{name}} ไม่ได้
The file of this version is not on this device.|El archivo de esta versión no está en este dispositivo.|El fitxer d’aquesta versió no és en aquest dispositiu.|Le fichier de cette version n’est pas sur cet appareil.|Die Datei dieser Version ist nicht auf diesem Gerät.|Il file di questa versione non è su questo dispositivo.|O arquivo desta versão não está neste dispositivo.|この版のファイルはこの端末にありません。|此版本的文件不在本设备上。|ไฟล์ของเวอร์ชันนี้ไม่อยู่ในอุปกรณ์นี้
This element is not in this version.|Este elemento no está en esta versión.|Aquest element no és en aquesta versió.|Cet élément n’est pas dans cette version.|Dieses Element ist in dieser Version nicht enthalten.|Questo elemento non è in questa versione.|Este elemento não está nesta versão.|この要素はこの版にはありません。|此版本中没有该构件。|เวอร์ชันนี้ไม่มีองค์ประกอบนี้
None of these elements is in this version.|Ninguno de estos elementos está en esta versión.|Cap d’aquests elements és en aquesta versió.|Aucun de ces éléments n’est dans cette version.|Keines dieser Elemente ist in dieser Version enthalten.|Nessuno di questi elementi è in questa versione.|Nenhum destes elementos está nesta versão.|これらの要素はどれもこの版にはありません。|此版本中没有这些构件。|เวอร์ชันนี้ไม่มีองค์ประกอบเหล่านี้เลย
Elements found in this version: {{found}} of {{of}}|Elementos encontrados en esta versión: {{found}} de {{of}}|Elements trobats en aquesta versió: {{found}} de {{of}}|Éléments trouvés dans cette version : {{found}} sur {{of}}|In dieser Version gefundene Elemente: {{found}} von {{of}}|Elementi trovati in questa versione: {{found}} di {{of}}|Elementos encontrados nesta versão: {{found}} de {{of}}|この版で見つかった要素：{{found}} / {{of}}|在此版本中找到的构件：{{found}} / {{of}}|องค์ประกอบที่พบในเวอร์ชันนี้: {{found}} จาก {{of}}
It is in this version, but it has no 3D shape to show.|Está en esta versión, pero no tiene forma 3D que enseñar.|És en aquesta versió, però no té forma 3D per mostrar.|Présent dans cette version, mais sans forme 3D à afficher.|In dieser Version enthalten, aber ohne darstellbare 3D-Form.|È in questa versione, ma non ha una forma 3D da mostrare.|Está nesta versão, mas não tem forma 3D para mostrar.|この版にありますが、表示できる 3D 形状がありません。|在此版本中，但没有可显示的三维形状。|มีในเวอร์ชันนี้ แต่ไม่มีรูปทรง 3 มิติให้แสดง
Looking for the element…|Buscando el elemento…|Cercant l’element…|Recherche de l’élément…|Element wird gesucht…|Ricerca dell’elemento…|Procurando o elemento…|要素を探しています…|正在查找构件…|กำลังค้นหาองค์ประกอบ…
The clash|El choque|El xoc|Le conflit|Die Kollision|L’interferenza|O conflito|干渉|碰撞|การชน
Not found in its model: {{name}}|No está en su modelo: {{name}}|No és al seu model: {{name}}|Introuvable dans sa maquette : {{name}}|Nicht in seinem Modell gefunden: {{name}}|Non trovato nel suo modello: {{name}}|Não está no seu modelo: {{name}}|モデル内に見つかりません：{{name}}|在其模型中未找到：{{name}}|ไม่พบในโมเดล: {{name}}
The file of {{name}} is not on this device.|El archivo de {{name}} no está en este dispositivo.|El fitxer de {{name}} no és en aquest dispositiu.|Le fichier de {{name}} n’est pas sur cet appareil.|Die Datei von {{name}} ist nicht auf diesem Gerät.|Il file di {{name}} non è su questo dispositivo.|O arquivo de {{name}} não está neste dispositivo.|{{name}} のファイルはこの端末にありません。|{{name}} 的文件不在本设备上。|ไฟล์ของ {{name}} ไม่อยู่ในอุปกรณ์นี้
The 3D draws {{name}} out of its place, so this clash cannot be shown. It was measured with the coordinates of the file.|El 3D dibuja {{name}} fuera de su sitio y no puede enseñar este choque. Se ha medido con las coordenadas del archivo.|El 3D dibuixa {{name}} fora de lloc i no pot mostrar aquest xoc. S’ha mesurat amb les coordenades del fitxer.|La 3D dessine {{name}} hors de sa place et ne peut pas montrer ce conflit. Il a été mesuré avec les coordonnées du fichier.|Die 3D-Ansicht zeichnet {{name}} an falscher Stelle und kann diese Kollision nicht zeigen. Gemessen wurde mit den Koordinaten der Datei.|Il 3D disegna {{name}} fuori posto e non può mostrare questa interferenza. È stata misurata con le coordinate del file.|O 3D desenha {{name}} fora do lugar e não pode mostrar este conflito. Ele foi medido com as coordenadas do arquivo.|3D では {{name}} がずれて描かれるため、この干渉を表示できません。計測にはファイルの座標を使っています。|三维视图把 {{name}} 画在了错误的位置，无法显示这处碰撞。测量使用的是文件自身的坐标。|3 มิติวาด {{name}} ผิดตำแหน่ง จึงแสดงการชนนี้ไม่ได้ การวัดใช้พิกัดจากไฟล์
Taking the pictures…|Haciendo las fotos…|Fent les fotos…|Création des images…|Bilder werden erstellt…|Creazione delle immagini…|Criando as imagens…|画像を作成しています…|正在生成图片…|กำลังสร้างภาพ…
`

export const DICT: Record<string, string[]> = Object.fromEntries(
  SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }),
)

export function viewerT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2)), said = (i >= 0 && DICT[text]?.[i]) || text
  return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said
}

/** `const v = useV()` follows the app language; the key is the English text. */
export function useV(): Jt {
  const { i18n } = useTranslation()
  const lang = i18n?.language || 'en'
  return useCallback((text, vars) => viewerT(lang, text, vars), [lang])
}
