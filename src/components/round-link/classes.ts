// What one element is called, in the ten languages: the words of rc.cls in
// locales/*/compare.json. Copied, because that file is thirty times this one and
// the page is opened on a phone; round-link.test.ts checks they are the same.

import { LANGS } from './strings'

const SHEET = `
wall|Wall|Muro|Mur|Mur|Wand|Muro|Parede|壁|墙|ผนัง
slab|Slab|Forjado|Forjat|Dalle|Decke|Solaio|Laje|スラブ|楼板|พื้น
column|Column|Pilar|Pilar|Poteau|Stütze|Pilastro|Pilar|柱|柱|เสา
beam|Beam|Viga|Biga|Poutre|Träger|Trave|Viga|梁|梁|คาน
door|Door|Puerta|Porta|Porte|Tür|Porta|Porta|ドア|门|ประตู
window|Window|Ventana|Finestra|Fenêtre|Fenster|Finestra|Janela|窓|窗|หน้าต่าง
stair|Stair|Escalera|Escala|Escalier|Treppe|Scala|Escada|階段|楼梯|บันได
stair_flight|Stair flight|Tramo de escalera|Tram d'escala|Volée d'escalier|Treppenlauf|Rampa|Lanço de escada|階段の段部|梯段|ช่วงบันได
roof|Roof|Cubierta|Coberta|Toiture|Dach|Copertura|Cobertura|屋根|屋顶|หลังคา
member|Member|Perfil|Perfil|Profilé|Profil|Profilo|Perfil|部材|构件|ชิ้นส่วน
plate|Plate|Placa|Placa|Plaque|Platte|Piastra|Chapa|プレート|板件|แผ่น
covering|Covering|Revestimiento|Revestiment|Revêtement|Bekleidung|Rivestimento|Revestimento|仕上げ|饰面|วัสดุปิดผิว
railing|Railing|Barandilla|Barana|Garde-corps|Geländer|Parapetto|Guarda-corpo|手すり|栏杆|ราวกันตก
curtain_wall|Curtain wall|Muro cortina|Mur cortina|Mur-rideau|Vorhangfassade|Facciata continua|Fachada-cortina|カーテンウォール|幕墙|ผนังม่าน
footing|Footing|Zapata|Sabata|Semelle|Fundament|Plinto|Sapata|基礎|基础|ฐานราก
pile|Pile|Pilote|Pilot|Pieu|Pfahl|Palo|Estaca|杭|桩|เสาเข็ม
building_storey|Storey|Planta|Planta|Étage|Geschoss|Piano|Pavimento|階|楼层|ชั้น
building|Building|Edificio|Edifici|Bâtiment|Gebäude|Edificio|Edifício|建物|建筑|อาคาร
space|Space|Espacio|Espai|Espace|Raum|Spazio|Espaço|空間|空间|พื้นที่
opening|Opening|Hueco|Obertura|Réservation|Öffnung|Foro|Abertura|開口|洞口|ช่องเปิด
furniture|Furniture|Mobiliario|Mobiliari|Mobilier|Möbel|Arredo|Mobiliário|家具|家具|เฟอร์นิเจอร์
building_element_proxy|Element|Elemento|Element|Élément|Element|Elemento|Elemento|要素|构件|องค์ประกอบ
pipe_segment|Pipe|Tubería|Canonada|Tuyau|Rohr|Tubo|Tubo|配管|管道|ท่อ
duct_segment|Duct|Conducto|Conducte|Gaine|Kanal|Condotto|Duto|ダクト|风管|ท่อลม
flow_segment|Duct or pipe|Conducto o tubería|Conducte o canonada|Gaine ou tuyau|Kanal oder Rohr|Condotto o tubo|Duto ou tubo|ダクト・配管|风管或管道|ท่อลมหรือท่อ
flow_terminal|Terminal|Terminal|Terminal|Terminal|Endgerät|Terminale|Terminal|端末|末端|หัวจ่าย
flow_fitting|Fitting|Accesorio|Accessori|Raccord|Formteil|Raccordo|Conexão|継手|管件|ข้อต่อ
rebar|Rebar|Armadura|Armadura|Armature|Bewehrung|Armatura|Armadura|鉄筋|钢筋|เหล็กเสริม
`
const WORDS = new Map(SHEET.trim().split('\n').map((l) => { const [key, ...said] = l.split('|'); return [key.replace(/_/g, ''), said] as const }))
const SAME: Record<string, string> = { furnishingelement: 'furniture', openingelement: 'opening', reinforcingbar: 'rebar', ductfitting: 'flowfitting', pipefitting: 'flowfitting' }

/** "IFCWALLSTANDARDCASE" → "Muro". One without a word keeps its class, without the "Ifc". */
export function className(cls: string, lang: string): string {
  const bare = cls.replace(/^ifc/i, '').replace(/(?:standard|elemented)case$/i, ''), key = bare.toLowerCase()
  const said = WORDS.get(SAME[key] ?? key)
  if (said) return said[Math.max(0, (LANGS as readonly string[]).indexOf(lang))]
  return /[a-z]/.test(bare) ? bare.replace(/([a-z])([A-Z])/g, '$1 $2') : bare.charAt(0) + bare.slice(1).toLowerCase()
}
