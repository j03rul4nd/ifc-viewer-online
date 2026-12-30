// ─── Words of opening what is mine and of scenes ─────────────────────────────
// The key is the English text; each row lists es, ca, fr, de, it, pt, ja, zh, th.
// "one/several" in a cell: see `many`.

import { own } from '../../lib/workspace/theirs/words'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

const SHEET = `
Always open like this|Abrir siempre así|Obre’l sempre així|Toujours ouvrir ainsi|Immer so öffnen|Apri sempre così|Abrir sempre assim|いつもこの表示で開く|始终这样打开|เปิดแบบนี้เสมอ
Back|Volver|Torna|Retour|Zurück|Indietro|Voltar|戻る|返回|กลับ
Bringing {{name}} · {{n}} %|Trayendo {{name}} · {{n}} %|Portant {{name}} · {{n}} %|Récupération de {{name}} · {{n}} %|{{name}} wird geholt · {{n}} %|Recupero di {{name}} · {{n}} %|A trazer {{name}} · {{n}} %|{{name}} を取り込み中 · {{n}} %|正在获取 {{name}} · {{n}} %|กำลังนำ {{name}} มา · {{n}} %
Cancel|Cancelar|Cancel·la|Annuler|Abbrechen|Annulla|Cancelar|キャンセル|取消|ยกเลิก
Choose the file|Elegir el archivo|Tria el fitxer|Choisir le fichier|Datei auswählen|Scegli il file|Escolher o ficheiro|ファイルを選ぶ|选择文件|เลือกไฟล์
Classification|Clasificación|Classificació|Classification|Klassifikation|Classificazione|Classificação|分類|分类|การจำแนก
Close|Cerrar|Tanca|Fermer|Schließen|Chiudi|Fechar|閉じる|关闭|ปิด
Copied to {{name}}|Copiada a {{name}}|Copiada a {{name}}|Copiée dans {{name}}|In {{name}} kopiert|Copiata in {{name}}|Copiada para {{name}}|{{name}} にコピーしました|已复制到 {{name}}|คัดลอกไปยัง {{name}} แล้ว
Copy to another project|Copiar a otro proyecto|Copia a un altre projecte|Copier dans un autre projet|In ein anderes Projekt kopieren|Copia in un altro progetto|Copiar para outro projeto|別のプロジェクトにコピー|复制到另一个项目|คัดลอกไปโครงการอื่น
Delete|Borrar|Esborra|Supprimer|Löschen|Elimina|Eliminar|削除|删除|ลบ
Downloads when you open it|Se descarga al abrirlo|Es descarrega en obrir-lo|Se télécharge à l’ouverture|Wird beim Öffnen geladen|Si scarica all’apertura|Descarrega-se ao abrir|開くときにダウンロード|打开时下载|ดาวน์โหลดเมื่อเปิด
Kinds|Clases|Classes|Classes|Klassen|Classi|Classes|種類|类别|ประเภท
Layers|Capas|Capes|Calques|Ebenen|Livelli CAD|Camadas|レイヤー|图层|เลเยอร์
Live|En directo|En directe|En direct|Live|In diretta|Ao vivo|ライブ|实时|สด
Map|Mapa|Mapa|Carte|Karte|Mappa|Mapa|地図|地图|แผนที่
More about {{name}}|Más de {{name}}|Més de {{name}}|Plus sur {{name}}|Mehr zu {{name}}|Altro su {{name}}|Mais sobre {{name}}|{{name}} のメニュー|{{name}} 的更多操作|เพิ่มเติมเกี่ยวกับ {{name}}
Move earlier|Poner antes|Posa-la abans|Placer avant|Nach vorn|Sposta prima|Pôr antes|前へ移動|前移|เลื่อนไปก่อน
Move later|Poner después|Posa-la després|Placer après|Nach hinten|Sposta dopo|Pôr depois|後ろへ移動|后移|เลื่อนไปหลัง
Name|Nombre|Nom|Nom|Name|Nome|Nome|名前|名称|ชื่อ
New project|Proyecto nuevo|Projecte nou|Nouveau projet|Neues Projekt|Nuovo progetto|Projeto novo|新しいプロジェクト|新项目|โครงการใหม่
Not loaded|No se ha cargado|No s’ha carregat|Non chargé|Nicht geladen|Non caricato|Não carregado|読み込めませんでした|未加载|ไม่ได้โหลด
No answer yet|Aún no responde|Encara no respon|Pas encore de réponse|Noch keine Antwort|Ancora nessuna risposta|Ainda sem resposta|まだ応答がありません|尚无响应|ยังไม่ตอบ
No answer. Last data {{when}}|No responde. Último dato {{when}}|No respon. Última dada {{when}}|Ne répond pas. Dernière donnée {{when}}|Antwortet nicht. Letzte Daten {{when}}|Non risponde. Ultimo dato {{when}}|Não responde. Último dado {{when}}|応答なし。最後のデータは{{when}}|无响应。最近数据：{{when}}|ไม่ตอบ ข้อมูลล่าสุด {{when}}
Not on this computer|No está en este ordenador|No és en aquest ordinador|Pas sur cet ordinateur|Nicht auf diesem Computer|Non è su questo computer|Não está neste computador|このパソコンにありません|不在这台电脑上|ไม่อยู่ในคอมพิวเตอร์นี้
Nothing matches.|No hay ninguno así.|No n’hi ha cap així.|Aucun résultat.|Nichts gefunden.|Nessun risultato.|Nada encontrado.|見つかりません。|没有匹配项。|ไม่พบรายการ
Open an IFC|Abrir un IFC|Obre un IFC|Ouvrir un IFC|IFC öffnen|Apri un IFC|Abrir um IFC|IFC を開く|打开 IFC|เปิด IFC
Open {{name}}|Abrir {{name}}|Obre {{name}}|Ouvrir {{name}}|{{name}} öffnen|Apri {{name}}|Abrir {{name}}|{{name}} を開く|打开 {{name}}|เปิด {{name}}
Opening {{name}}|Abriendo {{name}}|Obrint {{name}}|Ouverture de {{name}}|{{name}} wird geöffnet|Apertura di {{name}}|A abrir {{name}}|{{name}} を開いています|正在打开 {{name}}|กำลังเปิด {{name}}
Opens in “{{name}}”|Se abre en «{{name}}»|S’obre a «{{name}}»|S’ouvre dans « {{name}} »|Öffnet in „{{name}}“|Si apre in «{{name}}»|Abre em «{{name}}»|「{{name}}」で開きます|以“{{name}}”打开|เปิดใน “{{name}}”
Properties|Propiedades|Propietats|Propriétés|Eigenschaften|Proprietà|Propriedades|プロパティ|属性|คุณสมบัติ
Reading the file…|Leyendo el archivo…|Llegint el fitxer…|Lecture du fichier…|Datei wird gelesen…|Lettura del file…|A ler o ficheiro…|ファイルを読み込んでいます…|正在读取文件…|กำลังอ่านไฟล์…
Rename|Cambiar el nombre|Canvia el nom|Renommer|Umbenennen|Rinomina|Mudar o nome|名前を変更|重命名|เปลี่ยนชื่อ
Save this way of seeing it|Guardar esta forma de verlo|Desa aquesta manera de veure’l|Enregistrer cette façon de le voir|Diese Ansicht speichern|Salva questo modo di vederlo|Guardar esta forma de ver|この見え方を保存|保存当前显示方式|บันทึกมุมมองนี้
Save|Guardar|Desa|Enregistrer|Speichern|Salva|Guardar|保存|保存|บันทึก
Saved|Guardada|Desada|Enregistrée|Gespeichert|Salvata|Guardada|保存しました|已保存|บันทึกแล้ว
Scenes|Escenas|Escenes|Scènes|Szenen|Scene|Cenas|シーン|场景|ฉาก
Search|Buscar|Cerca|Rechercher|Suchen|Cerca|Procurar|検索|搜索|ค้นหา
See all ({{n}})|Ver todos ({{n}})|Mostra’ls tots ({{n}})|Tout voir ({{n}})|Alle ansehen ({{n}})|Vedi tutti ({{n}})|Ver todos ({{n}})|すべて表示（{{n}}）|查看全部（{{n}}）|ดูทั้งหมด ({{n}})
See everything|Verlo todo|Mostra-ho tot|Tout afficher|Alles zeigen|Mostra tutto|Ver tudo|すべて表示|全部显示|แสดงทั้งหมด
Sign in to bring it.|Entra en tu cuenta para traerlo.|Entra al teu compte per portar-lo.|Connectez-vous pour le récupérer.|Melden Sie sich an, um es zu holen.|Accedi per recuperarlo.|Entre na sua conta para o trazer.|取り込むにはサインインしてください。|请登录后获取。|ลงชื่อเข้าใช้เพื่อนำมา
Storeys|Plantas|Plantes|Étages|Geschosse|Piani|Pisos|階|楼层|ชั้น
Systems|Sistemas|Sistemes|Systèmes|Systeme|Sistemi|Sistemas|システム|系统|ระบบ
That file is not this version.|Ese archivo no es el de esta versión.|Aquest fitxer no és el d’aquesta versió.|Ce fichier n’est pas celui de cette version.|Diese Datei gehört nicht zu dieser Version.|Quel file non è di questa versione.|Esse ficheiro não é o desta versão.|この版のファイルではありません。|该文件不是此版本的文件。|ไฟล์นี้ไม่ใช่ของเวอร์ชันนี้
The classification {{name}} is not in this model.|La clasificación {{name}} no está en este modelo.|La classificació {{name}} no és en aquest model.|La classification {{name}} n’est pas dans cette maquette.|Die Klassifikation {{name}} gibt es in diesem Modell nicht.|La classificazione {{name}} non è in questo modello.|A classificação {{name}} não está neste modelo.|分類 {{name}} はこのモデルにありません。|此模型中没有分类 {{name}}。|ไม่มีการจำแนก {{name}} ในโมเดลนี้
Choose the file and it opens.|Elige el archivo y se abre.|Tria el fitxer i s’obre.|Choisissez le fichier et il s’ouvre.|Wählen Sie die Datei aus, dann öffnet sie sich.|Scegli il file e si apre.|Escolha o ficheiro e ele abre.|ファイルを選ぶと開きます。|选择文件即可打开。|เลือกไฟล์แล้วจะเปิด
The key of {{name}} is not here. Put it in {{where}}.|Falta la clave de {{name}}. Ponla en {{where}}.|Falta la clau de {{name}}. Posa-la a {{where}}.|La clé de {{name}} manque. Mettez-la dans {{where}}.|Der Schlüssel für {{name}} fehlt. Tragen Sie ihn unter {{where}} ein.|Manca la chiave di {{name}}. Mettila in {{where}}.|Falta a chave de {{name}}. Ponha-a em {{where}}.|{{name}} のキーがありません。{{where}} で入力してください。|缺少 {{name}} 的密钥。请在“{{where}}”中填写。|ไม่มีคีย์ของ {{name}} ใส่ได้ที่ {{where}}
The keys are not saved with the scene.|Las claves no se guardan con la escena.|Les claus no es desen amb l’escena.|Les clés ne sont pas enregistrées avec la scène.|Schlüssel werden nicht mit der Szene gespeichert.|Le chiavi non si salvano con la scena.|As chaves não se guardam com a cena.|キーはシーンと一緒に保存されません。|密钥不会随场景保存。|คีย์จะไม่ถูกบันทึกไปกับฉาก
The layer {{name}} is not in this model.|La capa {{name}} no está en este modelo.|La capa {{name}} no és en aquest model.|Le calque {{name}} n’est pas dans cette maquette.|Die Ebene {{name}} gibt es in diesem Modell nicht.|Il livello {{name}} non è in questo modello.|A camada {{name}} não está neste modelo.|レイヤー {{name}} はこのモデルにありません。|此模型中没有图层 {{name}}。|ไม่มีเลเยอร์ {{name}} ในโมเดลนี้
The map could not be opened.|El mapa no se ha podido abrir.|El mapa no s’ha pogut obrir.|La carte n’a pas pu s’ouvrir.|Die Karte konnte nicht geöffnet werden.|Non è stato possibile aprire la mappa.|Não foi possível abrir o mapa.|地図を開けませんでした。|无法打开地图。|เปิดแผนที่ไม่ได้
The map was from your own source. Choose it in {{where}}.|El mapa era de una fuente tuya. Elígela en {{where}}.|El mapa era d’una font teva. Tria-la a {{where}}.|La carte venait de votre propre source. Choisissez-la dans {{where}}.|Die Karte kam aus Ihrer eigenen Quelle. Wählen Sie sie unter {{where}}.|La mappa era di una tua fonte. Sceglila in {{where}}.|O mapa era de uma fonte sua. Escolha-a em {{where}}.|地図は独自のソースでした。{{where}} で選んでください。|地图来自您自己的来源。请在“{{where}}”中选择。|แผนที่มาจากแหล่งของคุณเอง เลือกได้ที่ {{where}}
The model alone|El modelo solo|El model sol|La maquette seule|Nur das Modell|Solo il modello|Só o modelo|モデルだけ|仅模型|เฉพาะโมเดล
The next version of {{name}}|La versión siguiente de {{name}}|La versió següent de {{name}}|La version suivante de {{name}}|Die nächste Version von {{name}}|La prossima versione di {{name}}|A versão seguinte de {{name}}|{{name}} の次の版|{{name}} 的下一版本|เวอร์ชันถัดไปของ {{name}}
The property {{name}} is not in this model.|La propiedad {{name}} no está en este modelo.|La propietat {{name}} no és en aquest model.|La propriété {{name}} n’est pas dans cette maquette.|Die Eigenschaft {{name}} gibt es in diesem Modell nicht.|La proprietà {{name}} non è in questo modello.|A propriedade {{name}} não está neste modelo.|プロパティ {{name}} はこのモデルにありません。|此模型中没有属性 {{name}}。|ไม่มีคุณสมบัติ {{name}} ในโมเดลนี้
The scene does not keep: {{list}}.|La escena no guarda: {{list}}.|L’escena no desa: {{list}}.|La scène ne garde pas : {{list}}.|Die Szene behält nicht: {{list}}.|La scena non conserva: {{list}}.|A cena não guarda: {{list}}.|シーンに残らないもの：{{list}}|场景不保存：{{list}}。|ฉากไม่ได้เก็บ: {{list}}
The storey {{name}} is not in this model.|La planta {{name}} no está en este modelo.|La planta {{name}} no és en aquest model.|L’étage {{name}} n’est pas dans cette maquette.|Das Geschoss {{name}} gibt es in diesem Modell nicht.|Il piano {{name}} non è in questo modello.|O piso {{name}} não está neste modelo.|階 {{name}} はこのモデルにありません。|此模型中没有楼层 {{name}}。|ไม่มีชั้น {{name}} ในโมเดลนี้
The system {{name}} is not in this model.|El sistema {{name}} no está en este modelo.|El sistema {{name}} no és en aquest model.|Le système {{name}} n’est pas dans cette maquette.|Das System {{name}} gibt es in diesem Modell nicht.|Il sistema {{name}} non è in questo modello.|O sistema {{name}} não está neste modelo.|システム {{name}} はこのモデルにありません。|此模型中没有系统 {{name}}。|ไม่มีระบบ {{name}} ในโมเดลนี้
There is no network. Try again later.|No hay red. Vuelve a probar luego.|No hi ha xarxa. Torna-ho a provar més tard.|Pas de réseau. Réessayez plus tard.|Kein Netz. Versuchen Sie es später noch einmal.|Non c’è rete. Riprova più tardi.|Sem rede. Tente mais tarde.|ネットワークがありません。後でもう一度お試しください。|没有网络。请稍后再试。|ไม่มีเครือข่าย ลองใหม่ภายหลัง
There is no room to save it in this browser.|No hay sitio para guardarla en este navegador.|No hi ha lloc per desar-la en aquest navegador.|Il n’y a pas de place pour l’enregistrer dans ce navigateur.|In diesem Browser ist kein Platz zum Speichern.|Non c’è spazio per salvarla in questo browser.|Não há espaço para a guardar neste navegador.|このブラウザーに保存する空きがありません。|此浏览器没有空间保存。|ไม่มีที่ว่างให้บันทึกในเบราว์เซอร์นี้
This file has none.|Este archivo no tiene.|Aquest fitxer no en té.|Ce fichier n’en a pas.|Diese Datei hat keine.|Questo file non ne ha.|Este ficheiro não tem.|このファイルにはありません。|此文件中没有。|ไฟล์นี้ไม่มี
This model has no {{name}}.|En este modelo no hay {{name}}.|En aquest model no hi ha {{name}}.|Cette maquette n’a pas de {{name}}.|In diesem Modell gibt es keine {{name}}.|In questo modello non ci sono {{name}}.|Neste modelo não há {{name}}.|このモデルに{{name}}はありません。|此模型中没有{{name}}。|โมเดลนี้ไม่มี{{name}}
This model is in no project yet. Where does it go?|Este modelo aún no está en ningún proyecto. ¿Dónde va?|Aquest model encara no és en cap projecte. On va?|Cette maquette n’est encore dans aucun projet. Où va-t-elle ?|Dieses Modell ist noch in keinem Projekt. Wohin gehört es?|Questo modello non è ancora in un progetto. Dove va?|Este modelo ainda não está em nenhum projeto. Para onde vai?|このモデルはまだどのプロジェクトにもありません。どこに入れますか？|此模型还不在任何项目中。放到哪里？|โมเดลนี้ยังไม่อยู่ในโครงการใด จะใส่ไว้ที่ไหน
Undo|Deshacer|Desfés|Annuler l’action|Rückgängig|Annulla azione|Desfazer|元に戻す|撤销|เลิกทำ
Update with what is seen now|Actualizar con lo que se ve ahora|Actualitza amb el que es veu ara|Mettre à jour avec ce qu’on voit|Mit der jetzigen Ansicht aktualisieren|Aggiorna con ciò che si vede ora|Atualizar com o que se vê agora|今の見え方で更新|用当前显示更新|อัปเดตตามที่เห็นตอนนี้
Version|Versión|Versió|Version|Version|Versione|Versão|版|版本|เวอร์ชัน
What is hidden in {{name}} could not be read.|No se ha podido leer lo que se oculta en {{name}}.|No s’ha pogut llegir el que s’amaga a {{name}}.|Ce qui est masqué dans {{name}} n’a pas pu être lu.|Was in {{name}} ausgeblendet ist, konnte nicht gelesen werden.|Non è stato possibile leggere ciò che è nascosto in {{name}}.|Não foi possível ler o que está oculto em {{name}}.|{{name}} で非表示のものを読み取れませんでした。|无法读取 {{name}} 中隐藏的内容。|อ่านสิ่งที่ซ่อนใน {{name}} ไม่ได้
What is seen|Qué se ve|Què es veu|Ce qui se voit|Was zu sehen ist|Che cosa si vede|O que se vê|表示するもの|显示内容|สิ่งที่แสดง
Without its live data, as you chose.|Sin sus datos en directo, como has elegido.|Sense les seves dades en directe, com has triat.|Sans ses données en direct, comme vous l’avez choisi.|Ohne Live-Daten, wie von Ihnen gewählt.|Senza i suoi dati in diretta, come hai scelto.|Sem os seus dados ao vivo, como escolheu.|選択どおり、ライブデータなしで開きました。|按您的选择，不含实时数据。|ไม่มีข้อมูลสดตามที่คุณเลือก
Without the map, as you chose.|Sin el mapa, como has elegido.|Sense el mapa, com has triat.|Sans la carte, comme vous l’avez choisi.|Ohne Karte, wie von Ihnen gewählt.|Senza la mappa, come hai scelto.|Sem o mapa, como escolheu.|選択どおり、地図なしで開きました。|按您的选择，不含地图。|ไม่มีแผนที่ตามที่คุณเลือก
Your models|Tus modelos|Els teus models|Vos maquettes|Ihre Modelle|I tuoi modelli|Os seus modelos|あなたのモデル|您的模型|โมเดลของคุณ
imported 3D models|modelos 3D importados|models 3D importats|modèles 3D importés|importierte 3D-Modelle|modelli 3D importati|modelos 3D importados|読み込んだ 3D モデル|导入的 3D 模型|โมเดล 3D ที่นำเข้า
point clouds|nubes de puntos|núvols de punts|nuages de points|Punktwolken|nuvole di punti|nuvens de pontos|点群|点云|พอยต์คลาวด์
sample data|datos de muestra|dades de mostra|données d’exemple|Beispieldaten|dati di esempio|dados de exemplo|サンプルデータ|示例数据|ข้อมูลตัวอย่าง
the isolated selection|la selección aislada|la selecció aïllada|la sélection isolée|die isolierte Auswahl|la selezione isolata|a seleção isolada|分離した選択|隔离的选择|ส่วนที่แยกไว้
videos|vídeos|vídeos|vidéos|Videos|video|vídeos|動画|视频|วิดีโอ
{{name}} could not be opened.|{{name}} no se ha podido abrir.|{{name}} no s’ha pogut obrir.|{{name}} n’a pas pu s’ouvrir.|{{name}} konnte nicht geöffnet werden.|Non è stato possibile aprire {{name}}.|Não foi possível abrir {{name}}.|{{name}} を開けませんでした。|无法打开 {{name}}。|เปิด {{name}} ไม่ได้
{{name}} is not here. The scene opens without it.|{{name}} no está aquí. La escena se abre sin él.|{{name}} no és aquí. L’escena s’obre sense ell.|{{name}} n’est pas ici. La scène s’ouvre sans elle.|{{name}} ist nicht hier. Die Szene öffnet sich ohne dieses Modell.|{{name}} non è qui. La scena si apre senza.|{{name}} não está aqui. A cena abre sem ele.|{{name}} はここにありません。それなしでシーンを開きます。|{{name}} 不在此处。场景将不含它打开。|{{name}} ไม่อยู่ที่นี่ ฉากเปิดโดยไม่มีไฟล์นี้
{{name}} stays in your Files. On another computer you will have to add it.|{{name}} se queda en tus Archivos. En otro ordenador tendrás que añadirlo.|{{name}} es queda als teus Fitxers. En un altre ordinador l’hauràs d’afegir.|{{name}} reste dans vos Fichiers. Sur un autre ordinateur, il faudra l’ajouter.|{{name}} bleibt in Ihren Dateien. Auf einem anderen Computer müssen Sie es hinzufügen.|{{name}} resta nei tuoi File. Su un altro computer dovrai aggiungerlo.|{{name}} fica nos seus Ficheiros. Noutro computador terá de o adicionar.|{{name}} はあなたのファイルに残ります。別のパソコンでは追加が必要です。|{{name}} 保留在您的文件中。在其他电脑上需要重新添加。|{{name}} อยู่ในไฟล์ของคุณ ในคอมพิวเตอร์อื่นต้องเพิ่มเอง
{{n}} element is not in this model./{{n}} elements are not in this model.|{{n}} elemento no está en este modelo./{{n}} elementos no están en este modelo.|{{n}} element no és en aquest model./{{n}} elements no són en aquest model.|{{n}} élément n’est pas dans cette maquette./{{n}} éléments ne sont pas dans cette maquette.|{{n}} Bauteil gibt es in diesem Modell nicht./{{n}} Bauteile gibt es in diesem Modell nicht.|{{n}} elemento non è in questo modello./{{n}} elementi non sono in questo modello.|{{n}} elemento não está neste modelo./{{n}} elementos não estão neste modelo.|{{n}} 個の要素はこのモデルにありません。|此模型中没有 {{n}} 个构件。|{{n}} ชิ้นส่วนไม่อยู่ในโมเดลนี้
{{n}} model is hidden: it is not of this scene./{{n}} models are hidden: they are not of this scene.|{{n}} modelo está oculto: no es de esta escena./{{n}} modelos están ocultos: no son de esta escena.|{{n}} model està amagat: no és d’aquesta escena./{{n}} models estan amagats: no són d’aquesta escena.|{{n}} maquette est masquée : elle n’est pas de cette scène./{{n}} maquettes sont masquées : elles ne sont pas de cette scène.|{{n}} Modell ist ausgeblendet: Es gehört nicht zu dieser Szene./{{n}} Modelle sind ausgeblendet: Sie gehören nicht zu dieser Szene.|{{n}} modello è nascosto: non è di questa scena./{{n}} modelli sono nascosti: non sono di questa scena.|{{n}} modelo está oculto: não é desta cena./{{n}} modelos estão ocultos: não são desta cena.|{{n}} 個のモデルを非表示にしました：このシーンのものではありません。|已隐藏 {{n}} 个模型：不属于此场景。|ซ่อน {{n}} โมเดล: ไม่ใช่ของฉากนี้
“{{name}}” deleted|«{{name}}» borrada|«{{name}}» esborrada|« {{name}} » supprimée|„{{name}}“ gelöscht|«{{name}}» eliminata|«{{name}}» eliminada|「{{name}}」を削除しました|已删除“{{name}}”|ลบ “{{name}}” แล้ว
“{{name}}” updated|«{{name}}» actualizada|«{{name}}» actualitzada|« {{name}} » mise à jour|„{{name}}“ aktualisiert|«{{name}}» aggiornata|«{{name}}» atualizada|「{{name}}」を更新しました|已更新“{{name}}”|อัปเดต “{{name}}” แล้ว
`

export const DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((l) => { const [en, ...rest] = l.split('|'); return [en, rest] }))
const fill = (text: string, vars?: Record<string, unknown>): string => (vars ? text.replace(/\{\{(\w+)\}\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : text)

/** The words, with the language they are in and a day said in it. */
export type At = ((text: string, vars?: Record<string, unknown>) => string) & { lang: string; day: (iso: string) => string }
export function wordsIn(lang: string): At {
  const i = LANGS.indexOf(lang.slice(0, 2)), at = (text: string, vars?: Record<string, unknown>): string => fill(own(lang, text, (i >= 0 && DICT[text]?.[i]) || text), vars)
  return Object.assign(at, { lang, day: (iso: string): string => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' }).format(d) } })
}
/** `const a = useA()` follows the language of the app. */
export function useA(): At { const { i18n } = useTranslation(), lang = i18n?.language || 'en'; return useMemo(() => wordsIn(lang), [lang]) }
export const many = (said: string, n: number, lang: string): string => { const [one, more = one] = said.split('/'); return fill(n === 1 || (n === 0 && lang.startsWith('fr')) ? one : more, { n: new Intl.NumberFormat(lang).format(n) }) }
/** «hace 4 s», in the language of the app. */
export function ago(ms: number, lang: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000)), r = new Intl.RelativeTimeFormat(lang, { numeric: 'always', style: 'short' })
  return s < 60 ? r.format(-s, 'second') : s < 3600 ? r.format(-Math.round(s / 60), 'minute') : s < 86_400 ? r.format(-Math.round(s / 3600), 'hour') : r.format(-Math.round(s / 86_400), 'day')
}
