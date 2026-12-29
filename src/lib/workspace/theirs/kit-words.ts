// What the six beginnings say, in the ten languages: en|es|ca|fr|de|it|pt|ja|zh|th.

const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const SHEET = `
To do|Por hacer|Per fer|À faire|Offen|Da fare|Por fazer|未着手|待办|ยังไม่เริ่ม
Drawing it|Dibujando|Dibuixant|En cours de dessin|Wird gezeichnet|In disegno|Em desenho|作図中|绘图中|กำลังเขียนแบบ
Waiting for the client|Esperando al cliente|Esperant el client|En attente du client|Wartet auf Kunden|In attesa del cliente|À espera do cliente|発注者の回答待ち|等待客户|รอลูกค้า
To look over|Por repasar|Per repassar|À relire|Durchzusehen|Da rivedere|Por rever|見直し待ち|待复查|รอตรวจทาน
Approved|Aprobado|Aprovat|Approuvé|Freigegeben|Approvato|Aprovado|承認済み|已批准|อนุมัติแล้ว
Working on it|En curso|En curs|En cours|In Arbeit|In corso|Em curso|作業中|进行中|กำลังทำ
Waiting for data|Esperando datos|Esperant dades|En attente de données|Wartet auf Angaben|In attesa di dati|À espera de dados|情報待ち|等待资料|รอข้อมูล
Being checked|En comprobación|En comprovació|En vérification|In Prüfung|In verifica|Em verificação|確認中|核对中|กำลังตรวจสอบ
Issued|Emitido|Emès|Diffusé|Herausgegeben|Emesso|Emitido|発行済み|已签发|ออกแล้ว
With the trade|Avisado al gremio|Avisat al gremi|Transmis à l’entreprise|An Gewerk gemeldet|Alla ditta|Com o subempreiteiro|専門業者に連絡済み|已通知分包|แจ้งผู้รับเหมาช่วงแล้ว
On site|En obra|A l’obra|Sur le chantier|Auf der Baustelle|In cantiere|Em obra|現場で作業中|现场处理中|อยู่หน้างาน
To look at again|Por comprobar|Per comprovar|À contrôler|Nachzuprüfen|Da ricontrollare|Por verificar|再確認待ち|待复核|รอตรวจซ้ำ
Closed|Cerrado|Tancat|Levé|Erledigt|Chiuso|Fechado|完了|已关闭|ปิดแล้ว
Written down|Anotado|Anotat|Noté|Notiert|Annotato|Anotado|記録済み|已记录|บันทึกแล้ว
Told to the builder|Avisado al constructor|Avisat al constructor|Signalé à l’entreprise|Bauunternehmen informiert|Comunicato all’impresa|Comunicado ao construtor|施工者に連絡済み|已通知施工方|แจ้งผู้รับเหมาแล้ว
To check on site|Por comprobar en obra|Per comprovar a l’obra|À vérifier sur place|Vor Ort zu prüfen|Da verificare in cantiere|Por verificar em obra|現場確認待ち|待现场核实|รอตรวจหน้างาน
Received|Recibido|Rebut|Reçu|Eingegangen|Ricevuto|Recebido|受付済み|已收到|รับเรื่องแล้ว
With the builder|En manos del constructor|En mans del constructor|Chez l’entreprise|Beim Bauunternehmen|All’impresa|Com o construtor|施工者が対応中|施工方处理中|อยู่กับผู้รับเหมา
To be accepted|Por aceptar|Per acceptar|À accepter|Abzunehmen|Da accettare|Por aceitar|受入れ待ち|待验收|รอตรวจรับ
Given to somebody|Asignado|Assignat|Attribué|Zugewiesen|Assegnato|Atribuído|担当決定|已指派|มอบหมายแล้ว
Waiting for parts|Esperando material|Esperant material|En attente de pièces|Wartet auf Material|In attesa di ricambi|À espera de material|部品待ち|等待配件|รออะไหล่
Stage|Fase|Fase|Phase|Leistungsphase|Fase|Fase|設計段階|阶段|ระยะ
Concept|Idea|Idea|Esquisse|Vorentwurf|Concept|Conceito|構想|概念|แนวคิด
Basic design|Básico|Bàsic|Avant-projet|Entwurf|Progetto di massima|Projeto base|基本設計|初步设计|แบบขั้นต้น
Detailed design|Ejecución|Execució|Projet|Ausführungsplanung|Progetto esecutivo|Projeto de execução|実施設計|施工图|แบบก่อสร้าง
Site|Obra|Obra|Chantier|Bau|Cantiere|Obra|施工|施工|งานก่อสร้าง
Answer from|Responde|Respon|Réponse de|Antwort von|Risponde|Responde|回答者|答复方|ผู้ตอบ
Sheet|Plano|Plànol|Planche|Blatt|Tavola|Folha|図面番号|图号|แผ่นแบบ
Approved on|Aprobado el|Aprovat el|Approuvé le|Freigegeben am|Approvato il|Aprovado em|承認日|批准日期|อนุมัติเมื่อ
Job number|Expediente|Expedient|Numéro d’affaire|Auftragsnummer|Numero di commessa|Número do processo|業務番号|项目编号|เลขที่งาน
System|Instalación|Instal·lació|Système|Anlage|Impianto|Instalação|設備|系统|ระบบ
Structure|Estructura|Estructura|Structure|Tragwerk|Struttura|Estrutura|構造|结构|โครงสร้าง
Heating and air|Climatización|Climatització|Chauffage et ventilation|Heizung und Lüftung|Climatizzazione|Climatização|空調|暖通|ปรับอากาศ
Water|Fontanería|Fontaneria|Plomberie|Sanitär|Idraulica|Águas|給排水|给排水|ประปา
Electricity|Electricidad|Electricitat|Électricité|Elektro|Elettricità|Eletricidade|電気|电气|ไฟฟ้า
Fire|Incendios|Incendis|Incendie|Brandschutz|Antincendio|Incêndio|防火|消防|อัคคีภัย
What it is good for|Para qué vale|Per a què val|Pour quel usage|Geeignet für|A cosa serve|Para que serve|用途|适用于|ใช้สำหรับ
Coordination|Coordinación|Coordinació|Coordination|Koordination|Coordinamento|Coordenação|調整|协调|ประสานงาน
Information|Información|Informació|Information|Information|Informazione|Informação|情報|供参考|เพื่อทราบ
Review and comment|Revisión y comentarios|Revisió i comentaris|Relecture et avis|Prüfung und Kommentar|Revisione e commenti|Revisão e comentários|確認と意見|审阅意见|ตรวจและให้ความเห็น
Stage approval|Aprobar la fase|Aprovar la fase|Validation de phase|Freigabe der Phase|Approvazione della fase|Aprovação da fase|段階の承認|阶段批准|อนุมัติระยะ
Accepted|Aceptado|Acceptat|Accepté|Angenommen|Accettato|Aceite|承認|已接受|รับแล้ว
Checked by|Comprobado por|Comprovat per|Vérifié par|Geprüft von|Verificato da|Verificado por|確認者|核对人|ผู้ตรวจสอบ
Calculation|Cálculo|Càlcul|Note de calcul|Berechnung|Calcolo|Cálculo|計算書|计算书|รายการคำนวณ
Company|Empresa|Empresa|Entreprise|Firma|Ditta|Empresa|会社|公司|บริษัท
Where|Dónde|On|Où|Wo|Dove|Onde|場所|位置|ตำแหน่ง
Promised for|Fecha de compromiso|Data de compromís|Promis pour le|Zugesagt bis|Promesso per il|Prometido para|約束の日|承诺日期|กำหนดที่รับปาก
Cause|Causa|Causa|Cause|Ursache|Causa|Causa|原因|原因|สาเหตุ
Design|Proyecto|Projecte|Conception|Planung|Progetto|Projeto|設計|设计|การออกแบบ
Work done|Ejecución|Execució|Exécution|Ausführung|Esecuzione|Execução|施工|施工|การก่อสร้าง
Material|Material|Material|Matériau|Material|Materiale|Material|材料|材料|วัสดุ
Use|Uso|Ús|Usage|Nutzung|Uso|Uso|使い方|使用|การใช้งาน
Cost|Coste|Cost|Coût|Kosten|Costo|Custo|費用|费用|ค่าใช้จ่าย
What kind|Tipo|Tipus|Type|Art|Tipo|Tipo|種類|类型|ประเภท
Instruction|Orden|Ordre|Consigne|Anweisung|Ordine|Ordem|指示|指令|คำสั่ง
Fault in the work|Defecto|Defecte|Malfaçon|Mangel|Difetto|Defeito|不具合|缺陷|ข้อบกพร่อง
Safety|Seguridad|Seguretat|Sécurité|Arbeitsschutz|Sicurezza|Segurança|安全|安全|ความปลอดภัย
Question|Consulta|Consulta|Question|Frage|Domanda|Dúvida|質問|疑问|คำถาม
In the site book|Anotado en el libro|Anotat al llibre|Au registre|Im Bautagebuch|Nel giornale dei lavori|No livro de obra|現場記録に記載|已记入现场日志|อยู่ในสมุดหน้างาน
Told on|Avisado el|Avisat el|Signalé le|Gemeldet am|Comunicato il|Comunicado em|連絡日|通知日期|แจ้งเมื่อ
Home or unit|Vivienda o local|Habitatge o local|Logement ou local|Wohnung oder Einheit|Unità|Fração|住戸・区画|户号或单元|ห้องหรือยูนิต
Who pays|Quién paga|Qui paga|Qui paie|Wer zahlt|Chi paga|Quem paga|負担者|谁承担|ใครจ่าย
Us|Nosotros|Nosaltres|Nous|Wir|Noi|Nós|自社|我方|เรา
Builder|Constructor|Constructor|Entreprise|Bauunternehmen|Impresa|Construtor|施工者|施工方|ผู้รับเหมา
Insurance|Seguro|Assegurança|Assurance|Versicherung|Assicurazione|Seguro|保険|保险|ประกัน
Buyer told|Comprador avisado|Comprador avisat|Acquéreur informé|Käufer informiert|Acquirente avvisato|Comprador avisado|買主に連絡済み|已通知买方|แจ้งผู้ซื้อแล้ว
Licence|Licencia|Llicència|Permis|Baugenehmigung|Permesso|Licença|許可番号|许可证号|เลขที่ใบอนุญาต
Equipment|Equipo|Equip|Équipement|Gerät|Apparecchio|Equipamento|機器|设备|อุปกรณ์
Wear|Desgaste|Desgast|Usure|Verschleiß|Usura|Desgaste|摩耗|磨损|สึกหรอ
Breakdown|Avería|Avaria|Panne|Defekt|Guasto|Avaria|故障|故障|ชำรุด
Bad use|Mal uso|Mal ús|Mauvais usage|Fehlbedienung|Uso scorretto|Mau uso|誤使用|使用不当|ใช้ผิดวิธี
Out of service|Fuera de servicio|Fora de servei|Hors service|Außer Betrieb|Fuori servizio|Fora de serviço|停止中|停用|หยุดใช้งาน
Under warranty until|En garantía hasta|En garantia fins al|Garanti jusqu’au|Garantie bis|In garanzia fino al|Em garantia até|保証期限|保修至|รับประกันถึง
`
const ROWS: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((l) => { const [en, ...rest] = l.split('|'); return [en, rest] }))
export const KIT_KEYS = Object.keys(ROWS)
/** Not turned by their words: it is written in their place, and from then on it is theirs. */
export const kitText = (lang: string, key: string): string => ROWS[key]?.[LANGS.indexOf(lang.slice(0, 2)) - 1] ?? key
