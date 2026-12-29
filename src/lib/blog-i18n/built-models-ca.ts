import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const CA: BuiltModelsText = {
  lang: 'ca',
  category: 'Eines i comparatives',
  posts: [
    {
      title: 'Model BIM d’un pont: una passera a Kyoto per obrir i desmuntar',
      seoTitle: 'Model BIM d’un pont en IFC per descarregar',
      seoDescription: 'Una passera completa en IFC 4.3: pilons, recolzaments, bigues, tauler i baranes. Obre-la sobre el riu Kamo al navegador, desmunta-la i descarrega-la.',
      excerpt: 'Kyoto va anunciar una passera aquí i després va dir que no. En vam dibuixar una altra, inventada, per veure dues coses: com s’ordena un pont en IFC i què li fa un pont a una vista.',
      heroAlt: 'Model IFC d’una passera d’acer sobre el riu Kamo a Kyoto, amb els turons al darrere i teulades al davant',
      keywords: ['model bim pont', 'ponts bim', 'pont ifc', 'ifc 4.3 pont', 'fitxer ifc d’exemple', 'IfcBridge', 'IfcBridgePart', 'passera 3d', 'bim infraestructures'],
      faqs: [
        { q: 'Quina versió d’IFC necessito per a un pont?', a: 'IFC 4.3. Té IfcBridge i les seves parts. Els fitxers en IFC2x3 o IFC4 solen guardar un pont com a edifici o com a objectes genèrics.' },
        { q: 'En què es diferencien IfcBridge i IfcBridgePart?', a: 'IfcBridge és l’obra sencera. IfcBridgePart la divideix: fonaments, estreps, piles, superestructura i tauler. Les bigues, lloses i baranes pertanyen a una part.' },
        { q: 'On descarrego un pont IFC d’exemple?', a: 'Aquí: obre l’escena i descarrega el fitxer, d’uns 4 MB. buildingSMART també publica ponts d’exemple a GitHub.' },
        { q: 'És el pont que Kyoto volia fer als anys noranta?', a: 'No. És un pont inventat en un lloc públic, i no copia aquell disseny.' },
      ],
      refNotes: ['Com la ciutat va anunciar aquí una passera el 1996 i la va retirar el 1998.', 'Els noms que pot tenir una part d’un pont: estrep, tauler, fonament, pila, superestructura i altres.', 'Riu, camins, carrers i edificis, dels seus col·laboradors (ODbL).'],
      intro: [
        'Un model de pont en IFC és un IfcBridge dividit en parts: fonaments, estreps, piles, superestructura i tauler. Cada part conté les seves bigues, recolzaments, lloses i baranes.',
        'Aquí en tens un de complet, sobre el riu Kamo a Kyoto. És inventat. El riu, els carrers i les cases del voltant surten del mapa.',
      ],
      open: ['Pots ', 'obrir la passera sobre el riu', ' al navegador, sense compte, i descarregar el fitxer.'],
      takeaways: [
        'Un pont no té plantes. El seu arbre va per parts, dels fonaments al tauler.',
        'Més de la meitat del formigó és als fonaments, on ningú no el veurà.',
        'El fitxer respon a les preguntes de quantitat. El mapa, a les del lloc.',
        'El que ningú no ha calculat també és escrit al fitxer.',
      ],
      parts: [
        {
          h: 'El pont al qual Kyoto va dir que no',
          p: [
            ['El 1996 l’alcalde de Kyoto va anunciar una passera en aquest lloc, inspirada en el Pont des Arts de París. Molta gent s’hi va oposar: a la còpia, a perdre la vista dels turons, a omplir més els carrerons. El pla ', 'es va retirar el 1998', '.'],
            'No prenem partit, i el nostre pont no és aquell disseny. Però la pregunta és bona. Què li faria un pont a aquesta vista? Un plànol en paper blanc no pot respondre-hi. Un model posat al seu lloc almenys l’ensenya, i per a això hi ha la imatge de dalt: mou la vora.',
          ],
        },
        {
          h: 'Com s’ordena un pont en IFC',
          p: [['Un edifici va per plantes. Un pont va per parts, i IFC 4.3 ', 'té una llista de noms per a elles', '. El nostre en fa servir cinc tipus en set parts:']],
          table: {
            headers: ['Part', 'Què conté', 'Elements'],
            rows: [
              ['Fonaments', '20 pilons perforats, 4 enceps i les seves armadures', '64'],
              ['Dos estreps', 'Murs de pedra, escales, rampes plegades, baranes i 2 recolzaments cadascun', '44'],
              ['Dues piles', 'Fust, capçal i 2 recolzaments cadascuna', '8'],
              ['Superestructura', 'Dues bigues d’acer per trams, travessers, mènsules i unions cargolades', '157'],
              ['Tauler', 'Taulons, baranes, llums, bancs i juntes de dilatació', '150'],
            ],
          },
          after: 'Són 423 elements. Fes clic en qualsevol i l’arbre s’obre per la seva part, així sempre saps on ets.',
        },
        {
          h: 'Del piló al passamà',
          p: [
            'Segueix el pes d’una persona cap avall. Taulons, un travesser d’acer, una biga, un recolzament de goma, la pila, l’encep, els pilons, el terreny. Cada pas és un objecte amb la seva pròpia classe, i pots fer clic en tots.',
            'Fixa’t en dues coses. La biga guanya cantell sobre les piles, de 0,65 a 1,15 metres, perquè és allà on més treballa. I mai no toca la pedra: descansa en vuit recolzaments, quatre fileres de dos, perquè l’acer pugui créixer a l’estiu.',
          ],
        },
        {
          h: 'Què expliquen les quantitats',
          p: ['El fitxer porta les seves pròpies quantitats, així que ningú no ha de mesurar el model a mà:'],
          table: {
            headers: ['Pregunta', 'Resposta al fitxer'],
            rows: [
              ['Longitud i com es reparteix', '68 m: 18 + 32 + 18'],
              ['Acer de l’estructura', '61,3 tones'],
              ['Formigó', '582,5 m³'],
              ['Pilons, tots junts', '252 m'],
              ['Superfície del tauler', '265 m²'],
              ['Pendent del tauler i de les rampes', '1:20 i 1:12'],
            ],
          },
          after: 'Mira el formigó. En un pont que sembla tan lleuger, 332 d’aquests metres cúbics són pilons i enceps, sota terra, on cap imatge de projecte no els ensenya.',
        },
        {
          h: 'Què només t’explica el mapa',
          p: ['Res d’això no és al fitxer IFC. Apareix quan el pont és al seu lloc:'],
          list: [
            'L’extrem oest arriba a un parc petit, a uns passos de Pontochō. Aquell carreró és estret, i hi passaria més gent.',
            'L’extrem est arriba al costat d’un carrer amb un tren i un canal a sota. El mapa sap per on passen, no a quina fondària. Els nostres pilons es queden al costat del riu.',
            'El camí del riu continua per sota del pont, així que algú el mirarà des de baix. La part inferior també és una façana.',
          ],
        },
        {
          h: 'Revisa el fitxer del teu pont',
          p: [['Si el teu pont ve d’un altre programa, mira primer aquestes sis coses. El que va canviar a l’estàndard és a la ', 'nostra guia d’IFC 4.3', '.']],
          steps: [
            { title: 'La versió', body: 'IFC4X3 a la capçalera. En versions anteriors no existeix IfcBridge.' },
            { title: 'Les parts', body: 'IfcBridgePart amb el seu tipus: PIER, DECK i la resta. Una sola part anomenada «Pont» amb tot a dins no ajuda ningú.' },
            { title: 'Classes de debò', body: 'Els recolzaments com a IfcBearing i els pilons com a IfcPile. Si tot és IfcBuildingElementProxy, no es pot demanar cap quantitat per classe.' },
            { title: 'Quantitats', body: 'Longituds, volums i pesos al fitxer, no només en un full a part.' },
            { title: 'El lloc', body: 'Una conversió cartogràfica amb el codi correcte. Per a Kyoto és EPSG:6674. Obre el fitxer al mapa i mira els dos extrems.' },
            { title: 'El que falta', body: 'Digues què no s’ha calculat ni aixecat. El nostre té un conjunt de propietats només per a això.' },
          ],
        },
      ],
      shots: [
        { alt: 'El riu Kamo amb la passera d’acer inventada de riba a riba', caption: 'Arrossega la vora: el riu com és avui i amb el nostre pont inventat.', before: { alt: 'El riu Kamo entre Sanjō i Shijō, sense pont', labels: ['Avui', 'Amb el pont'] } },
        { alt: 'Passera IFC amb un color per part: pilons en marró, estreps en groc, piles en verd, bigues en vermell i tauler en blau, sobre un bloc de terreny', caption: 'El mateix fitxer, amb un color per a cada tipus de part. En marró, els fonaments, sota terra.' },
        { alt: 'Secció del terreny en una pila de la passera: pilons, encep, fust, recolzament, biga, tauler i barana', caption: 'Secció a la pila oest. Les cotes del terreny surten del relleu; la longitud dels pilons és suposada.' },
        { alt: 'La passera IFC sola, de perfil, amb els seus pilons, piles, estreps i fanals', caption: 'El pont sencer de perfil, sense res al voltant.' },
        { alt: 'La passera des del camí al costat del riu Kamo, a l’alçada dels ulls, amb arbres a la riba', caption: 'Des del camí del riu, a l’alçada d’una persona. Aquesta és la vista per la qual es va discutir.' },
      ],
      honest: { title: 'Un model per mirar, no un projecte', text: 'Ningú no va calcular càrregues, vibracions, crescudes ni soscavació, i no hi va haver estudi del terreny. Tampoc no vam revisar les normes japoneses. El fitxer ho diu al seu propi conjunt de propietats. No hi construeixis res.' },
      limitsH: 'El que no fa',
      limits: [
        'No té alineació. El nostre visor llista IfcAlignment però no el dibuixa, així que les formes són sòlids normals.',
        'No diu si el pont seria una bona idea. Només ensenya què es veuria.',
        'La fondària del tren i del canal no és al mapa, així que el model no pot comprovar-ne la distància.',
      ],
      toolWhy: 'Obre el teu propi pont, en IFC 4.3 o anterior. Gratis i sense pujar res.',
    },
    {
      title: 'Reforma en IFC: què es queda, què s’enderroca i què és nou, en 3D',
      seoTitle: 'Plànol d’enderroc i obra nova en IFC i 3D',
      seoDescription: 'Un sol fitxer IFC amb el que es queda, el que s’enderroca i el que és nou. Mira en 3D la reforma d’un pis de Barcelona, dins del seu edifici, i descarrega’l.',
      excerpt: 'Un pis de Ciutat Vella abans, durant i després de la reforma, en un sol fitxer IFC. I una finca on els trasters es converteixen en ascensor.',
      heroAlt: 'Pis de Ciutat Vella de Barcelona vist des de dalt després de la reforma, amb terres hidràulics, les plantes superiors retirades i les finques veïnes al voltant',
      keywords: ['plànol enderroc', 'enderroc i obra nova', 'reforma pis barcelona', 'ifc reforma', 'ascensor en edifici existent', 'fases revit enderroc', 'ifc estat existent nou', 'bim rehabilitació', 'planta enderroc'],
      faqs: [
        { q: 'Com marca l’IFC un mur que s’ha d’enderrocar?', a: 'Amb la propietat Status, al conjunt comú de l’element: Pset_WallCommon en els murs. El valor és DEMOLISH. Els altres són EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN i UNSET.' },
        { q: 'Pot un sol IFC portar l’abans i el després?', a: 'Sí. Tot és al fitxer, cada element amb el seu estat, i el visor mostra o amaga el que toca en cada moment.' },
        { q: 'Quins colors faig servir per a l’enderroc i l’obra nova?', a: 'Depèn del país. Groc per al que es treu i vermell per al que és nou és habitual a Itàlia, Alemanya i Àustria. Consulta la norma del lloc on presentis el plànol.' },
        { q: 'Les habitacions també tenen estat?', a: 'No en el conjunt estàndard. Vam dibuixar les habitacions velles i les noves com a espais diferents i les vam marcar en un conjunt de propietats nostre.' },
      ],
      refNotes: ['Els valors que pot tenir un element segons l’estàndard: enderrocar, existent, nou, temporal i altres.', 'Revit exporta una fase del projecte, l’última si no es diu res més.', 'Carrers i edificis al voltant del pis i de la finca, dels seus col·laboradors (ODbL).'],
      intro: [
        'Un fitxer IFC pot dir de cada mur si es queda, s’enderroca o és nou. La propietat es diu Status i els seus valors són EXISTING, DEMOLISH i NEW.',
        'Aquí tens un pis de Ciutat Vella de Barcelona amb tot això en un sol fitxer, dins del seu edifici i amb les plantes de dalt retirades. El pis és inventat. El carrer i les finques veïnes surten del mapa.',
      ],
      open: ['Pots ', 'obrir l’obra del pis', ' al navegador i descarregar el fitxer, sense compte.'],
      takeaways: [
        'Una propietat, Status, separa l’existent, l’enderrocat, el nou i el temporal.',
        'El fitxer conserva els murs que es treuen, així que pots mesurar l’enderroc.',
        'Els puntals també són objectes: arriben i se’n van.',
        'Si et falten els murs enderrocats, mira primer l’exportació.',
      ],
      parts: [
        {
          h: 'Quatre estats, un fitxer',
          p: [['L’estàndard té ', 'una llista curta de valors', ' per al que li passa a un element. Al nostre pis, tot el que té un paper a l’obra en porta un:']],
          table: {
            headers: ['Status', 'Què és aquí', 'Objectes'],
            rows: [
              ['EXISTING', 'Murs de càrrega, bigues, balcons, porta d’entrada', '55'],
              ['DEMOLISH', '7 envans, 2 obertures al mur de càrrega, 7 portes, 5 finestres, terres, cuina i bany', '43'],
              ['NEW', '5 envans, una obertura tapiada, una biga d’acer, 4 portes, 5 finestres, terres, làmpades, bany', '42'],
              ['TEMPORARY', '6 puntals d’acer i 4 taulons, mentre s’obre el mur de càrrega', '10'],
            ],
          },
          after: 'A la imatge, el groc se’n va, el vermell és nou, el blau és temporal i el gris es queda. Aquests colors són nostres. Les normes dels plànols canvien d’un país a un altre; els valors del fitxer, no.',
        },
        {
          h: 'Per a què serveix la reforma',
          p: [
            'Abans, el pis té nou estances i tres no tenen finestra: una alcova, el menjador i un dormitori. Juntes sumen 30 metres quadrats on mai no entra la llum del dia.',
            'Després en té set. La sala i la cuina són un sol espai de 32 metres quadrats que arriba als balcons. El que era fosc ara forma part de la sala o d’un dormitori, o és un vestidor i un pas. Es pot llegir en una taula, però posar-se al mig de la sala nova és més ràpid.',
          ],
        },
        {
          h: 'El que el fitxer et deixa mesurar',
          p: ['Els elements que es treuen continuen al fitxer, amb els seus amidaments. Així, les primeres preguntes de qui fa l’obra tenen resposta:'],
          table: {
            headers: ['Pregunta', 'Resposta al fitxer'],
            rows: [
              ['Murs que s’enderroquen', '76,5 m², 8,4 m³ abans de trencar-los'],
              ['Acabats vells que es retiren', '81,7 m²'],
              ['Murs nous', '48,2 m²'],
              ['Biga sobre l’obertura nova', 'HEB 200, sobre dos daus de formigó'],
              ['Puntals que cal llogar', '6'],
            ],
          },
          after: 'Els puntals són el que gairebé tots els plànols obliden. Un mur de càrrega s’obre en un ordre: primer els puntals, després la biga i al final el forat. Si són al model, algú hi ha pensat.',
        },
        {
          h: 'Un ascensor on no n’hi havia',
          p: [
            ['El segon fitxer és una finca de l’Eixample. Al costat de cada replà hi havia un traster, l’un sobre l’altre. ', 'En aquesta escena es converteixen en un ascensor', '.'],
            'El que es treu és poc i molt exacte: set portes, set trossos de mur i vuit trossos de forjat, 24,5 metres quadrats en total. El que arriba és un forat, set portes de replà i una cabina que puja 19,65 metres. Els 546 objectes marcats com a existents es queden on són.',
          ],
        },
        {
          h: 'Per què desapareixen els teus murs enderrocats',
          p: [
            ['Una sorpresa habitual: el projecte té els murs vells i l’IFC no. Molts programes exporten un sol moment del projecte. A Revit tries ', 'la fase que s’exporta', ', i si no dius res és l’última. Aleshores, els murs vells ja no hi són.'],
            'Hi ha dues sortides. Exportar dos fitxers, un per fase, i obrir-los junts. O escriure l’estat a cada element i exportar des d’una vista on es vegi tot, si el teu programa ho permet.',
          ],
        },
        {
          h: 'Revisa el teu propi fitxer',
          p: [['Abans d’enviar una reforma, obre-la i mira aquestes cinc coses. Si tens dos fitxers en lloc d’un, ', 'compara les dues versions', '.']],
          steps: [
            { title: 'Existeix Status?', body: 'Clica un mur i mira a Pset_WallCommon. Si només és en una propietat del teu programa, els altres no la trobaran.' },
            { title: 'Hi ha res en DEMOLISH?', body: 'Busca el valor. Zero resultats en una reforma vol dir que els murs vells no es van exportar.' },
            { title: 'Tot és NEW?', body: 'Algunes exportacions marquen tot l’edifici com a nou. Mira un mur que sàpigues que és vell.' },
            { title: 'Se solapen el vell i el nou?', body: 'Un mur nou al lloc d’un de vell és normal. Dos de nous al mateix lloc, no.' },
            { title: 'Hi són els amidaments?', body: 'Sense àrees ni volums, la runa s’ha de mesurar a mà.' },
          ],
        },
      ],
      shots: [
        { alt: 'El pis després de la reforma, vist des de dalt: sala gran amb terra hidràulic, dos dormitoris i un bany', caption: 'Arrossega la vora: el pis abans i després, des del mateix lloc.', before: { alt: 'El pis abans de la reforma, vist des de dalt, dividit en nou estances petites', labels: ['Abans', 'Després'] } },
        { alt: 'L’obra del pis des de dalt: envans que s’enderroquen en groc, murs nous en vermell, puntals en blau i la resta en gris', caption: 'L’obra. El groc se’n va, el vermell és nou, el blau és temporal i el gris es queda.' },
        { alt: 'Sala nova del pis amb bigues de fusta, terra hidràulic, illa de cuina i dos balcons', caption: 'La sala nova, cap als balcons.' },
        { alt: 'Detall de l’obra: puntals i una biga en blau sota un mur de càrrega gris, entre envans grocs i murs nous vermells', caption: 'Els puntals blaus aguanten el mur de càrrega mentre s’obre.' },
        { alt: 'Secció d’una finca de l’Eixample amb l’escala i un forat d’ascensor nou en vermell, de la planta baixa a l’últim pis', caption: 'El forat nou, on hi havia els trasters.' },
      ],
      honest: { title: 'Un pis inventat, no un projecte', text: 'En aquest pis no hi viu ningú: el vam dibuixar dins del contorn d’un edifici del mapa. Ningú no ha calculat la biga ni els puntals, i les mides de l’ascensor són de demostració, no una norma. El que aguanta un mur ho decideix un tècnic.' },
      limitsH: 'El que no fa',
      limits: [
        'No porta dates ni tasques. Hi ha els estats, no el calendari.',
        'No compta els residus per tipus ni el que ocupa la runa un cop trencada.',
        'No l’hem comprovat amb la normativa d’edificació de Barcelona.',
      ],
      toolWhy: 'Obre la teva pròpia reforma i busca DEMOLISH. Gratis i sense pujar res.',
    },
    {
      title: 'Desmunt i terraplè en IFC: una casa en un vessant dret',
      seoTitle: 'Casa en pendent: desmunt i terraplè en IFC',
      seoDescription: 'Una casa en un vessant dret amb la seva excavació, els murs i els reblerts, en IFC 4.3. Mira cada desmunt en 3D sobre el relleu real i descarrega els fitxers.',
      excerpt: 'Tres plantes, un mur que aguanta la muntanya, deu excavacions i vuit reblerts. Una casa inventada sobre Barcelona per veure com s’escriu el moviment de terres en IFC i on va la terra.',
      heroAlt: 'Casa esglaonada amb teulades de teula que baixa per un vessant dret, amb la ciutat de Barcelona i el mar al fons',
      keywords: ['desmunt i terraplè', 'casa en pendent', 'moviment de terres bim', 'volum d’excavació', 'mur de contenció ifc', 'ifc terreny', 'IfcEarthworksCut', 'casa en vessant secció'],
      faqs: [
        { q: 'Com es modela una excavació en IFC?', a: 'Amb IfcEarthworksCut, en IFC 4.3. L’excavació va unida al terreny d’on es treu, normalment un IfcGeotechnicalStratum.' },
        { q: 'Per què em surt massa volum d’excavació?', a: 'Sovint perquè l’excavació és una caixa que també conté aire per sobre del vessant. Compta només la part que era dins del terreny.' },
        { q: 'La terra ocupa més quan es treu?', a: 'Sí. La terra comuna creix més o menys una quarta part: 100 metres cúbics al terreny són 125 al camió. L’argila i la roca creixen més.' },
        { q: 'Puc fer servir aquests murs per a casa meva?', a: 'No. Tenen mides habituals i ningú no els ha calculat. Un vessant real necessita un estudi geotècnic i un tècnic.' },
      ],
      refNotes: ['Què és una excavació, d’on es pot treure i què la pot omplir.', 'Taula 1-1: quant creix la terra en excavar-la i quant s’encongeix en compactar-la.', 'El relleu del vessant, de l’Institut Cartogràfic i Geològic de Catalunya (CC BY 4.0).', 'Carretera, edificis i noms al voltant de la casa, dels seus col·laboradors (ODbL).'],
      intro: ['En IFC 4.3, la terra que es treu és un IfcEarthworksCut i la que es torna a posar és un IfcEarthworksFill. Cada excavació pertany al terreny d’on surt.', 'Aquesta casa ensenya com encaixen. És en un vessant dret sobre Barcelona, damunt del relleu del mapa. La casa és inventada i ningú no la projecta allà.'],
      open: ['Pots ', 'obrir la casa al seu vessant', ' al navegador i descarregar els fitxers, sense compte.'],
      takeaways: ['Una excavació és un buit amb volum, unit al terreny d’on surt.', 'La mateixa terra té tres volums: al terreny, al camió i compactada.', 'Tres esglaons petits demanen menys excavació en un mateix punt que una gran plataforma.', 'Deixa l’excavació al seu propi fitxer i res no es comptarà dues vegades.'],
      parts: [
        {
          h: 'El vessant decideix la casa',
          p: ['En un terreny pla tries una cota i dibuixes la resta. En un vessant, cada cota costa terra. Si poses la casa alta, el costat de baix queda a l’aire. Si la poses baixa, el costat de dalt queda enterrat.', 'Aquí el terreny baixa uns set metres sota una casa de dotze metres de fons. Per això la casa baixa amb ell: tres plantes, cadascuna mig nivell per sota de l’anterior. S’hi arriba en cotxe per dalt i la sala és a baix, amb la terrassa i les vistes.'],
        },
        {
          h: 'Excavar: deu talls',
          p: [['L’estàndard diu què és una excavació: ', 'el buit que queda en un tros de terreny', ', que després pot omplir una fonamentació o més terra. Al nostre fitxer n’hi ha deu, cadascuna amb el seu tipus i el seu volum:']],
          table: {
            headers: ['Excavació', 'Tipus en IFC', 'Al terreny'],
            rows: [
              ['Terra vegetal', 'TOPSOILREMOVAL', '139 m³'],
              ['Darrere del mur de dalt', 'BASE_EXCAVATION', '297 m³'],
              ['Tres esglaons per a les plantes', 'STEPEXCAVATION', '115 m³'],
              ['Pati d’arribada i escala al costat de la casa', 'CUT', '50 m³'],
              ['Rases dels murs i piscina', 'TRENCH, EXCAVATION', '13 m³'],
              ['Total', '', '614 m³'],
            ],
          },
          after: 'Gairebé la meitat és darrere del mur de dalt. Aquest buit és més ample que el mateix mur, perquè hi ha de treballar gent i la terra no els pot caure a sobre. El plànol de la casa acabada no l’ensenya.',
        },
        {
          h: 'Aguantar: un mur, un drenatge i una cambra',
          p: ['La muntanya no es recolza en la casa. Es recolza en un mur de contenció. Darrere del mur hi ha grava, una làmina filtrant i un tub amb forats que s’emporta l’aigua. Entre el mur i la casa queda una cambra ventilada, i així les habitacions del darrere són seques i tenen finestra.', 'En una secció es veu tot alhora. Cada peça és un objecte, així que pots preguntar a qualsevol què és.'],
        },
        {
          h: 'Omplir: el que torna i el que se’n va',
          p: [['La terra canvia de volum quan la mous. Hem fet servir ', 'els factors mitjans d’un manual de l’exèrcit dels Estats Units', ' per a terra comuna: 1 metre cúbic al terreny són 1,25 al camió i 0,9 un cop compactat.']],
          table: {
            headers: ['Terra', 'Al camió'],
            rows: [
              ['Tot el que s’excava', '767 m³'],
              ['El que torna: darrere dels murs, sota el pati i la terrassa, terra vegetal', '622 m³'],
              ['El que se’n va per sempre', '145 m³'],
              ['Grava que es compra', '77 m³'],
            ],
          },
          after: 'Els camions s’emporten 145 metres cúbics, no 614. I els 614 han d’esperar en algun lloc del vessant mentre es fan els murs. És una pregunta per a la primera reunió, i el model és un bon lloc per fer-la.',
        },
        {
          h: 'Dos fitxers, i per què',
          p: ['La casa és un IFC i l’excavació n’és un altre. Si les excavacions fossin al mateix fitxer que el terreny acabat, un programa que suma volums podria comptar la mateixa terra dues vegades.', ['A més, per separat expliquen la història en ordre: el vessant, els talls i la casa. ', 'Obre només l’excavació', ' i treu els talls, pas a pas.']],
        },
        {
          h: 'Revisa el teu propi fitxer',
          p: [['Si només necessites la xifra, ', 'hi ha una manera de calcular una excavació des del model', ' sense dibuixar els talls. Si els tens, mira això:']],
          steps: [
            { title: 'Cada excavació té el seu terreny?', body: 'Una excavació solta no és vàlida. Ha d’anar unida a un estrat o a un reblert.' },
            { title: 'Hi ha aire a l’excavació?', body: 'Mira-la de costat. Si sobresurt per damunt del vessant, el volum és massa gran.' },
            { title: 'Quin volum és?', body: 'Al terreny, solt o compactat. L’IFC té una quantitat diferent per a cadascun.' },
            { title: 'Els murs tenen drenatge?', body: 'Un mur de contenció sense sortida per a l’aigua és una pregunta que cal fer.' },
            { title: 'El reblert arriba al mur?', body: 'Un buit entre el reblert i el mur vol dir que falta alguna cosa.' },
          ],
        },
      ],
      shots: [
        { alt: 'La casa acabada vista des del vessant, amb les teulades, la piscina i la terrassa', caption: 'Arrossega la vora: el vessant abans i la casa al seu lloc.', before: { alt: 'El mateix vessant sense la casa, amb herba i arbres', labels: ['Abans', 'Després'] } },
        { alt: 'El mateix vessant ja excavat: tres graons per a les plantes i un forat ample darrere del mur de dalt', caption: 'Arrossega la vora: el que s’excava, un color per a cada tipus de tall, i el que queda.', before: { alt: 'El vessant abans de la casa, amb cada tall del seu color: vermell darrere del mur, taronja a les plantes, groc al pati', labels: ['Per excavar', 'Excavat'] } },
        { alt: 'Secció del vessant i la casa: tres plantes que baixen en esglaons, cadascuna sobre la seva excavació', caption: 'Secció: tres plantes, amb mig nivell entre l’una i l’altra.' },
        { alt: 'Secció darrere del mur de dalt: grava, drenatge, mur de contenció i cambra ventilada al costat del dormitori', caption: 'El mur aguanta la muntanya. La casa és al costat.' },
      ],
      honest: { title: 'Una casa inventada en un vessant real', text: 'El relleu, la carretera i els veïns surten del mapa. La casa, el jardí i l’excavació són inventats. Les capes del terreny són suposades, perquè ningú no ha fet cap sondeig. Els murs i els talussos de l’obra no estan calculats.' },
      limitsH: 'El que no fa',
      limits: ['No és un consell per a un vessant real. Mana el terreny, i algú l’ha d’estudiar.', 'No ensenya l’ordre de l’obra ni la rampa de les màquines.', 'El relleu té un punt cada pocs metres. Una obra real necessita un aixecament de la parcel·la.'],
      toolWhy: 'Obre la teva pròpia casa i posa-la al seu vessant. Gratis i sense pujar res.',
    },
    {
      title: 'D’IFC a Google Earth: KMZ o GLB, i al seu lloc',
      seoTitle: 'IFC a Google Earth: exportar a KMZ o GLB',
      seoDescription: 'Google Earth no obre IFC. Exporta el model a KMZ per a Earth Pro o a GLB per al web, gratis al navegador, al seu lloc i amb el nord ben posat.',
      excerpt: 'Google Earth no obre cap IFC. Un fitxer serveix per a Earth Pro i un altre per al web. Com fer-los tots dos al navegador, i els tres errors que deixen un edifici a l’aire.',
      heroAlt: 'Model IFC d’una casa esglaonada al seu vessant, amb carrers i edificis de Barcelona al voltant',
      keywords: ['ifc a google earth', 'passar ifc a google earth', 'ifc a kmz', 'ifc a kml', 'convertir ifc a kml', 'revit a google earth', 'archicad a google earth', 'importar glb google earth', 'model 3d kmz'],
      faqs: [
        { q: 'Google Earth pot obrir un fitxer IFC?', a: 'No. Google Earth Pro llegeix un KMZ amb un model COLLADA a dins. Google Earth al web llegeix un GLB. Abans cal convertir l’IFC.' },
        { q: 'Per què el meu model flota o queda sota terra?', a: 'Perquè una alçada sobre el mar es va llegir com a alçada sobre el terreny, o al revés. Exporta primer sobre el terreny i canvia-ho només si necessites la cota exacta.' },
        { q: 'Per què el meu model surt negre a Google Earth Pro?', a: 'En la nostra prova, Earth Pro en espanyol va llegir un color com 0.7098 com si fos zero, perquè en espanyol els decimals van amb coma. El nostre KMZ escriu els colors sense punt decimal.' },
        { q: 'Es conserven les propietats de l’IFC?', a: 'No. El KMZ i el GLB porten formes i colors. Guarda l’IFC com a original.' },
      ],
      refNotes: ['Quins fitxers 3D admet Google Earth al web, i els seus límits. Llegit el 28 de desembre de 2026.', 'Com col·loca un KML un model: posició, alçada i gir.', 'Carrers, edificis i noms al voltant de la casa, dels seus col·laboradors (ODbL).'],
      intro: ['Google Earth no obre fitxers IFC. Per a Google Earth Pro, el programa d’escriptori, necessites un KMZ. Per a Google Earth al web, un GLB.', 'Pots fer-los tots dos al navegador, gratis i sense pujar el model. El difícil no és el format. És el lloc: posició, alçada i nord.'],
      open: ['Per practicar, ', 'obre aquesta casa en un vessant', ' i exporta-la. En un pendent es veuen tots els errors alhora.'],
      takeaways: ['Earth Pro llegeix KMZ. Earth al web llegeix GLB.', 'Activa el mapa abans d’exportar: diu al fitxer on és el model.', 'Comença amb l’alçada «Sobre el terreny».', 'Viatgen les formes i els colors. Les classes i les propietats, no.'],
      parts: [
        {
          h: 'Quin fitxer per a quin Google Earth',
          p: ['Hi ha dos programes amb el mateix nom, i no llegeixen els mateixos fitxers.'],
          table: {
            headers: ['', 'Google Earth Pro', 'Google Earth al web'],
            rows: [
              ['Fitxer', 'KMZ, amb un model COLLADA', 'GLB'],
              ['Lloc', 'Escrit al fitxer', 'El col·loques a mà'],
              ['Nord', 'Escrit al fitxer', 'Ja girat al nostre GLB'],
              ['Per enviar-lo', 'Un fitxer per correu', 'Comparteixes el projecte'],
            ],
          },
          after: ['Al web, els models 3D encara són una funció experimental. ', 'La pàgina d’ajuda de Google', ' diu que GLB és l’únic format que admet, que no accepta textures enllaçades ni animacions i que els metalls es poden veure malament. Un projecte amb models 3D tampoc no es pot exportar a KML ni a KMZ.'],
        },
        {
          h: 'D’IFC a KMZ o GLB, pas a pas',
          p: ['Els passos són els mateixos per a un model de Revit, Archicad, Tekla o qualsevol programa que desi IFC:'],
          steps: [
            { title: 'Obre l’IFC i activa el mapa', body: 'Si el fitxer té coordenades, el model va al seu lloc. Si no en té, busca l’adreça i col·loca-hi el model.' },
            { title: 'Compara’l amb el que l’envolta', body: 'Els carrers i els veïns han d’encaixar amb el model. És més fàcil corregir-ho aquí que després.' },
            { title: 'Obre Exporta i busca Google Earth', body: 'Tria «Earth Pro (KMZ)» o «Earth web (GLB)». Tots els models visibles van en un sol fitxer, així que amaga el que no vulguis enviar.' },
            { title: 'Per a Earth Pro, obre el KMZ', body: 'N’hi ha prou amb un doble clic. El programa vola fins al model.' },
            { title: 'Per al web, importa el GLB', body: 'En un projecte, tria Fitxer i després Importa un fitxer. Després col·loca el model amb les coordenades que et dona la nostra finestra. Hi ha un botó per copiar-les.' },
          ],
        },
        {
          h: 'Primer error: l’alçada',
          p: [['Un KML pot comptar l’alçada de dues maneres: ', 'des del terreny o des del mar', '. Si la teva planta baixa és a 120 metres sobre el mar i el programa compta des del terreny, l’edifici queda penjat a 120 metres. Al revés, queda enterrat.'], 'Per això posem els models sobre el terreny si no dius una altra cosa. L’opció «Sobre el nivell del mar» serveix per a una cota mesurada. Tot i així, el relleu de Google Earth pot diferir del teu en alguns metres, i un model correcte es pot veure una mica alt o una mica baix.'],
        },
        {
          h: 'Segon error: el nord',
          p: ['Molts models es dibuixen rectes al paper, no cap al nord. Si es perd el gir, l’edifici acaba travessant el carrer.', 'Hi ha una versió més petita del mateix error. Les quadrícules dels mapes no miren exactament al nord: la diferència pot ser d’un o dos graus. En un edifici de 100 metres, dos graus mouen l’extrem tres metres i mig. La nostra exportació mesura el gir al mapa, així que inclou tots dos.'],
        },
        {
          h: 'Tercer error: la mida i el pes',
          p: ['Si el model surt mil vegades més petit, algun programa va llegir mil·límetres com si fossin metres. Els nostres fitxers van en metres. Google proposa una prova per a un model que no veus: apujar-ne l’escala al 1000 %.', 'El pes també compta. Un hospital amb totes les canonades és massa per a un globus terraqüi. Parem en un milió de triangles i deixem fora primer les peces més petites. La finestra et diu quantes. Per decidir-ho tu, amaga canonades i mobles abans d’exportar.'],
        },
        {
          h: 'Què es perd, i quan el globus es queda curt',
          p: ['A Google Earth, un mur és una forma amb un color. Ja no sap que és un mur, a quina planta és ni quant resisteix al foc. Per ensenyar on és un projecte, n’hi ha prou. Per treballar-hi, no.', ['Per a això, conserva l’IFC i ', 'mira’l en un mapa 3D', ' que encara en llegeixi les dades. Pots fer clic en un mur, tallar el terreny o moure el sol.']],
        },
      ],
      shots: [
        { alt: 'La casa del vessant al seu lloc al mapa 3D, al costat del seu carrer', caption: 'El model al seu lloc, abans d’exportar. La casa és inventada; el vessant és real.' },
        { alt: 'La mateixa casa recolzada al pendent, a la seva alçada', caption: 'Arrossega la vora: la mateixa casa amb l’alçada equivocada i amb la correcta.', before: { alt: 'La casa penjada a l’aire sobre el pendent per una alçada equivocada', labels: ['Alçada equivocada', 'Sobre el terreny'] } },
        { alt: 'La casa des de dalt, orientada al nord i alineada amb el seu carrer', caption: 'Arrossega la vora: amb el gir perdut i amb el gir ben posat.', before: { alt: 'La casa des de dalt, girada i travessada al pendent', labels: ['Gir perdut', 'Nord correcte'] } },
        { alt: 'Secció de la casa al mapa, amb les habitacions, els murs i el terreny al darrere', caption: 'Amb l’IFC encara pots tallar la casa i preguntar a cada peça què és.' },
      ],
      honest: { title: 'Què hem provat', text: 'Vam obrir el nostre KMZ a Google Earth Pro 7.3 i el model va sortir al seu lloc i amb els seus colors. No hem comprovat pas a pas la importació del GLB al web: Google la descriu com a experimental i pot canviar. Les imatges són del nostre mapa, no de Google Earth. No tenim cap relació amb Google.' },
      limitsH: 'Què no fa l’exportació',
      limits: ['No porta textures: cada peça té el seu color llis.', 'Deixa fora el terreny desat com a IfcSite, perquè Google Earth ja té el seu.', 'No fa un KML només amb el contorn de l’edifici.'],
      toolWhy: 'Obre el teu IFC, activa el mapa i desa el KMZ. Gratis i sense pujar res.',
    },
  ],
}

export const BUILT_MODEL_POSTS_CA: BlogPost[] = buildBuiltModelPosts(CA)
