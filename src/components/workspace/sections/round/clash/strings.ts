// ─── Words of the clashes screen ─────────────────────────────────────────────
// As ../strings.ts: the key is the English text; es, ca, fr, de, it, pt, ja, zh,
// th. "one/several" in a cell: see `form` there. clash.test.tsx checks every row
// and that every text asked for is here. What each cause says is ../viewer/clash-strings.

import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGS, type Jt } from '../../projects/strings'

const SHEET = `
{{a}} with {{list}}|{{a}} con {{list}}|{{a}} amb {{list}}|{{a}} avec {{list}}|{{a}} mit {{list}}|{{a}} con {{list}}|{{a}} com {{list}}|{{a}}と{{list}}|{{a}}与{{list}}|{{a}} กับ {{list}}
Look for clashes|Buscar choques|Buscar xocs|Chercher les conflits|Kollisionen suchen|Cerca interferenze|Procurar conflitos|干渉を調べる|查找碰撞|ค้นหาการชน
Look again|Buscar otra vez|Tornar a buscar|Chercher à nouveau|Erneut suchen|Cerca di nuovo|Procurar de novo|もう一度調べる|重新查找|ค้นหาอีกครั้ง
Look for duplicates|Buscar duplicados|Buscar duplicats|Chercher les doublons|Duplikate suchen|Cerca duplicati|Procurar duplicados|重複を調べる|查找重复|ค้นหารายการซ้ำ
This project only has {{a}}|Este proyecto solo tiene {{a}}|Aquest projecte només té {{a}}|Ce projet ne contient que {{a}}|Dieses Projekt enthält nur {{a}}|Questo progetto ha solo {{a}}|Este projeto só tem {{a}}|このプロジェクトには{{a}}しかありません|此项目只有{{a}}|โครงการนี้มีเพียง {{a}}
Drop the model of another discipline here to see where they clash.|Suelta aquí el modelo de otra disciplina para ver dónde chocan.|Deixa anar aquí el model d’una altra disciplina per veure on xoquen.|Déposez ici la maquette d’une autre discipline pour voir où elles entrent en conflit.|Legen Sie hier das Modell einer anderen Disziplin ab, um zu sehen, wo sie kollidieren.|Rilascia qui il modello di un’altra disciplina per vedere dove interferiscono.|Solte aqui o modelo de outra disciplina para ver onde há conflito.|別の専門分野のモデルをここにドロップすると、干渉する場所がわかります。|把另一专业的模型拖到这里，查看它们在哪里碰撞。|วางโมเดลของสาขาอื่นที่นี่เพื่อดูว่าชนกันตรงไหน
Waiting for the other work to finish|Esperando a que acabe lo anterior|Esperant que acabi l’anterior|En attente de la fin de l’opération en cours|Wartet auf den laufenden Vorgang|In attesa che finisca l’operazione in corso|Aguardando o fim da tarefa anterior|前の処理が終わるのを待っています|正在等待前一项完成|กำลังรอให้งานก่อนหน้าเสร็จ
Reading {{name}}|Leyendo {{name}}|Llegint {{name}}|Lecture de {{name}}|{{name}} wird gelesen|Lettura di {{name}}|Lendo {{name}}|{{name}} を読み込み中|正在读取 {{name}}|กำลังอ่าน {{name}}
Crossing the models|Cruzando los modelos|Creuant els models|Croisement des maquettes|Modelle werden gegeneinander geprüft|Confronto dei modelli|Cruzando os modelos|モデルを照合中|正在比对模型|กำลังเทียบโมเดล
Grouping the clashes|Agrupando los choques|Agrupant els xocs|Regroupement des conflits|Kollisionen werden gruppiert|Raggruppamento delle interferenze|Agrupando os conflitos|干渉をまとめています|正在归类碰撞|กำลังจัดกลุ่มการชน
The clashes could not be looked for|No se han podido buscar los choques|No s’han pogut buscar els xocs|La recherche de conflits n’a pas abouti|Die Kollisionen konnten nicht gesucht werden|Non è stato possibile cercare le interferenze|Não foi possível procurar os conflitos|干渉を調べられませんでした|无法查找碰撞|ค้นหาการชนไม่สำเร็จ
Close other tabs and try again.|Cierra otras pestañas y prueba otra vez.|Tanca altres pestanyes i torna-ho a provar.|Fermez d’autres onglets et réessayez.|Schließen Sie andere Tabs und versuchen Sie es erneut.|Chiudi altre schede e riprova.|Feche outras abas e tente de novo.|ほかのタブを閉じて、もう一度試してください。|请关闭其他标签页后重试。|ปิดแท็บอื่นแล้วลองอีกครั้ง
{{n}} clash/{{n}} clashes|{{n}} choque/{{n}} choques|{{n}} xoc/{{n}} xocs|{{n}} conflit/{{n}} conflits|{{n}} Kollision/{{n}} Kollisionen|{{n}} interferenza/{{n}} interferenze|{{n}} conflito/{{n}} conflitos|干渉 {{n}} 件|{{n}} 处碰撞|การชน {{n}} จุด
{{n}} decision/{{n}} decisions|{{n}} decisión/{{n}} decisiones|{{n}} decisió/{{n}} decisions|{{n}} décision/{{n}} décisions|{{n}} Entscheidung/{{n}} Entscheidungen|{{n}} decisione/{{n}} decisioni|{{n}} decisão/{{n}} decisões|判断 {{n}} 件|{{n}} 个决定|ต้องตัดสินใจ {{n}} เรื่อง
No clashes found|No se han encontrado choques|No s’han trobat xocs|Aucun conflit trouvé|Keine Kollisionen gefunden|Nessuna interferenza trovata|Nenhum conflito encontrado|干渉は見つかりませんでした|未发现碰撞|ไม่พบการชน
No duplicates found|No se han encontrado duplicados|No s’han trobat duplicats|Aucun doublon trouvé|Keine Duplikate gefunden|Nessun duplicato trovato|Nenhum duplicado encontrado|重複は見つかりませんでした|未发现重复|ไม่พบรายการซ้ำ
Nothing could be measured|No se ha podido medir nada|No s’ha pogut mesurar res|Rien n’a pu être mesuré|Es konnte nichts gemessen werden|Non è stato possibile misurare nulla|Não foi possível medir nada|計測できませんでした|无法进行测量|วัดไม่ได้เลย
The models are not in the same place|Los modelos no están en el mismo sitio|Els models no són al mateix lloc|Les maquettes ne sont pas au même endroit|Die Modelle liegen nicht am selben Ort|I modelli non sono nello stesso posto|Os modelos não estão no mesmo lugar|モデルの位置が合っていません|这些模型不在同一位置|โมเดลไม่ได้อยู่ในตำแหน่งเดียวกัน
{{list}} do not meet anywhere. That there are no clashes between them says nothing.|{{list}} no coinciden en ningún punto. Que no haya choques entre ellos no dice nada.|{{list}} no coincideixen enlloc. Que no hi hagi xocs entre ells no vol dir res.|{{list}} ne se rencontrent nulle part. L’absence de conflit entre elles ne prouve rien.|{{list}} treffen nirgends aufeinander. Dass es zwischen ihnen keine Kollisionen gibt, sagt nichts aus.|{{list}} non si incontrano in nessun punto. L’assenza di interferenze tra loro non dice nulla.|{{list}} não se encontram em ponto nenhum. Não haver conflitos entre eles não diz nada.|{{list}}は、どこでも重なっていません。干渉がないことは何の証明にもなりません。|{{list}}在空间上没有任何重合。它们之间没有碰撞并不说明问题。|{{list}} ไม่ได้อยู่ร่วมกันที่จุดใดเลย การที่ไม่พบการชนจึงไม่ได้บอกอะไร
Not everything was measured|No se ha medido todo|No s’ha mesurat tot|Tout n’a pas été mesuré|Es wurde nicht alles gemessen|Non è stato misurato tutto|Nem tudo foi medido|計測できていないものがあります|并非全部都已测量|ยังวัดไม่ครบ
The file of {{name}} is not in this browser.|El archivo de {{name}} no está en este navegador.|El fitxer de {{name}} no és en aquest navegador.|Le fichier {{name}} n’est pas dans ce navigateur.|Die Datei von {{name}} ist nicht in diesem Browser.|Il file di {{name}} non è in questo browser.|O arquivo de {{name}} não está neste navegador.|{{name}} のファイルはこのブラウザーにありません。|{{name}} 的文件不在此浏览器中。|ไฟล์ของ {{name}} ไม่อยู่ในเบราว์เซอร์นี้
{{name}} is too big for this computer.|{{name}} es demasiado grande para este ordenador.|{{name}} és massa gran per a aquest ordinador.|{{name}} est trop volumineux pour cet ordinateur.|{{name}} ist zu groß für diesen Computer.|{{name}} è troppo grande per questo computer.|{{name}} é grande demais para este computador.|{{name}} はこのコンピューターには大きすぎます。|{{name}} 对这台电脑来说太大了。|{{name}} ใหญ่เกินไปสำหรับคอมพิวเตอร์เครื่องนี้
{{name}} could not be read.|{{name}} no se ha podido leer.|{{name}} no s’ha pogut llegir.|{{name}} n’a pas pu être lu.|{{name}} konnte nicht gelesen werden.|{{name}} non si è potuto leggere.|Não foi possível ler {{name}}.|{{name}} を読み込めませんでした。|无法读取 {{name}}。|อ่าน {{name}} ไม่ได้
Without a shape, not measured: {{n}}|Sin forma, no se han medido: {{n}}|Sense forma, no s’han mesurat: {{n}}|Sans géométrie, non mesurés : {{n}}|Ohne Geometrie, nicht gemessen: {{n}}|Senza forma, non misurati: {{n}}|Sem forma, não medidos: {{n}}|形状がなく計測していない要素：{{n}}|没有几何形状、未测量：{{n}}|ไม่มีรูปทรง จึงไม่ได้วัด: {{n}}
{{n}} normal crossing was left out/{{n}} normal crossings were left out|Se ha dejado fuera {{n}} cruce normal/Se han dejado fuera {{n}} cruces normales|S’ha deixat fora {{n}} encreuament normal/S’han deixat fora {{n}} encreuaments normals|{{n}} croisement normal écarté/{{n}} croisements normaux écartés|{{n}} normale Überschneidung wurde weggelassen/{{n}} normale Überschneidungen wurden weggelassen|È stato escluso {{n}} incrocio normale/Sono stati esclusi {{n}} incroci normali|Foi deixado de fora {{n}} cruzamento normal/Foram deixados de fora {{n}} cruzamentos normais|問題のない交差 {{n}} 件を除外しました|已排除 {{n}} 处正常相交|ตัดการตัดกันตามปกติออก {{n}} จุด
The same element drawn in two models: {{n}}|El mismo elemento dibujado en dos modelos: {{n}}|El mateix element dibuixat en dos models: {{n}}|Le même élément dessiné dans deux maquettes : {{n}}|Dasselbe Bauteil in zwei Modellen gezeichnet: {{n}}|Lo stesso elemento disegnato in due modelli: {{n}}|O mesmo elemento desenhado em dois modelos: {{n}}|2 つのモデルに描かれた同じ要素：{{n}}|同一构件画在两个模型中：{{n}}|องค์ประกอบเดียวกันที่วาดในสองโมเดล: {{n}}
A finish on what it covers: {{n}}|Un acabado sobre lo que cubre: {{n}}|Un acabat sobre el que cobreix: {{n}}|Un revêtement sur ce qu’il recouvre : {{n}}|Eine Bekleidung auf ihrem Untergrund: {{n}}|Un rivestimento su ciò che copre: {{n}}|Um revestimento sobre o que ele cobre: {{n}}|仕上げとその下地：{{n}}|饰面与其覆盖的构件：{{n}}|วัสดุปิดผิวกับสิ่งที่ปิดทับ: {{n}}
Something mounted in a wall, slab or beam: {{n}}|Algo montado en un muro, un forjado o una viga: {{n}}|Una peça muntada en un mur, un forjat o una biga: {{n}}|Un équipement monté dans un mur, une dalle ou une poutre : {{n}}|Etwas, das in Wand, Decke oder Träger eingebaut ist: {{n}}|Qualcosa montato in un muro, un solaio o una trave: {{n}}|Algo montado em uma parede, laje ou viga: {{n}}|壁・スラブ・梁に取り付けたもの：{{n}}|安装在墙、楼板或梁上的物件：{{n}}|สิ่งที่ติดตั้งในผนัง พื้น หรือคาน: {{n}}
Steel inside concrete: {{n}}|Acero dentro del hormigón: {{n}}|Acer dins del formigó: {{n}}|Acier dans le béton : {{n}}|Stahl im Beton: {{n}}|Acciaio dentro il calcestruzzo: {{n}}|Aço dentro do concreto: {{n}}|コンクリート内の鋼材：{{n}}|混凝土内的钢材：{{n}}|เหล็กในคอนกรีต: {{n}}
Less than {{d}} is not counted.|Menos de {{d}} no se cuenta.|Menys de {{d}} no es compta.|En dessous de {{d}}, rien n’est compté.|Weniger als {{d}} zählt nicht.|Meno di {{d}} non si conta.|Menos de {{d}} não conta.|{{d}} 未満は数えません。|小于 {{d}} 的不计入。|น้อยกว่า {{d}} ไม่นับ
There are too many to list them all: the first {{n}} are grouped.|Son demasiados para la lista: se han agrupado los primeros {{n}}.|Són massa per a la llista: s’han agrupat els primers {{n}}.|Il y en a trop pour la liste : les {{n}} premiers sont regroupés.|Zu viele für die Liste: Die ersten {{n}} sind gruppiert.|Sono troppe per l’elenco: sono raggruppate le prime {{n}}.|São demais para a lista: os primeiros {{n}} estão agrupados.|多すぎるため、最初の {{n}} 件だけをまとめています。|数量过多：仅归类前 {{n}} 处。|มีมากเกินไป จัดกลุ่มเฉพาะ {{n}} จุดแรก
Done with {{a}}; now there is {{b}}|Hecho con {{a}}; ahora hay {{b}}|Fet amb {{a}}; ara hi ha {{b}}|Fait avec {{a}} ; il y a maintenant {{b}}|Mit {{a}} geprüft; jetzt gibt es {{b}}|Fatto con {{a}}; ora c’è {{b}}|Feito com {{a}}; agora há {{b}}|{{a}} で調べた結果です。今は {{b}} があります|基于 {{a}}；现在已有 {{b}}|ทำกับ {{a}} ตอนนี้มี {{b}} แล้ว
Done before {{b}} arrived|Hecho antes de que llegara {{b}}|Fet abans que arribés {{b}}|Fait avant l’arrivée de {{b}}|Geprüft, bevor {{b}} dazukam|Fatto prima che arrivasse {{b}}|Feito antes da chegada de {{b}}|{{b}} が届く前の結果です|在 {{b}} 到来之前完成|ทำก่อนที่ {{b}} จะมาถึง
Done with {{a}}, which is no longer in the project|Hecho con {{a}}, que ya no está en el proyecto|Fet amb {{a}}, que ja no és al projecte|Fait avec {{a}}, qui n’est plus dans le projet|Mit {{a}} geprüft, das nicht mehr im Projekt ist|Fatto con {{a}}, che non è più nel progetto|Feito com {{a}}, que não está mais no projeto|{{a}} で調べた結果ですが、もうプロジェクトにありません|基于 {{a}}，但它已不在项目中|ทำกับ {{a}} ซึ่งไม่อยู่ในโครงการแล้ว
What to decide|Qué hay que decidir|Què cal decidir|Ce qu’il faut décider|Was zu entscheiden ist|Cosa decidere|O que decidir|判断すること|需要决定的事项|สิ่งที่ต้องตัดสินใจ
{{n}} crossing/{{n}} crossings|{{n}} cruce/{{n}} cruces|{{n}} encreuament/{{n}} encreuaments|{{n}} croisement/{{n}} croisements|{{n}} Überschneidung/{{n}} Überschneidungen|{{n}} incrocio/{{n}} incroci|{{n}} cruzamento/{{n}} cruzamentos|交差 {{n}} か所|{{n}} 处相交|ตัดกัน {{n}} จุด
{{n}} storeys|{{n}} plantas|{{n}} plantes|{{n}} niveaux|{{n}} Geschosse|{{n}} piani|{{n}} pavimentos|{{n}} 階分|{{n}} 层|{{n}} ชั้น
{{n}} of {{of}}|{{n}} de {{of}}|{{n}} de {{of}}|{{n}} sur {{of}}|{{n}} von {{of}}|{{n}} di {{of}}|{{n}} de {{of}}|{{n}} / {{of}}|{{n}} / {{of}}|{{n}} จาก {{of}}
Previous crossing|Cruce anterior|Encreuament anterior|Croisement précédent|Vorherige Überschneidung|Incrocio precedente|Cruzamento anterior|前の交差|上一处相交|จุดตัดก่อนหน้า
Next crossing|Cruce siguiente|Encreuament següent|Croisement suivant|Nächste Überschneidung|Incrocio successivo|Próximo cruzamento|次の交差|下一处相交|จุดตัดถัดไป
Create issue|Crear incidencia|Crear incidència|Créer un problème|Issue erstellen|Crea problema|Criar ocorrência|課題を作成|创建问题单|สร้างประเด็น
Create {{n}} issues|Crear {{n}} incidencias|Crear {{n}} incidències|Créer {{n}} problèmes|{{n}} Issues erstellen|Crea {{n}} problemi|Criar {{n}} ocorrências|課題を {{n}} 件作成|创建 {{n}} 个问题单|สร้าง {{n}} ประเด็น
Issue #{{n}}|Incidencia #{{n}}|Incidència #{{n}}|Problème #{{n}}|Issue #{{n}}|Problema #{{n}}|Ocorrência #{{n}}|課題 #{{n}}|问题单 #{{n}}|ประเด็น #{{n}}
Issue #{{n}} created.|Incidencia #{{n}} creada.|Incidència #{{n}} creada.|Problème #{{n}} créé.|Issue #{{n}} erstellt.|Problema #{{n}} creato.|Ocorrência #{{n}} criada.|課題 #{{n}} を作成しました。|已创建问题单 #{{n}}。|สร้างประเด็น #{{n}} แล้ว
{{n}} issues created.|{{n}} incidencias creadas.|{{n}} incidències creades.|{{n}} problèmes créés.|{{n}} Issues erstellt.|{{n}} problemi creati.|{{n}} ocorrências criadas.|課題を {{n}} 件作成しました。|已创建 {{n}} 个问题单。|สร้าง {{n}} ประเด็นแล้ว
Choose: {{title}}|Elegir: {{title}}|Triar: {{title}}|Choisir : {{title}}|Auswählen: {{title}}|Scegli: {{title}}|Escolher: {{title}}|選択：{{title}}|选择：{{title}}|เลือก: {{title}}
{{n}} chosen|{{n}} elegidas|{{n}} triades|{{n}} choisies|{{n}} ausgewählt|{{n}} scelte|{{n}} escolhidas|{{n}} 件を選択中|已选 {{n}} 项|เลือก {{n}} เรื่อง
Choose none|No elegir ninguna|No triar-ne cap|Ne rien choisir|Auswahl aufheben|Deseleziona tutto|Não escolher nenhuma|選択を解除|取消选择|ยกเลิกการเลือก
`

export const CLASH_TAB: Record<string, string[]> = Object.fromEntries(
  SHEET.trim().split('\n').map((line) => { const [en, ...rest] = line.split('|'); return [en, rest] }),
)
export function clashTabT(lang: string, text: string, vars?: Record<string, unknown>): string {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2)), said = (i >= 0 && CLASH_TAB[text]?.[i]) || text
  return vars ? said.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? '')) : said
}
/** `const c = useC()` follows the app language. */
export function useC(): Jt {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en'
  return useCallback((text, vars) => clashTabT(lang, text, vars), [lang])
}

/** "A, B y C", as each language writes it. The types of ES2020 do not have it yet; an old browser gets commas. */
export function listText(lang: string, items: readonly string[]): string {
  const LF = (Intl as unknown as { ListFormat?: new (l: string, o: object) => { format(x: readonly string[]): string } }).ListFormat
  try { return LF ? new LF(lang, { style: 'long', type: 'conjunction' }).format(items) : items.join(', ') } catch { return items.join(', ') }
}
