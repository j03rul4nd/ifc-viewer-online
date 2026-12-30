// "Ventanas", "cuántas puertas hay", "Wände im 1. OG": a question about what the
// model has. The names of the kinds are the ones that the clashes and the review
// already say; here, only what else people call them. It is a question of the model
// only when nothing else is asked: "un muro está mal" and "a rule of doors" are not.

import { editDistance, tokens } from '../../../lib/command-search/match'
import { fold } from '../../../lib/command-search/fold'
import { asksOf } from '../../../lib/workspace/help/asks'
import { DENSE, DENSE_FILLER, fillerOf } from '../../../lib/workspace/help/filler'
import { heard } from '../../../lib/workspace/help/match'
import { CLASS_WORDS, LANG_AT } from '../sections/round/review/strings'
import { CLASS_ROWS, kindKey } from '../sections/round/viewer/clash-strings'
import { floorIn, type Floor } from './floor'

/** What somebody looks for in a building. The others have names that are of something else too: "equipo", "perfil", "elemento". */
const KINDS = 'WALL CURTAINWALL DOOR WINDOW SLAB ROOF COLUMN BEAM FOOTING PILE STAIR RAMP RAILING COVERING DUCTSEGMENT PIPESEGMENT AIRTERMINAL LIGHTFIXTURE SANITARYTERMINAL VALVE SWITCHINGDEVICE OUTLET FIRESUPPRESSIONTERMINAL FURNITURE SPACE REINFORCINGBAR MECHANICALFASTENER'.split(' ')
// en|es|ca|fr|de|it|pt|ja|zh|th, one and several.
const ALSO = `
WALL|partition,partitions|pared,paredes,tabique,tabiques|paret,parets,envà,envans|cloison,cloisons|Mauer,Mauern,Trennwand,Trennwände|parete,pareti,tramezzo,tramezzi|muro,muros|壁面|墙体,墙壁|กำแพง
DOOR|doorway,doorways|portón,portones|portal,portals|portail,portails|Tor,Tore,Tuer,Tueren|portone,portoni|portão,portões|扉|房门|บานประตู
WINDOW|glazing|ventanal,ventanales,vidriera,vidrieras|finestral,finestrals|baie,baies|Verglasung,Verglasungen|vetrata,vetrate|janelão,janelões|サッシ|窗户,窗子|บานหน้าต่าง
SLAB|floor slab,floor slabs|losa,losas|llosa,lloses|plancher,planchers|Geschossdecke,Geschossdecken,Bodenplatte|soletta,solette|lajes|床|楼面|พื้น
ROOF|rooftop,roofing|tejado,tejados,azotea,azoteas|teulada,teulades|toiture,toitures|Dachfläche,Dachflächen|tetto,tetti|telhado,telhados|屋上|屋顶|ดาดฟ้า
COLUMN|pillar,pillars|columna,columnas|columna,columnes|colonne,colonnes|Säule,Säulen,Pfeiler|colonna,colonne|coluna,colunas|支柱|柱子|ต้นเสา
BEAM|girder,girders,joist,joists|jácena,jácenas|jàssera,jàsseres|solive,solives|Balken,Unterzug,Unterzüge|architrave,architravi|barrote,barrotes|はり|横梁|คานคอนกรีต
FOOTING|foundation,foundations|cimentación,cimientos,cimiento|fonament,fonaments|fondation,fondations|Streifenfundament|fondazione,fondazioni|fundação,fundações|フーチング|地基|รากฐาน
STAIR|staircase,staircases,stairway|escalinata|escalinata|marches|Stiege,Stiegen|scalinata|escadaria,escadarias|かいだん|台阶|ขั้นบันได
RAILING|handrail,handrails,balustrade|baranda,barandas,pasamanos|passamà,passamans|rambarde,rambardes,balustrade|Brüstung,Handlauf|ringhiera,ringhiere,corrimano|corrimão,corrimãos|手摺|扶手|ราวจับ
DUCTSEGMENT|ductwork|conducto de aire|conducte d'aire|conduit d'air|Lüftungskanal,Lüftungskanäle|condotto,condotti|conduta,condutas|風管|通风管|ท่อแอร์
PIPESEGMENT|piping|tubo,tubos,cañería,cañerías|tub,tubs|tuyauterie,tuyauteries|Leitung,Leitungen,Rohrleitung,Rohrleitungen|tubazione,tubazioni|tubulação,tubulações,cano,canos|パイプ|水管,管子|ท่อน้ำ
LIGHTFIXTURE|lamp,lamps|lámpara,lámparas,luces|làmpada,làmpades,llums|lampe,lampes|Lampe,Lampen|lampada,lampade,luci|lâmpada,lâmpadas,luzes|照明|电灯|หลอดไฟ
SPACE|room,rooms|habitación,habitaciones,estancia,estancias,cuarto,cuartos|habitació,habitacions,estança,estances|pièce,pièces,chambre,chambres,salle,salles|Zimmer|stanza,stanze,locale,locali|quarto,quartos,cômodo,cômodos,divisão,divisões|部屋|房间|ห้อง
FURNITURE|furnishings|mobiliario|mobiliari|mobilier|Möbelstück,Möbelstücke|mobile,mobili,arredamento|mobiliário,mobília|什器|家私|เครื่องเรือน
REINFORCINGBAR|reinforcement|armadura,ferralla|armadura|ferraillage|Bewehrung|ferri|ferragem|配筋|配筋|เหล็กเส้น
SANITARYTERMINAL|sanitary ware|sanitarios|sanitaris|sanitaires|Sanitärobjekte|sanitari|louças|便器|卫浴|สุขภัณฑ์
`
/** Said of something else much more often: "finish" is what one does with a task. */
const NOT = new Set(['finish', 'finishes', 'space', 'fixture'])
/** What goes with the question and says nothing else: to see them, to count them, the building they are in. */
const AROUND: Record<string, string> = {
  en: 'many count number total list find search see show where building model house project site there',
  es: 'cuantas cuantos cuanta cuanto ay hay numero cantidad total lista listado buscar busca encontrar ver mostrar muestra muestrame ensename donde edificio modelo casa obra proyecto contar',
  ca: 'quantes quants numero quantitat total llista buscar trobar veure mostrar on edifici model casa obra projecte comptar',
  fr: 'combien nombre quantite total liste chercher trouver voir montrer montre ou batiment maquette modele maison chantier projet compter',
  de: 'viele wieviele anzahl zahl gesamt liste suchen finden zeigen zeig sehen wo gebaude modell haus bau baustelle projekt zahlen',
  it: 'quante quanti numero quantita totale elenco cercare trovare vedere mostra mostrare dove edificio modello casa cantiere progetto contare',
  pt: 'quantas quantos numero quantidade total lista procurar encontrar ver mostrar onde edificio modelo casa obra projeto contar',
}
const DENSE_AROUND = /いくつ|何個|何枚|何本|何部屋|何か所|何|数|一覧|全部|全て|すべて|建物|モデル|見せて|見たい|探す|の中|にある|ある|あり|ます|ません|か$|の|は|が|を|に|で|と|多少|几个|几扇|几根|几|有|在|里|数量|列表|所有|全部|建筑|模型|查看|看看|找|个|扇|根|堵|面|道|กี่บาน|กี่|จำนวน|ทั้งหมด|รายการ|อาคาร|โมเดล|บ้าน|ใน|มี|บาน|ต้น|ตัว|ห้อง$|ดู|หา|แสดง|เท่าไร|และ|[?？。、，!！]/g

interface Word { w: string; k: string }
/** Of the ones there are, which are done: "faltan", "missing", "fertig", "ya puestas". */
const DONE: Record<string, string> = {
  en: 'fit install build mount missing left remaining done built installed finished ready pending unfinished still already yet fitted standing',
  es: 'falta faltan quedan queda puesta puestas puesto puestos hecha hechas hecho hechos construida construidas construido construidos montada montadas montado montados colocada colocadas colocado colocados terminadas terminados pendientes todavia aun poner montar colocar hacer construir',
  ca: 'falta falten queden queda posada posades posat posats feta fetes fet fets construides construits muntada muntades muntat muntats collocades acabades acabats pendents encara posar muntar fer construir',
  fr: 'manque manquent reste restent posee posees pose poses faite faites fait faits construites construits montees montes terminees termines encore deja poser monter faire construire manquantes manquants',
  de: 'fehlt fehlen noch ubrig einzubauen setzen eingesetzt fertig gebaut eingebaut montiert erledigt schon offen fehlende fehlenden bereits einbauen bauen montieren',
  it: 'manca mancano resta restano posata posate posato posati fatta fatte fatto fatti costruite costruiti montata montate montato montati finite finiti ancora gia posare montare fare costruire mancanti',
  pt: 'falta faltam resta restam colocada colocadas colocado colocados feita feitas feito feitos construidas construidos montada montadas montado montados instaladas instalados prontas prontos ainda ja colocar montar fazer construir',
}
const DENSE_DONE = /残っています|残り|残って|あと|残っ|まだ|未完成|未施工|完成|完了|できた|できて|取り付け|取付|施工済み|足りない|还差|还剩|还没装|还没|没装|未安装|装好|安装|已建|完工|剩|还|缺|装|เหลือ|ยังขาด|ขาด|ยังไม่|ยัง|เสร็จ|ติดตั้ง|สร้าง|แล้ว|อีก/g
const kept = new Map<string, Word[]>()
/** Every way of calling a kind in this language: one word, or several. */
function wordsFor(lang: string): Word[] {
  const at = Math.max(0, LANG_AT.indexOf(lang.slice(0, 2))), l = LANG_AT[at], had = kept.get(l); if (had) return had
  const also = new Map(ALSO.trim().split('\n').map((x) => { const [k, ...row] = x.split('|'); return [k, row[at].split(',')] })), out: Word[] = []
  for (const k of KINDS) {
    const row = (CLASS_WORDS[k] ?? CLASS_ROWS[k])?.[at] ?? '', [one, many] = row.split('/'), bare = CLASS_WORDS[k] || !/^(es|ca|fr|de|it|pt)/.test(l) ? one : one.replace(/^(l[’']|\S+ )/, '')
    for (const w of [bare, many, ...(also.get(k) ?? [])]) { const x = w && (DENSE.test(w) ? w : tokens(w).join(' ')); if (x && !NOT.has(x) && !out.some((o) => o.w === x && o.k === k)) out.push({ w: x, k }) }
  }
  // "Muro cortina" before "muro", and 窗户 before 窗.
  out.sort((a, b) => b.w.length - a.w.length); kept.set(l, out)
  return out
}
/** What people call this class, as in `KINDS`. */
export const kindOf = (ifcClass: string): string => { const bare = ifcClass.toUpperCase().replace(/^IFC/, '').replace(/(STANDARDCASE|ELEMENTEDCASE)$/, ''); return bare === 'SPACE' ? bare : kindKey(ifcClass) }

export interface Asked { /** Of KINDS, in the order in which they were said. */ kinds: string[]; floor: Floor | null; /** Not only how many there are, but how many are built. */ done: boolean; /** What is left without understanding: only with it known (a storey, a project) it is a question of the model. */ left: string }

/** What of the model is asked; null when no kind is named. */
export function kindsAsked(query: string, lang: string): Asked | null {
  const { floor, rest } = floorIn(query), words = wordsFor(lang)
  if (DENSE.test(rest)) {
    let text = rest; const kinds: Array<{ k: string; at: number }> = []
    for (const { w, k } of words) { const at = text.indexOf(w); if (at < 0) continue; if (!kinds.some((x) => x.k === k)) kinds.push({ k, at }); text = text.split(w).join(' '.repeat(w.length)) }
    return kinds.length ? { kinds: kinds.sort((a, b) => a.at - b.at).map((x) => x.k), floor, done: text.search(DENSE_DONE) >= 0, left: text.replace(DENSE_DONE, '').replace(DENSE_FILLER, '').replace(DENSE_AROUND, '').replace(/\s+/g, ' ').trim() } : null
  }
  let text = ` ${tokens(rest).join(' ')} `; const kinds: Array<{ k: string; at: number }> = [], take = (k: string, at: number): void => { if (!kinds.some((x) => x.k === k)) kinds.push({ k, at }) }
  for (const { w, k } of words) {
    const at = text.indexOf(` ${w} `); if (at < 0) continue
    take(k, at)
    // The same word can be of two kinds ("dalle"): both are asked. It goes out after all of them had it.
    if (!words.some((o) => o.w === w && o.k !== k && !kinds.some((x) => x.k === o.k))) text = text.split(` ${w} `).join(` ${'\u0001'.repeat(w.length)} `)
  }
  const around = new Set(fold(AROUND[lang.slice(0, 2)] ?? AROUND.en).split(' ')), filler = fillerOf(lang), done = new Set(DONE[lang.slice(0, 2)]?.split(' ') ?? []), left: string[] = [], names = words.filter((x) => !x.w.includes(' '))
  let state = false
  for (const t of text.trim().split(' ')) {
    if (done.has(t)) { state = true; continue }
    if (!t || t[0] === '\u0001' || filler.has(t) || around.has(t)) continue
    const k = t.length >= 5 || /^(es|ca|pt)/.test(lang) ? slip(t, names, lang) ?? (lang.startsWith('de') ? compound(rest, t, names) : null) : null
    if (k) take(k, text.indexOf(` ${t} `)); else left.push(t)
  }
  return kinds.length ? { kinds: kinds.sort((a, b) => a.at - b.at).map((x) => x.k), floor, done: state, left: left.join(' ') } : null
}

const known = new Map<string, ReadonlySet<string>>()
/** Words that the help is asked with are well written: "geändert" is no "Geländer". */
const helpWord = (t: string, lang: string): boolean => { let s = known.get(lang); if (!s) known.set(lang, s = new Set([...asksOf(lang).values()].flatMap((l) => l.flatMap(tokens)))); return s.has(t) }
/** Two letters in the wrong order, or one letter more, less or another. */
const slipped = (a: string, b: string): boolean => editDistance(a, b, 1) <= 1 || (a.length === b.length && [...a].sort().join('') === [...b].sort().join('') && editDistance(a, b, 2) <= 2)
/** Written with a slip, or as it sounds: "puretas", "bentanas". */
function slip(t: string, names: readonly Word[], lang: string): string | null {
  if (/^(es|ca|pt)/.test(lang)) { const h = heard(t), x = names.find((n) => heard(n.w) === h); if (x && h.length >= 4) return x.k }
  if (t.length < 6 || helpWord(t, lang)) return null
  return names.find((n) => n.w.length >= 5 && n.w[0] === t[0] && Math.abs(n.w.length - t.length) <= 1 && slipped(t, n.w))?.k ?? null
}
/** "Innentüren", "Außenwände": with its umlaut, because "Natur" and "Architektur" end like "Tür" without it; and an "Aufwand" is no wall. */
const NO_WALL = /^(auf|vor|ein|ge|lein|gegen)wand/
function compound(whole: string, t: string, names: readonly Word[]): string | null {
  if (NO_WALL.test(t)) return null
  return names.find((n) => n.w.length >= 4 && t.length >= n.w.length + 4 && t.endsWith(n.w))?.k ?? (/(ture|turen|tuer|tueren)$/.test(t) && !/(natur|architektur|struktur|kultur|figur|temperatur|korrektur|reparatur|agentur|literatur)/.test(t) && whole ? 'DOOR' : null)
}
