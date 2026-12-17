// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('ca', {
  clips: {
    breaks: ["El que una mala exportació fa a un bon model", "Un edifici d’oficines separat per plantes: 36 mobles cauen a la planta de sota, falten 21 murs, una planta sencera es converteix en IfcBuildingElementProxy i el model acaba lluny de la seva parcel·la."],
    storeys: ["Com organitza IFC un edifici en plantes", "Les quatre plantes se separen per ensenyar l’arbre que hi ha dins del fitxer. Si els 36 mobles de la planta 02 s’assignen a la 01, desapareixen d’un amidament i inflen l’altre."],
    classes: ["Cada objecte d’un fitxer IFC té una classe", "El mateix edifici ordenat per classes: 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor i 6 IfcStairFlight. La classe és el que permet filtrar, comptar i comprovar."],
    guid: ["Dos objectes amb el mateix GlobalId", "Dues taules porten el mateix identificador. Un comentari BCF que citi aquest GlobalId apunta a totes dues i es pot obrir a l’equivocada."],
    revisions: ["GlobalId estables i regenerats entre revisions", "Mentre els identificadors es mantenen, cada finestra de la revisió 2 es reconeix a la 3. Si l’exportació els regenera, es tallen tots els vincles i tot sembla nou."],
    coords: ["Com col·loca un model IFC la conversió a mapa", "El model s’exporta al 0, 0, 0 i queda fora de la seva parcel·la. IfcMapConversion el porta al punt topogràfic, aquí E 292082,40, N 5630531,30."],
    severity: ["Molts avisos lleus davant d’un error estructural", "Finestres i portes amb avisos deixen un model utilitzable. Una sola planta que perd el seu lloc a l’estructura fa que el fitxer no es pugui enviar."],
    lighten: ["Un IFC més lleuger: treu el que ningú ha demanat", "Surten del model 144 mobles i 49 portes. Es queden l’estructura i l’envolupant, i qui el rep obre un fitxer més lleuger."],
    wallpset: ["El que sap un fitxer IFC d’un sol mur", "Un mur exterior surt de l’edifici amb les seves propietats. IsExternal i LoadBearing venen del seu tipus; FireRating no hi és."],
  },
  stills: {
    'ifc-export-missing-walls': ["Edifici d’oficines amb les plantes separades; falten els murs de la planta 01 i una etiqueta diu IfcWall", "Els 21 murs d’una planta s’han perdut en l’exportació. Si no comptes per classe, és fàcil no veure-ho."],
    'ifc-model-far-from-plot': ["Edifici d’oficines lluny del contorn verd que marca la seva parcel·la", "El model és sencer, però es va escriure amb l’origen equivocat: queda lluny de la parcel·la que li toca."],
    'ifc-storey-building-element-proxy': ["Última planta d’un edifici d’oficines en gris llis amb l’etiqueta IfcBuildingElementProxy", "La geometria hi és, la classe no: com a IfcBuildingElementProxy, aquesta planta cau dels amidaments i de les regles."],
    'ifc-structural-error-storey': ["Una planta en vermell desplaçada fora d’un edifici d’oficines, amb l’etiqueta IfcRelAggregates", "Una relació IfcRelAggregates trencada deixa una planta sencera fora de l’edifici. Aquest únic error pesa més que cent noms buits."],
    'ifc-duplicate-globalid-two-desks': ["Planta baixa amb dues taules aixecades sota el mateix GlobalId i un comentari BCF taronja unit a totes dues", "Un GlobalId en dues taules: el comentari no pot saber sobre quina es va escriure."],
    'ifc-spatial-structure-four-storeys': ["Edifici d’oficines separat en quatre plantes amb etiquetes de Planta 00 a Planta 03", "L’estructura espacial d’un fitxer IFC: cada element pertany a una planta i les plantes pengen de l’edifici."],
    'ifc-desks-in-wrong-storey': ["Mobles en vermell a la planta 01 d’un edifici d’oficines i la planta 02 buida", "Els 36 mobles es van modelar per a la planta 02, però estan assignats a la 01. Els amidaments de les dues plantes surten malament."],
    'ifc-wall-property-set-fire-rating-missing': ["Mur exterior davant d’un edifici amb una fitxa: IsExternal TRUE, LoadBearing TRUE, FireRating falta", "Dos valors arriben al mur a través del seu tipus. La resistència al foc no és ni al mur ni al tipus, així que la comprovació d’incendis no té què llegir."],
    'ifc-revisions-stable-globalids': ["Dues revisions d’un edifici d’oficines unides per línies verdes de finestra a finestra", "Amb GlobalId estables, cada finestra es reconeix a la revisió següent: els comentaris i les comparacions es mantenen."],
    'ifc-revisions-changed-globalids': ["Dues revisions d’un edifici d’oficines amb les línies entre finestres en vermell i tallades", "Amb GlobalId nous no es reconeix res: la comparació ho dona tot per esborrat i tot per afegit."],
    'ifc-classes-sorted-office-building': ["Edifici d’oficines separat en sis grups: finestres, murs, mobles, forjats, portes i trams d’escala, cadascun amb el seu nombre", "537 elements ordenats per classe IFC. Aquesta és l’estructura que llegeixen un filtre, un amidament o un script."],
    'ifc-export-structure-only-lighter': ["Edifici d’oficines separat per plantes, sense mobles ni portes, reduït a estructura i envolupant", "El que queda en treure 144 mobles i 49 portes: suficient per coordinar l’estructura i amb molts menys objectes per carregar."],
    'ifc-health-score-small-warnings': ["Edifici d’oficines amb finestres i portes en ambre a les quatre plantes", "En ambre, els elements amb avisos lleus, com un nom buit. Baixen la puntuació, però el model encara serveix."],
  },
  ads: {
    'ad-health': ["Health Score: què cal arreglar primer", "Una nota per a la salut del model i les regles que hi ha darrere."],
    'ad-clash': ["Detecció de col·lisions entre models", "Conflictes entre disciplines, agrupats i a punt per assignar."],
    'ad-bcf': ["De col·lisions a BCF en un clic", "Incidències en BCF, cadascuna amb la vista que la mostra."],
    'ad-ids': ["Comprovació IDS al navegador", "Comprova el model amb l’IDS del client al navegador."],
    'ad-mep': ["Cada conducte i canonada, al navegador", "Models d’instal·lacions revisats: sistemes i tipus que falten."],
    'ad-bridge': ["Un pont de 31 km, al navegador", "Models d’infraestructura en IFC 4.3, revisats com els d’edificació."],
    'ad-files': ["Deixa anar un ZIP i tindràs un CDE endreçat", "Deixa anar un ZIP i obtén carpetes, previsualitzacions i assignacions."],
    'ad-roles': ["Places gratuïtes per a revisors", "Rols a partir de plantilles, en paraules clares."],
    'ad-tender': ["Clàusules del plec, comprovades al model", "Cada requisit de la licitació amb el seu origen i la seva evidència."],
    'ad-brand': ["La teva marca a cada informe", "El teu logo i els teus colors a cada informe."],
  },
})
