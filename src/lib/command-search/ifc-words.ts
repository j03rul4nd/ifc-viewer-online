// What people call things → the IFC classes that hold them. Folded words, all
// languages together; plurals are covered by the matcher's stems where they are
// regular and written out where they are not.
export interface ElementKind { id: string; classes: readonly string[]; words: readonly string[] }

const k = (id: string, classes: string, words: string): ElementKind =>
  ({ id, classes: classes.split(' ').map((x) => `IFC${x}`), words: words.split(' ') })

export const ELEMENT_KINDS: readonly ElementKind[] = [
  k('walls', 'WALL WALLSTANDARDCASE WALLELEMENTEDCASE', 'wall walls muro muros pared paredes mur murs paret parets wand wande waende muri parete pareti parede 壁 墙 墙体 ผนัง'),
  k('curtainWalls', 'CURTAINWALL', 'curtain muro-cortina fassade vorhangfassade rideau カーテンウォール 幕墙 ผนังม่าน'),
  k('doors', 'DOOR DOORSTANDARDCASE', 'door doors puerta puertas porta portes tur turen tuer tueren porte portas ドア 门 ประตู'),
  k('windows', 'WINDOW WINDOWSTANDARDCASE', 'window windows ventana ventanas finestra finestres finestre fenster fenetre fenetres janela janelas 窓 窗 窗户 หน้าต่าง'),
  k('slabs', 'SLAB SLABSTANDARDCASE SLABELEMENTEDCASE', 'slab slabs losa losas forjado forjados forjats llosa lloses decke decken dalle dalles solaio solai laje lajes スラブ 床 楼板 พื้น'),
  k('roofs', 'ROOF', 'roof roofs cubierta cubiertas tejado tejados coberta cobertes teulada dach dacher daecher toit toits toiture tetto tetti copertura telhado telhados 屋根 屋顶 หลังคา'),
  k('columns', 'COLUMN COLUMNSTANDARDCASE', 'column columns pilar pilares columna columnas pilars columnes stutze stutzen stuetze poteau poteaux pilastro pilastri colonna colonne coluna colunas 柱 柱子 เสา'),
  k('beams', 'BEAM BEAMSTANDARDCASE', 'beam beams viga vigas biga bigues trager traeger balken poutre poutres trave travi 梁 คาน'),
  k('stairs', 'STAIR STAIRFLIGHT', 'stair stairs escalera escaleras escala escales treppe treppen escalier escaliers scala scale escada escadas 階段 楼梯 บันได'),
  k('railings', 'RAILING', 'railing railings barandilla barandillas barana baranes gelander gelaender garde-corps rambarde ringhiera ringhiere corrimao guarda-corpo 手すり 栏杆 ราวกันตก'),
  k('spaces', 'SPACE', 'space spaces room rooms espacio espacios habitacion habitaciones sala salas estancia estancies espai espais raum raume raeume zimmer piece pieces espace espaces spazio spazi stanza stanze locale ambiente ambientes espaco espacos comodo 部屋 空間 房间 空间 ห้อง'),
  k('furniture', 'FURNISHINGELEMENT FURNITURE SYSTEMFURNITUREELEMENT', 'furniture mueble muebles mobiliario moble mobles mobiliari mobel moebel meuble meubles mobilier arredo arredi mobili movel moveis 家具 เฟอร์นิเจอร์'),
  k('pipes', 'PIPESEGMENT PIPEFITTING FLOWSEGMENT FLOWFITTING', 'pipe pipes tuberia tuberias canonada canonades rohr rohre tuyau tuyaux tubo tubi tubos tubulacao 配管 管道 ท่อ'),
  k('ducts', 'DUCTSEGMENT DUCTFITTING', 'duct ducts conducto conductos conducte conductes luftkanal kanal gaine gaines condotto condotti duto dutos ダクト 风管 ท่อลม'),
  k('lights', 'LIGHTFIXTURE LAMP', 'light lights lamp luminaria luminarias lampara lamparas lluminaria llums leuchte leuchten luminaire luminaires lampada lampade apparecchi 照明 灯具 ไฟ'),
  k('coverings', 'COVERING', 'covering ceiling finish revestimiento falso-techo techo techos revestiment sostre bekleidung belag revetement plafond rivestimento controsoffitto revestimento forro 仕上げ 天井 饰面 天花 ฝ้า'),
  k('foundations', 'FOOTING PILE', 'foundation foundations footing pile cimentacion cimientos zapata zapatas pilote fonament fonaments fundament fundamente pfahl fondation fondations semelle fondazione fondazioni plinto fundacao fundacoes sapata estaca 基礎 杭 基础 桩 ฐานราก'),
  k('proxies', 'BUILDINGELEMENTPROXY', 'proxy proxies generic genericos プロキシ 代理 พร็อกซี'),
  k('plates', 'PLATE', 'plate plates placa placas chapa chapas platte platten plaque plaques piastra piastre プレート 板 แผ่น'),
  k('members', 'MEMBER', 'member members perfil perfiles barra barras montante stab stabe profil membre elemento-lineare perfis 部材 构件 ชิ้นส่วน'),
]
