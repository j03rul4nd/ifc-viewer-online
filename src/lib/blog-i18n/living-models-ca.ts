import type { BlogPost } from '../blog-posts'
import { buildLivingModelPosts, type LivingModelsText } from '../blog-living-models-en'

const CA: LivingModelsText = {
  lang: 'ca',
  category: 'Bessons digitals',
  posts: [
    {
      title: 'Model BIM d’un túnel: ventiladors, llums i sensors en marxa',
      seoTitle: 'Túnel en BIM: ventilació, llum i sensors',
      seoDescription: 'Sis fitxers IFC d’un túnel que treballen junts: els sensors noten l’aire dolent i els ventiladors arrenquen. Obre’l al navegador.',
      excerpt: 'Un túnel de carretera és una màquina. En vam separar un en sis fitxers IFC, vam unir els sensors als ventiladors i vam deixar passar un dia simulat, de la cua del matí al fum a l’apartador.',
      heroAlt: 'Interior d’un túnel de carretera en IFC, amb ventiladors blaus en marxa sota la volta, llums, senyals i un sensor amb la seva lectura',
      keywords: ['túnel BIM', 'model BIM de túnel', 'ventilació de túnels', 'ventilació longitudinal túnel', 'ventiladors de raig túnel', 'bessó digital túnel', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: 'Pot un fitxer IFC guardar lectures de sensors?', a: 'En pot guardar l’historial. Les lectures en viu és millor tenir-les fora i unir-les al sensor pel seu GlobalId. El fitxer diu quin sensor és i on és; la font diu què marca ara.' },
        { q: 'Quina classe IFC té un ventilador de túnel?', a: 'IfcFan. Al nostre fitxer és del tipus TUBEAXIAL, i el conjunt de propietats Pset_FanTypeCommon en guarda el cabal, la velocitat i la potència.' },
        { q: 'Un fitxer per a tot el túnel o un per especialitat?', a: 'Un per especialitat, tots amb la mateixa conversió cartogràfica. Cada equip respon del seu fitxer i tots encaixen quan els obres junts.' },
        { q: 'Els valors són d’un túnel real?', a: 'No. El túnel, el trànsit, els límits i les càrregues són inventats. El traçat de la carretera i la muntanya són reals.' },
      ],
      refNotes: ['La relació que uneix dos ports: aquí, un sensor amb el seu controlador i el controlador amb un ventilador.', 'La classe per al registre de com ha funcionat alguna cosa al llarg del temps, mesurat o simulat.', 'El traçat de la carretera i el seu entorn, dels seus col·laboradors (ODbL).'],
      intro: [
        'Un túnel de carretera és una màquina. Quan l’aire empitjora, els sensors avisen un controlador, el controlador engega els ventiladors i els ventiladors empenyen l’aire cap a fora. Gairebé tots els models de túnels només ensenyen les parets.',
        'Aquest ensenya la màquina. Estructura, calçada, electricitat, ventilació, seguretat i drenatge són sis fitxers IFC, i un dia simulat els recorre en quatre minuts.',
      ],
      open: ['Pots ', 'obrir el túnel en marxa', ' al navegador, sense compte. El dia és simulat i el túnel, inventat; la muntanya que l’envolta és real.'],
      takeaways: [
        'Cada valor pertany a un objecte: la lectura al seu sensor, la marxa al seu ventilador, la càrrega al transformador.',
        'L’IFC diu què està connectat amb què. El valor en viu es queda fora i s’uneix pel GlobalId.',
        'Els 136 llums del túnel junts gasten menys de la meitat que un sol ventilador.',
        'Pots posar les teves lectures al teu model de la mateixa manera.',
      ],
      parts: [
        {
          h: 'Sis fitxers, un túnel',
          p: ['Ningú no lliura un túnel d’una peça. Cada especialitat lliura el seu fitxer, i la màquina només funciona si tots coincideixen. Els nostres són 340 metres del mateix tub, amb la mateixa conversió cartogràfica.'],
          table: {
            headers: ['Fitxer', 'Què conté', 'Elements'],
            rows: [
              ['Estructura', 'Revestiment, front de la boca, portes, baranes i perns dels panells', '91'],
              ['Calçada', 'Ferm, vorades, marques i senyals', '94'],
              ['Electricitat', '184 llums, 9 quadres, un transformador, safates i tubs', '471'],
              ['Ventilació', '10 ventiladors, 16 sensors, 4 comportes de fum, un conducte i un controlador', '52'],
              ['Seguretat', 'Xarxa d’incendis, hidrants, senyals de carril, càmeres i punts d’emergència', '128'],
              ['Drenatge', 'Embornals, pous i canonades', '71'],
            ],
          },
        },
        {
          h: 'L’aire: qui ho nota i qui actua',
          p: [
            'A la paret hi ha quatre grups de sensors. Cada grup mesura monòxid de carboni, diòxid de nitrogen, visibilitat i velocitat de l’aire. El trànsit va embrutant l’aire a mesura que entra, així que l’últim grup marca més que el primer.',
            ['Al fitxer no són caixes soltes. Cada sensor té un port ', 'unit a un port del controlador', ', i el controlador està unit als deu ventiladors i a les quatre comportes. Trenta senyals en total. Si selecciones un ventilador, pots saber qui li dona ordres.'],
          ],
        },
        {
          h: 'Una cua a les vuit del matí',
          p: ['Aquesta és la part que cal mirar. El rellotge comença a mitjanit i cada hora dura deu segons.'],
          steps: [
            { title: 'El trànsit es frena', body: 'Poc abans de les vuit els cotxes avancen a pas de persona. Els senyals de carril es posen ambre. Un cotxe lent passa més temps al tub i embruta més l’aire.' },
            { title: 'Els sensors pugen, un darrere l’altre', body: 'El de la boca continua verd. Més endins passen a ambre, i el més profund, a vermell. La lectura flota al costat de cadascun.' },
            { title: 'Els ventiladors responen per esglaons', body: 'Primer quatre, després sis, i tots deu quan no n’hi ha prou. En marxa es veuen blaus, i amb ells puja la velocitat de l’aire.' },
            { title: 'El controlador espera', body: 'Quan l’aire es neteja, els ventiladors no paren de seguida. Si ho fessin, s’estarien tot el matí arrencant i parant.' },
          ],
        },
        {
          h: 'On va l’energia',
          p: [
            'El transformador carrega la suma de tota la resta, així que la pots comprovar. Al fitxer, un llum del túnel gasta 60 watts i n’hi ha 136: 8,2 quilowatts amb tots al màxim. Un ventilador gasta 22 quilowatts i n’hi ha deu: 220.',
            'Per això no són els llums els que decideixen la mida del transformador. Són els ventiladors, en els pocs moments del dia en què corren tots. Una llista d’equips et diria el mateix, però aquí ho veus passar.',
            'Els llums tenen el seu propi dia. A prop de la boca segueixen la llum de fora, perquè la vista s’acostumi a la foscor. Més endins no cal.',
          ],
        },
        {
          h: 'Dos quarts de tres: fum a l’apartador',
          p: ['Una furgoneta s’atura amb fum al motor. Ara quatre fitxers han de coincidir en el mateix moment.'],
          list: [
            'Ventilació: corren els deu ventiladors i s’obren les comportes sobre l’apartador.',
            'Seguretat: es tanquen els carrils i s’encenen en verd els rètols dels punts d’emergència.',
            'Electricitat: tots els llums passen al màxim, sigui l’hora que sigui.',
            'Estructura: les portes són on diuen els rètols. Val la pena comprovar-ho abans que ningú ho construeixi.',
          ],
          after: 'És un esquema de la idea, no un estudi d’incendis. Ensenya quins objectes han de reaccionar, no si el fum marxaria.',
        },
        {
          h: 'Quin objecte guarda cada valor',
          p: ['Els conjunts de propietats són els de l’estàndard, així que un altre programa també els pot llegir.'],
          table: {
            headers: ['Objecte', 'Classe', 'Fix, al fitxer', 'Canvia durant el dia'],
            rows: [
              ['Ventilador', 'IfcFan', 'Cabal, velocitat i potència', 'En marxa o aturat'],
              ['Sensors d’aire', 'IfcSensor', 'Què mesura i on és', 'La lectura'],
              ['Controlador', 'IfcController', 'Els seus tres límits, inventats', 'Nivell de 0 a 3'],
              ['Comporta de fum', 'IfcDamper', 'Quan s’obre', 'Oberta o tancada'],
              ['Llum', 'IfcLightFixture', 'Watts', 'Part de la llum màxima'],
              ['Transformador', 'IfcTransformer', 'Tensions i potència, 400 kVA', 'Càrrega'],
            ],
          },
          after: ['L’estàndard té també una classe per al ', 'registre d’un funcionament al llarg del temps', '. El nostre visor encara no la llegeix, així que els valors que canvien arriben de fora del fitxer.'],
        },
        {
          h: 'Fes-ho amb els teus sensors',
          p: ['Calen una font, una regla i un element. Per a això el visor no envia el teu model enlloc.'],
          steps: [
            { title: 'Obre el teu IFC', body: 'Els teus sensors haurien de tenir classe i nom. Si tots són IfcBuildingElementProxy, també els pots triar a mà.' },
            { title: 'Afegeix la font', body: 'Una adreça que respongui amb les teves lectures en JSON o CSV, o un servidor MQTT. Indica cada quant s’ha de preguntar.' },
            { title: 'Uneix una lectura a un element', body: 'Tria el dispositiu a la font i l’element al model.' },
            { title: 'Escriu la regla', body: 'Per exemple: per sobre d’aquest valor, ambre. Des d’aleshores el color canvia sol, i la lectura pot flotar al costat de l’element.' },
          ],
        },
      ],
      shots: [
        { alt: 'Interior del túnel IFC de nit, amb llums a la volta i els sensors en verd', caption: 'Mitjanit al túnel. Poc trànsit, aire bo i la llum baixa. Valors simulats.' },
        { alt: 'Sensors a la paret del túnel amb la lectura al costat: 14 ppm en verd prop de la boca i 26 ppm en ambre més endins', caption: 'Els sensors durant la cua, cadascun amb la seva lectura. Valors simulats en equips inventats.' },
        { alt: 'Ventiladors blaus sota la volta del túnel IFC mentre els senyals de carril ambre avisen de trànsit lent', caption: 'Els ventiladors en marxa es veuen blaus. Valors simulats.' },
        { alt: 'Transformador i quadres del túnel IFC a la seva sala al costat del tub, amb la càrrega flotant a sobre', caption: 'La sala del transformador. La càrrega és la suma de llums, ventiladors i la resta. Valors simulats.' },
        { alt: 'Apartador del túnel IFC amb les comportes de fum obertes en ambre i els rètols d’emergència en verd', caption: 'Fum a l’apartador: comportes obertes, carrils tancats i rètols encesos. Un esquema de la idea, no un estudi d’incendis.' },
      ],
      honest: { title: 'Un túnel inventat i un dia inventat', text: 'Sota aquest port hi ha un túnel, i no és aquest. El nostre el vam dibuixar amb mides habituals i ens vam inventar el trànsit, els límits i les càrregues. No facis servir cap d’aquests números en un projecte.' },
      limitsH: 'El que no fa',
      limits: [
        'No és un estudi de ventilació. L’aire és una suma senzilla per a quatre trams del tub.',
        'Els ventiladors canvien de color, però no giren.',
        'El visor ensenya lectures. No envia ordres a cap equip.',
      ],
      toolWhy: 'Obre el teu túnel, o un dels seus fitxers. Gratis i sense pujar res.',
    },
    {
      title: 'Trens en viu dins d’una estació IFC: Tòquio sota el carrer',
      seoTitle: 'Estació en BIM amb trens de Tòquio en viu',
      seoDescription: 'Una estació IFC sota un carrer de Tòquio, amb trens que segueixen els reals. Mira què és en viu, què es calcula i com reaccionen les andanes.',
      excerpt: 'Vam obrir un carrer de Shinjuku i hi vam posar a sota una estació IFC. Els trens de les andanes segueixen els reals, amb dades obertes, i el paviment i les pantalles reaccionen quan n’arriba un.',
      heroAlt: 'Carrer de Shinjuku obert per ensenyar un model IFC d’una estació, amb un tren a l’andana i torres a sobre',
      keywords: ['BIM ferroviari', 'model BIM estació', 'bessó digital ferroviari', 'mapa metro Tòquio 3D', 'trens Tòquio temps real', 'mapa de trens en viu', 'estació IFC', 'ODPT'],
      faqs: [
        { q: 'Els trens són exactament on els veig?', a: 'No al metre. La font diu a quina estació és un tren, o entre quines dues. El visor calcula el moviment del tram, amb el tren accelerant i frenant com ho fan els trens.' },
        { q: 'Per què és buida l’estació?', a: 'Potser és de nit a Tòquio, quan el metro tanca. Prem el botó que reprodueix el matí gravat. El rètol dirà llavors que és una gravació, i de quin dia.' },
        { q: 'Necessito una clau per a les dades?', a: 'Per a aquesta font de Toei, no. Altres operadors del Japó demanen registrar-se abans.' },
        { q: 'És l’estació real?', a: 'El lloc, les vies i les andanes surten del mapa. Les sales i les fondàries són valors habituals, dibuixats per nosaltres. No és un aixecament.' },
      ],
      refNotes: ['A quina estació és cada tren, o entre quines dues. CC BY 4.0.', 'Carrers, vies, andanes i edificis, dels seus col·laboradors (ODbL).'],
      intro: [
        'Els trens d’aquesta estació segueixen els reals. Toei publica on és cada tren del seu metro, i el visor el mou per l’andana del nostre model IFC.',
        'A sobre hi ha un carrer de Shinjuku, al peu de les torres del Govern Metropolità. El vam obrir perquè hi puguis mirar a dins.',
      ],
      open: ['Pots ', 'obrir l’estació i esperar un tren', '. Funciona al navegador, sense compte.'],
      takeaways: [
        'Una línia de dades obertes n’hi ha prou per moure un tren per dins d’un edifici.',
        'La font dona una estació o un tram. El moviment entremig es calcula, i ho diem.',
        'El paviment i les pantalles són objectes IFC, així que una regla pot fer que reaccionin a un tren.',
        'Quan Tòquio dorm pots veure un matí gravat, amb la data a la pantalla.',
      ],
      parts: [
        {
          h: 'Una estació és un edifici sota un carrer',
          p: [
            'A gairebé tots els mapes, una estació de metro és un punt amb un nom. Aquí són quatre nivells: el carrer, els passadissos, el vestíbul i les andanes. El model té uns 1.300 objectes, dels torns als ascensors.',
            'El terra s’obre només on hi ha l’estació, així que mai no perds de vista el carrer. Això és el que serveix a qui projecta sota terra: veus el que tens a sobre.',
          ],
        },
        {
          h: 'Què és en viu i què es calcula',
          p: [['Cada 30 segons el visor pregunta a ', 'la font oberta de Toei', '. A la pantalla s’ajunten dades de tipus diferents, i no totes són igual de segures.']],
          table: {
            headers: ['El que veus', 'D’on surt'],
            rows: [
              ['Quins trens circulen, per quina línia i en quin sentit', 'En viu, de la font'],
              ['Quin retard porta un tren', 'En viu, de la font'],
              ['A quina estació és, o entre quines dues', 'En viu, de la font'],
              ['El seu punt a la via entre dues estacions', 'El calcula el visor'],
              ['L’andana que fa servir', 'Es dedueix del sentit i de les vies del mapa'],
              ['La fondària de les vies i la forma de les sales', 'Valor de demostració, habitual'],
            ],
          },
        },
        {
          h: 'L’estació respon',
          p: ['Veure passar un tren és agradable. Comença a ser útil quan l’edifici se n’assabenta. Per això vam unir el paviment tàctil i les pantalles de sortides de cada andana amb la via del costat.'],
          list: [
            'Taronja: ve un tren a aquesta andana.',
            'Verd: hi ha un tren aturat aquí.',
            'Sense color: la via és lliure.',
          ],
          after: 'En un projecte teu podria ser l’ascensor que serveix aquella andana, la ventilació del vestíbul o el torn de neteja. La regla és la mateixa.',
        },
        {
          h: 'Quan Tòquio dorm',
          p: ['El metro tanca de nit, i una estació buida no explica res. Per això vam gravar un matí, el del dilluns 28 de desembre de 2026, i el pots veure quan vulguis. Conserva la seva hora i la seva data, i el rètol diu Gravat. Mai no es fa passar per directe.'],
        },
        {
          h: 'Fes-ho amb la teva estació',
          p: [['Aquest article no explica la font de dades. Per a això, llegeix ', 'com vam connectar les dades de transport de Tòquio', '. Amb el teu propi model són quatre passos:']],
          steps: [
            { title: 'Posa l’estació al seu lloc', body: 'Amb la seva conversió cartogràfica, o a mà. Les vies del mapa haurien de passar al costat de les teves andanes.' },
            { title: 'Activa els trens', body: 'Tria una font en viu si n’hi ha per a la teva ciutat. Si no n’hi ha, circulen trens simulats per les vies del mapa, i el rètol ho diu.' },
            { title: 'Dona l’alçada als carrils', body: 'Un mapa no sap a quina fondària és una via. El teu model, sí.' },
            { title: 'Uneix una andana amb la seva via', body: 'Tria els elements que han de reaccionar i el color de cada estat.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku des de l’aire, amb el terra obert sobre una estació IFC i les torres al voltant', caption: 'L’estació sota el seu carrer. El lloc i els contorns surten del mapa; les sales i les fondàries són valors habituals.' },
        { alt: 'Andana de l’estació IFC amb un tren de metro aturat al costat', caption: 'A l’andana. El tren segueix un de real; l’estació és el nostre model.' },
        { alt: 'Paviment tàctil i pantalles de sortides de l’andana IFC en taronja mentre s’acosta un tren', caption: 'Taronja: ve un tren a aquesta andana.' },
        { alt: 'La mateixa andana amb el paviment i les pantalles en verd i un tren aturat', caption: 'Verd: el tren és aquí.' },
        { alt: 'La mateixa estació durant el matí gravat, amb el rètol que ho diu', caption: 'El matí gravat del 28 de desembre de 2026, amb el seu rètol.' },
      ],
      honest: { title: 'Dades obertes, model nostre', text: 'Toei i ODPT publiquen les dades dels trens i no tenen res a veure amb aquesta pàgina. L’estació és una demostració que vam dibuixar sobre vies del mapa. No la facis servir per orientar-te ni per agafar un tren.' },
      limitsH: 'El que no fa',
      limits: [
        'No és un horari. Per al teu viatge, fes servir el servei del mateix operador.',
        'Només ensenya els trens que publica Toei. A Shinjuku també hi circulen altres companyies.',
        'No diu quanta gent porta cada tren. La font que fem servir no ho dona.',
      ],
      toolWhy: 'Obre l’IFC de la teva estació o del teu edifici. Gratis i sense pujar res.',
    },
  ],
}

export const LIVING_MODEL_POSTS_CA: BlogPost[] = buildLivingModelPosts(CA)
