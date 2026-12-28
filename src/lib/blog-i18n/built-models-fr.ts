import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const FR: BuiltModelsText = {
  lang: 'fr',
  category: 'Outils & comparatifs',
  posts: [
    {
      title: 'Maquette BIM d’un pont : une passerelle à Kyoto à ouvrir et à démonter',
      seoTitle: 'Maquette BIM d’un pont en IFC à télécharger',
      seoDescription: 'Une passerelle complète en IFC 4.3 : pieux, appuis, poutres, tablier et garde-corps. Ouvrez-la sur la rivière Kamo dans votre navigateur.',
      excerpt: 'Kyoto a annoncé une passerelle ici, puis a dit non. Nous en avons dessiné une autre, inventée, pour voir deux choses : comment un pont s’organise en IFC, et ce qu’un pont fait à une vue.',
      heroAlt: 'Maquette IFC d’une fine passerelle en acier sur la rivière Kamo à Kyoto, avec les collines derrière et des toits de tuiles devant',
      keywords: ['maquette bim pont', 'pont bim', 'ifc bridge', 'ifc 4.3 pont', 'exemple fichier ifc', 'IfcBridge', 'IfcBridgePart', 'passerelle 3d', 'ouvrage d’art bim'],
      faqs: [
        { q: 'Quelle version d’IFC faut-il pour un pont ?', a: 'IFC 4.3. Elle contient IfcBridge et ses parties. Les fichiers IFC2x3 ou IFC4 rangent en général un pont comme un bâtiment ou comme des objets génériques.' },
        { q: 'Quelle différence entre IfcBridge et IfcBridgePart ?', a: 'IfcBridge est l’ouvrage entier. IfcBridgePart le divise : fondations, culées, piles, superstructure et tablier. Poutres, dalles et garde-corps appartiennent à une partie.' },
        { q: 'Où télécharger un exemple de pont en IFC ?', a: 'Ici : ouvrez la scène et téléchargez le fichier, environ 4 Mo. buildingSMART publie aussi des ponts d’exemple sur GitHub.' },
        { q: 'Est-ce le pont prévu à Kyoto dans les années 1990 ?', a: 'Non. C’est un pont inventé dans un lieu public, et il ne copie pas ce projet.' },
      ],
      refNotes: ['Comment la ville a annoncé ici une passerelle en 1996 et l’a retirée en 1998.', 'Les noms possibles d’une partie de pont : culée, tablier, fondation, pile, superstructure et d’autres.', 'Rivière, chemins, rues et bâtiments, par ses contributeurs (ODbL).'],
      intro: [
        'Une maquette de pont en IFC est un IfcBridge divisé en parties : fondations, culées, piles, superstructure et tablier. Chaque partie contient ses poutres, ses appuis, ses dalles et ses garde-corps.',
        'En voici une complète, au-dessus de la rivière Kamo à Kyoto. Elle est inventée. La rivière, les rues et les maisons autour viennent de la carte.',
      ],
      open: ['Vous pouvez ', 'ouvrir la passerelle au-dessus de la rivière', ' dans votre navigateur, sans compte, et télécharger le fichier.'],
      takeaways: [
        'Un pont n’a pas d’étages. Son arbre va par parties, des fondations au tablier.',
        'Plus de la moitié du béton est dans les fondations, où personne ne le verra.',
        'Le fichier répond aux questions de quantité. La carte répond à celles du lieu.',
        'Ce que personne n’a calculé est écrit dans le fichier aussi.',
      ],
      parts: [
        {
          h: 'Le pont auquel Kyoto a dit non',
          p: [
            ['En 1996, le maire de Kyoto a annoncé une passerelle à cet endroit, inspirée du pont des Arts à Paris. Beaucoup de gens s’y sont opposés : à la copie, à la vue perdue sur les collines, à plus de monde dans les ruelles. Le projet ', 'a été retiré en 1998', '.'],
            'Nous ne prenons pas parti, et notre pont n’est pas ce projet. Mais la question est bonne. Que ferait un pont à cette vue ? Un plan sur papier blanc ne peut pas y répondre. Une maquette posée à sa place le montre au moins, et l’image ci-dessus sert à cela : déplacez le bord.',
          ],
        },
        {
          h: 'Comment un pont s’organise en IFC',
          p: [['Un bâtiment va par étages. Un pont va par parties, et IFC 4.3 ', 'a une liste de noms pour elles', '. Le nôtre en utilise cinq sortes, en sept parties :']],
          table: {
            headers: ['Partie', 'Ce qu’elle contient', 'Éléments'],
            rows: [
              ['Fondations', '20 pieux forés, 4 semelles et leurs armatures', '64'],
              ['Deux culées', 'Murs en pierre, escaliers, rampes repliées, garde-corps et 2 appuis chacune', '44'],
              ['Deux piles', 'Un fût, un chevêtre et 2 appuis chacune', '8'],
              ['Superstructure', 'Deux poutres en acier par tronçons, traverses, consoles et assemblages boulonnés', '157'],
              ['Tablier', 'Platelage, garde-corps, lampes, bancs et joints de dilatation', '150'],
            ],
          },
          after: 'Cela fait 423 éléments. Cliquez sur n’importe lequel et l’arbre s’ouvre à sa partie : vous savez toujours où vous êtes.',
        },
        {
          h: 'Du pieu à la main courante',
          p: [
            'Suivez le poids d’une personne vers le bas. Des planches, une traverse en acier, une poutre, un appui en caoutchouc, la pile, la semelle, les pieux, le sol. Chaque étape est un objet avec sa propre classe, et vous pouvez cliquer sur chacun.',
            'Deux choses méritent un regard. La poutre devient plus haute sur les piles, de 0,65 à 1,15 mètre, car c’est là qu’elle travaille le plus. Et elle ne touche jamais la pierre : elle repose sur huit appuis, quatre rangées de deux, pour que l’acier puisse s’allonger en été.',
          ],
        },
        {
          h: 'Ce que disent les quantités',
          p: ['Le fichier porte ses propres quantités, donc personne n’a besoin de mesurer la maquette à la main :'],
          table: {
            headers: ['Question', 'Réponse dans le fichier'],
            rows: [
              ['Longueur et répartition', '68 m : 18 + 32 + 18'],
              ['Acier de la structure', '61,3 tonnes'],
              ['Béton', '582,5 m³'],
              ['Pieux, au total', '252 m'],
              ['Surface du tablier', '265 m²'],
              ['Pente du tablier et des rampes', '1:20 et 1:12'],
            ],
          },
          after: 'Regardez le béton. Pour un pont qui paraît si léger, 332 de ces mètres cubes sont des pieux et des semelles, sous terre, là où aucune image de projet ne les montre.',
        },
        {
          h: 'Ce que seule la carte vous dit',
          p: ['Rien de cela n’est dans le fichier IFC. Cela apparaît quand le pont est à sa place :'],
          list: [
            'L’extrémité ouest arrive dans un petit parc, à quelques pas de Pontochō. Cette ruelle est étroite, et plus de gens y passeraient.',
            'L’extrémité est arrive près d’une rue avec un train et un canal en dessous. La carte sait où ils passent, pas à quelle profondeur. Nos pieux s’arrêtent du côté de la rivière.',
            'Le chemin de la rivière continue sous le pont, donc quelqu’un le regardera d’en bas. Le dessous est aussi une façade.',
          ],
        },
        {
          h: 'Vérifiez le fichier de votre pont',
          p: [['Si votre pont vient d’un autre logiciel, regardez d’abord ces six points. Ce qui a changé dans la norme est dans ', 'notre guide d’IFC 4.3', '.']],
          steps: [
            { title: 'La version', body: 'IFC4X3 dans l’en-tête. Les versions plus anciennes n’ont pas IfcBridge.' },
            { title: 'Les parties', body: 'IfcBridgePart avec son type : PIER, DECK, etc. Une seule partie nommée « Pont » avec tout dedans n’aide personne.' },
            { title: 'De vraies classes', body: 'Les appuis en IfcBearing, les pieux en IfcPile. Si tout est IfcBuildingElementProxy, on ne peut demander aucune quantité par classe.' },
            { title: 'Les quantités', body: 'Longueurs, volumes et poids dans le fichier, pas seulement dans un tableau à part.' },
            { title: 'Le lieu', body: 'Une conversion cartographique avec le bon code. Pour Kyoto, c’est EPSG:6674. Ouvrez le fichier sur la carte et regardez les deux extrémités.' },
            { title: 'Ce qui manque', body: 'Dites ce qui n’a pas été calculé ni relevé. Le nôtre a un jeu de propriétés rien que pour cela.' },
          ],
        },
      ],
      shots: [
        { alt: 'La rivière Kamo avec la passerelle en acier inventée d’une rive à l’autre', caption: 'Déplacez le bord : la rivière telle qu’elle est, puis avec notre pont inventé.', before: { alt: 'La rivière Kamo entre Sanjō et Shijō, sans pont', labels: ['Aujourd’hui', 'Avec le pont'] } },
        { alt: 'Passerelle IFC colorée par partie : pieux en brun, culées en jaune, piles en vert, poutres en rouge et tablier en bleu, sur un bloc de terrain', caption: 'Le même fichier, une couleur par type de partie. En brun, les fondations, sous terre.' },
        { alt: 'Coupe du terrain à une pile de la passerelle : pieux, semelle, fût, appui, poutre, tablier et garde-corps', caption: 'Coupe à la pile ouest. Les niveaux du sol viennent du relief ; la longueur des pieux est supposée.' },
        { alt: 'La passerelle IFC seule, de profil, avec ses pieux, piles, culées et lampadaires', caption: 'Le pont entier de profil, sans rien autour.' },
        { alt: 'La passerelle vue du chemin au bord de la Kamo, à hauteur des yeux, avec des arbres sur la rive', caption: 'Depuis le chemin de la rivière, à hauteur d’une personne. C’est la vue dont on a débattu.' },
      ],
      honest: { title: 'Une maquette à regarder, pas un projet', text: 'Personne n’a calculé les charges, les vibrations, les crues ni l’affouillement, et le sol n’a pas été étudié. Nous n’avons pas vérifié les règles japonaises non plus. Le fichier le dit dans son propre jeu de propriétés. Ne construisez rien avec.' },
      limitsH: 'Ce qu’elle ne fait pas',
      limits: [
        'Elle n’a pas d’axe. Notre visionneuse liste IfcAlignment mais ne le dessine pas : les formes sont des solides ordinaires.',
        'Elle ne dit pas si le pont serait une bonne idée. Elle montre seulement ce qu’on verrait.',
        'La profondeur du train et du canal n’est pas dans la carte : la maquette ne peut pas vérifier la distance.',
      ],
      toolWhy: 'Ouvrez votre propre pont, en IFC 4.3 ou plus ancien. Gratuit, sans rien envoyer.',
    },
    {
      title: 'Rénovation en IFC : existant, démoli et neuf en 3D',
      seoTitle: 'Plan de démolition en IFC et en 3D',
      seoDescription: 'Un seul fichier IFC avec ce qui reste, ce qui part et ce qui est neuf. Voyez en 3D la rénovation d’un appartement à Barcelone, dans son immeuble.',
      excerpt: 'Un appartement du vieux Barcelone avant, pendant et après sa rénovation, dans un seul fichier IFC. Et un immeuble où les débarras deviennent un ascenseur.',
      heroAlt: 'Appartement du vieux Barcelone vu d’en haut après rénovation, carreaux à motifs au sol, étages supérieurs retirés et immeubles voisins autour',
      keywords: ['plan de démolition', 'rénovation ifc', 'ifc démolition', 'phases revit démolition', 'existant démoli neuf', 'bim rénovation', 'ascenseur immeuble ancien', 'maquette numérique rénovation'],
      faqs: [
        { q: 'Comment l’IFC marque-t-il un mur à démolir ?', a: 'Avec la propriété Status, dans le jeu commun de l’élément : Pset_WallCommon pour les murs. La valeur est DEMOLISH. Les autres sont EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN et UNSET.' },
        { q: 'Un seul fichier IFC peut-il contenir l’avant et l’après ?', a: 'Oui. Tout est dans le fichier, chaque élément avec son statut, et la visionneuse montre ou cache ce qui correspond à chaque moment.' },
        { q: 'Quelles couleurs pour le démoli et le neuf ?', a: 'Cela dépend du pays. Jaune pour ce qui part et rouge pour ce qui est neuf : c’est courant en Italie, en Allemagne et en Autriche. Vérifiez la règle du lieu où vous déposez le plan.' },
        { q: 'Les pièces ont-elles aussi un statut ?', a: 'Pas dans le jeu standard. Nous avons dessiné les anciennes et les nouvelles pièces comme des espaces distincts, marqués dans un jeu de propriétés à nous.' },
      ],
      refNotes: ['Les valeurs possibles d’un élément selon la norme : à démolir, existant, neuf, temporaire et d’autres.', 'Revit exporte une phase du projet, la dernière par défaut.', 'Rues et bâtiments autour de l’appartement et de l’immeuble, par ses contributeurs (ODbL).'],
      intro: [
        'Un fichier IFC peut dire de chaque mur s’il reste, s’il part ou s’il est neuf. La propriété s’appelle Status et ses valeurs sont EXISTING, DEMOLISH et NEW.',
        'Voici un appartement du vieux Barcelone avec tout cela dans un seul fichier, à l’intérieur de son immeuble, étages supérieurs retirés. L’appartement est inventé. La rue et les voisins viennent de la carte.',
      ],
      open: ['Vous pouvez ', 'ouvrir le chantier de l’appartement', ' dans le navigateur et télécharger le fichier, sans compte.'],
      takeaways: [
        'Une propriété, Status, distingue l’existant, le démoli, le neuf et le temporaire.',
        'Le fichier garde les murs qui partent : vous pouvez mesurer la démolition.',
        'Les étais sont aussi des objets : ils arrivent et repartent.',
        'Si vos murs démolis manquent, regardez d’abord l’export.',
      ],
      parts: [
        {
          h: 'Quatre états, un fichier',
          p: [['La norme prévoit ', 'une courte liste de valeurs', ' pour ce qui arrive à un élément. Dans notre appartement, tout objet qui joue un rôle dans les travaux en porte une :']],
          table: {
            headers: ['Status', 'Ce que c’est ici', 'Objets'],
            rows: [
              ['EXISTING', 'Murs porteurs, poutres, balcons, porte d’entrée', '55'],
              ['DEMOLISH', '7 cloisons, 2 ouvertures dans le mur porteur, 7 portes, 5 fenêtres, sols, cuisine et bain', '43'],
              ['NEW', '5 cloisons, une ouverture murée, une poutre en acier, 4 portes, 5 fenêtres, sols, luminaires, bain', '42'],
              ['TEMPORARY', '6 étais en acier et 4 madriers, pendant l’ouverture du mur porteur', '10'],
            ],
          },
          after: 'Sur l’image, le jaune part, le rouge est neuf, le bleu est temporaire et le gris reste. Ces couleurs sont les nôtres. Les règles des plans changent d’un pays à l’autre ; les valeurs du fichier, non.',
        },
        {
          h: 'À quoi sert la rénovation',
          p: [
            'Avant, l’appartement compte neuf pièces, dont trois sans fenêtre : une alcôve, la salle à manger et une chambre. Ensemble, 30 mètres carrés où le jour n’entre jamais.',
            'Après, il en compte sept. Le séjour et la cuisine forment un seul espace de 32 mètres carrés qui va jusqu’aux balcons. Ce qui était sombre fait maintenant partie du séjour ou d’une chambre, ou bien sert de dressing et de passage. Un tableau le dit, mais se placer au milieu du nouveau séjour est plus rapide.',
          ],
        },
        {
          h: 'Ce que le fichier permet de mesurer',
          p: ['Les éléments qui partent sont toujours dans le fichier, avec leurs quantités. Les premières questions de l’entreprise ont donc une réponse :'],
          table: {
            headers: ['Question', 'Réponse du fichier'],
            rows: [
              ['Murs à démolir', '76,5 m², 8,4 m³ avant d’être cassés'],
              ['Anciens revêtements à déposer', '81,7 m²'],
              ['Murs neufs', '48,2 m²'],
              ['Poutre au-dessus de la nouvelle ouverture', 'HEB 200, sur deux dés en béton'],
              ['Étais à louer', '6'],
            ],
          },
          after: 'Les étais sont ce que la plupart des plans oublient. Un mur porteur s’ouvre dans un ordre : les étais, puis la poutre, puis le trou. S’ils sont dans la maquette, quelqu’un y a pensé.',
        },
        {
          h: 'Un ascenseur là où il n’y en avait pas',
          p: [
            ['Le second fichier est un immeuble de l’Eixample. À côté de chaque palier se trouvait un débarras, l’un au-dessus de l’autre. ', 'Dans cette scène, ils deviennent un ascenseur', '.'],
            'Ce qui part est peu de chose, et très précis : sept portes, sept morceaux de mur et huit morceaux de plancher, 24,5 mètres carrés en tout. Ce qui arrive : une gaine, sept portes palières et une cabine qui monte de 19,65 mètres. Les 546 objets marqués comme existants restent en place.',
          ],
        },
        {
          h: 'Pourquoi vos murs démolis disparaissent',
          p: [
            ['Une surprise fréquente : le projet contient les anciens murs, l’IFC non. Beaucoup de logiciels exportent un seul moment du projet. Dans Revit, vous choisissez ', 'la phase à exporter', ', et par défaut c’est la dernière. À ce stade, les anciens murs ne sont plus là.'],
            'Deux solutions. Exporter deux fichiers, un par phase, et les ouvrir ensemble. Ou écrire le statut sur chaque élément et exporter depuis une vue où tout est visible, si votre logiciel le permet.',
          ],
        },
        {
          h: 'Vérifiez votre propre fichier',
          p: [['Avant d’envoyer une rénovation, ouvrez-la et regardez ces cinq points. Si vous avez deux fichiers au lieu d’un, ', 'comparez les deux versions', '.']],
          steps: [
            { title: 'Status existe-t-il ?', body: 'Cliquez sur un mur et regardez dans Pset_WallCommon. S’il n’est que dans une propriété de votre logiciel, les autres ne le trouveront pas.' },
            { title: 'Y a-t-il du DEMOLISH ?', body: 'Cherchez la valeur. Aucun résultat dans une rénovation signifie que les anciens murs n’ont pas été exportés.' },
            { title: 'Tout est-il NEW ?', body: 'Certains exports marquent tout le bâtiment comme neuf. Regardez un mur que vous savez ancien.' },
            { title: 'L’ancien et le neuf se chevauchent-ils ?', body: 'Un mur neuf à la place d’un ancien, c’est normal. Deux murs neufs au même endroit, non.' },
            { title: 'Les quantités sont-elles là ?', body: 'Sans surfaces ni volumes, il faut mesurer les gravats à la main.' },
          ],
        },
      ],
      shots: [
        { alt: 'L’appartement après rénovation, vu d’en haut : grand séjour aux carreaux à motifs, deux chambres et une salle de bain', caption: 'Faites glisser le bord : l’appartement avant et après, du même endroit.', before: { alt: 'L’appartement avant rénovation, vu d’en haut, divisé en neuf petites pièces', labels: ['Avant', 'Après'] } },
        { alt: 'Le chantier vu d’en haut : cloisons à démolir en jaune, murs neufs en rouge, étais en bleu et le reste en gris', caption: 'Le chantier. Le jaune part, le rouge est neuf, le bleu est temporaire, le gris reste.' },
        { alt: 'Nouveau séjour avec poutres en bois, sol à motifs, îlot de cuisine et deux portes-fenêtres sur balcon', caption: 'Le nouveau séjour, vers les balcons.' },
        { alt: 'Détail du chantier : étais et poutre en bleu sous un mur porteur gris, entre cloisons jaunes et murs neufs rouges', caption: 'Les étais bleus tiennent le mur porteur pendant qu’on l’ouvre.' },
        { alt: 'Coupe d’un immeuble de l’Eixample avec son escalier et une nouvelle gaine d’ascenseur en rouge, du rez-de-chaussée au dernier étage', caption: 'La nouvelle gaine, à la place des débarras.' },
      ],
      honest: { title: 'Un appartement inventé, pas un projet', text: 'Personne n’habite cet appartement : nous l’avons dessiné dans le contour d’un bâtiment de la carte. La poutre et les étais n’ont pas été calculés, et les dimensions de l’ascenseur sont des valeurs de démonstration, pas une règle. C’est à un ingénieur de décider ce qui tient un mur.' },
      limitsH: 'Ce qu’il ne fait pas',
      limits: [
        'Il n’a ni dates ni tâches. Les états y sont, pas le calendrier.',
        'Il ne compte pas les déchets par type, ni la place que prennent les gravats une fois cassés.',
        'Nous ne l’avons pas vérifié avec les règles de construction de Barcelone.',
      ],
      toolWhy: 'Ouvrez votre propre rénovation et cherchez DEMOLISH. Gratuit, sans rien envoyer.',
    },
    {
      title: 'Déblai et remblai en IFC : une maison sur une forte pente',
      seoTitle: 'Maison en pente : déblai et remblai en IFC',
      seoDescription: 'Une maison sur une forte pente avec ses déblais, ses murs de soutènement et ses remblais, en IFC 4.3. À voir en 3D sur le relief réel et à télécharger.',
      excerpt: 'Trois niveaux, un mur qui retient la colline, dix déblais et huit remblais. Une maison inventée au-dessus de Barcelone, pour voir comment le terrassement s’écrit en IFC et où va la terre.',
      heroAlt: 'Maison en gradins aux toits de tuiles qui descend une forte pente, avec la ville de Barcelone et la mer au fond',
      keywords: ['déblai remblai', 'terrassement ifc', 'maison en pente', 'terrain en pente revit', 'terrain ifc', 'mur de soutènement ifc', 'IfcEarthworksCut', 'coupe maison terrain en pente', 'volume de déblai'],
      faqs: [
        { q: 'Comment modéliser un terrassement en IFC ?', a: 'Avec IfcEarthworksCut, en IFC 4.3. Le déblai est relié au sol dont il provient, le plus souvent un IfcGeotechnicalStratum.' },
        { q: 'Pourquoi mon volume de déblai est-il trop grand ?', a: 'Souvent parce que le déblai est une simple boîte qui contient aussi de l’air au-dessus de la pente. Ne comptez que la partie située dans le sol.' },
        { q: 'La terre prend-elle plus de place une fois extraite ?', a: 'Oui. La terre commune gonfle d’environ un quart : 100 mètres cubes en place en font 125 dans le camion. L’argile et la roche gonflent davantage.' },
        { q: 'Puis-je utiliser ces murs pour ma maison ?', a: 'Non. Ils ont des dimensions courantes et personne ne les a calculés. Une vraie pente demande une étude de sol et un ingénieur.' },
      ],
      refNotes: ['Ce qu’est un déblai, dans quoi il peut être pris et ce qui peut le combler.', 'Tableau 1-1 : combien la terre gonfle à l’extraction et se tasse au compactage.', 'Le relief de la colline, par l’institut cartographique de Catalogne (CC BY 4.0).', 'Route, bâtiments et noms autour de la maison, par ses contributeurs (ODbL).'],
      intro: ['En IFC 4.3, la terre que l’on enlève est un IfcEarthworksCut et celle que l’on remet est un IfcEarthworksFill. Chaque déblai appartient au sol dont il est tiré.', 'Cette maison montre comment ils s’assemblent. Elle se trouve sur une forte pente au-dessus de Barcelone, sur le relief de la carte. Elle est inventée, et personne ne la projette là.'],
      open: ['Vous pouvez ', 'ouvrir la maison sur sa pente', ' dans le navigateur et télécharger les fichiers, sans compte.'],
      takeaways: ['Un déblai est un vide qui a un volume, relié au sol dont il vient.', 'La même terre a trois volumes : en place, dans le camion et compactée.', 'Trois petites marches demandent moins de déblai au même endroit qu’une grande plateforme.', 'Gardez le terrassement dans son propre fichier : rien ne sera compté deux fois.'],
      parts: [
        {
          h: 'La pente décide de la maison',
          p: ['Sur un terrain plat, on choisit un niveau et on dessine le reste. Sur une pente, chaque niveau coûte de la terre. Maison trop haute : le côté aval reste en l’air. Maison trop basse : le côté amont est enterré.', 'Ici, le sol descend d’environ sept mètres sous une maison de douze mètres de profondeur. La maison descend donc avec lui : trois niveaux, chacun un demi-étage plus bas que le précédent. On arrive en voiture par le haut, et le séjour est en bas, avec la terrasse et la vue.'],
        },
        {
          h: 'Creuser : dix déblais',
          p: [['La norme dit ce qu’est un déblai : ', 'le vide laissé dans un morceau de sol', ', que des fondations ou de la terre peuvent ensuite combler. Notre fichier en compte dix, chacun avec son type et son volume :']],
          table: {
            headers: ['Déblai', 'Type en IFC', 'En place'],
            rows: [
              ['Terre végétale', 'TOPSOILREMOVAL', '139 m³'],
              ['Derrière le mur amont', 'BASE_EXCAVATION', '297 m³'],
              ['Trois marches pour les niveaux', 'STEPEXCAVATION', '115 m³'],
              ['Cour d’arrivée et escalier le long de la maison', 'CUT', '50 m³'],
              ['Tranchées des murs et piscine', 'TRENCH, EXCAVATION', '13 m³'],
              ['Total', '', '614 m³'],
            ],
          },
          after: 'Près de la moitié se trouve derrière le mur amont. Ce trou est plus large que le mur lui-même : des gens doivent y travailler sans que la terre leur tombe dessus. Le plan de la maison finie ne le montre pas.',
        },
        {
          h: 'Retenir : un mur, un drain et un vide',
          p: ['La colline ne s’appuie pas sur la maison. Elle s’appuie sur un mur de soutènement. Derrière ce mur, il y a du gravier, un tissu filtrant et un tuyau percé qui évacue l’eau. Entre le mur et la maison court un vide ventilé : les pièces du fond restent sèches et ont une fenêtre.', 'Une coupe montre tout cela d’un coup. Chaque pièce est un objet, et vous pouvez demander à chacune ce qu’elle est.'],
        },
        {
          h: 'Remblayer : ce qui revient et ce qui part',
          p: [['La terre change de volume quand on la déplace. Nous avons utilisé ', 'les coefficients moyens d’un manuel de l’armée américaine', ' pour la terre commune : 1 mètre cube en place en fait 1,25 dans le camion et 0,9 une fois compacté.']],
          table: {
            headers: ['Terre', 'Dans le camion'],
            rows: [
              ['Tout ce qui est extrait', '767 m³'],
              ['Ce qui revient : derrière les murs, sous la cour et la terrasse, terre végétale', '622 m³'],
              ['Ce qui part pour de bon', '145 m³'],
              ['Gravier acheté', '77 m³'],
            ],
          },
          after: 'Les camions emportent donc 145 mètres cubes, pas 614. Et les 614 doivent attendre quelque part sur la pente pendant que l’on construit les murs. C’est une question pour la première réunion, et la maquette est un bon endroit pour la poser.',
        },
        {
          h: 'Deux fichiers, et pourquoi',
          p: ['La maison est un IFC et le terrassement en est un autre. Si les déblais se trouvaient dans le même fichier que le terrain fini, un logiciel qui additionne les volumes pourrait compter la même terre deux fois.', ['Séparés, les fichiers racontent aussi l’histoire dans l’ordre : la pente, les déblais, la maison. ', 'Ouvrez le terrassement seul', ' et retirez les déblais, pas à pas.']],
        },
        {
          h: 'Vérifiez votre propre fichier',
          p: [['Si vous n’avez besoin que du chiffre, ', 'il existe une façon de calculer un déblai à partir de la maquette', ' sans dessiner les vides. Si vous les avez, regardez ceci :']],
          steps: [
            { title: 'Chaque déblai a-t-il son sol ?', body: 'Un déblai isolé n’est pas valide. Il doit être relié à une couche de sol ou à un remblai.' },
            { title: 'Y a-t-il de l’air dans le déblai ?', body: 'Regardez-le de côté. S’il dépasse au-dessus de la pente, son volume est trop grand.' },
            { title: 'De quel volume s’agit-il ?', body: 'En place, foisonné ou compacté. L’IFC a une quantité différente pour chacun.' },
            { title: 'Les murs ont-ils un drain ?', body: 'Un mur de soutènement sans issue pour l’eau est une question à poser.' },
            { title: 'Le remblai touche-t-il le mur ?', body: 'Un vide entre le remblai et le mur signifie qu’il manque quelque chose.' },
          ],
        },
      ],
      shots: [
        { alt: 'La maison finie vue depuis la pente, avec ses toits de tuiles, la piscine et la terrasse', caption: 'Faites glisser le bord : la pente avant, puis la maison à sa place.', before: { alt: 'La même pente sans la maison, avec de l’herbe et des arbres', labels: ['Avant', 'Après'] } },
        { alt: 'La même pente une fois creusée : trois gradins pour les niveaux et une large fouille derrière le mur amont', caption: 'Faites glisser le bord : ce qu’on creuse, une couleur par type de déblai, et ce qui reste.', before: { alt: 'La pente avant la maison, chaque déblai dans sa couleur : rouge derrière le mur, orange pour les niveaux, jaune pour la cour', labels: ['À creuser', 'Creusé'] } },
        { alt: 'Coupe de la colline et de la maison : trois niveaux qui descendent en gradins, chacun sur son déblai', caption: 'Coupe : trois niveaux, séparés d’un demi-étage.' },
        { alt: 'Coupe derrière le mur amont : gravier, drain, mur de soutènement et vide ventilé à côté de la chambre', caption: 'Le mur retient la colline. La maison se tient à côté.' },
      ],
      honest: { title: 'Une maison inventée sur une vraie pente', text: 'Le relief, la route et les voisins viennent de la carte. La maison, son jardin et son terrassement sont inventés. Les couches du sol sont supposées, car aucun sondage n’a été fait. Les murs et les talus du chantier ne sont pas calculés.' },
      limitsH: 'Ce qu’elle ne fait pas',
      limits: ['Ce n’est pas un conseil pour une vraie pente. Le sol décide, et quelqu’un doit l’étudier.', 'Elle ne montre ni l’ordre des travaux ni la rampe des engins.', 'Le relief a un point tous les quelques mètres. Un vrai chantier demande un relevé du terrain.'],
      toolWhy: 'Ouvrez votre propre maison et posez-la sur sa pente. Gratuit, sans rien envoyer.',
    },
    {
      title: 'De l’IFC à Google Earth : KMZ ou GLB, à sa place',
      seoTitle: 'IFC vers Google Earth : export KMZ ou GLB',
      seoDescription: 'Google Earth n’ouvre pas l’IFC. Exportez en KMZ pour Earth Pro ou en GLB pour le web, gratuitement dans le navigateur, au bon endroit et vers le nord.',
      excerpt: 'Google Earth n’ouvre aucun IFC. Un fichier convient à Earth Pro, un autre au web. Comment créer les deux dans le navigateur, et les trois erreurs qui laissent un bâtiment en l’air.',
      heroAlt: 'Modèle IFC d’une maison en gradins sur son versant, entourée de rues et de bâtiments de Barcelone',
      keywords: ['ifc vers google earth', 'importer ifc google earth', 'ifc vers kmz', 'ifc vers kml', 'convertir ifc en kml', 'revit vers google earth', 'archicad google earth', 'importer glb google earth', 'modèle 3d kmz'],
      faqs: [
        { q: 'Google Earth peut-il ouvrir un fichier IFC ?', a: 'Non. Google Earth Pro lit un KMZ qui contient un modèle COLLADA. Google Earth sur le web lit un GLB. Il faut d’abord convertir l’IFC.' },
        { q: 'Pourquoi mon modèle flotte-t-il, ou reste-t-il sous terre ?', a: 'Une hauteur au-dessus de la mer a été lue comme une hauteur au-dessus du terrain, ou l’inverse. Exportez d’abord sur le terrain, et changez seulement s’il vous faut le niveau exact.' },
        { q: 'Pourquoi mon modèle est-il noir dans Google Earth Pro ?', a: 'Dans notre essai, Earth Pro en espagnol lisait une couleur comme 0.7098 comme zéro, car l’espagnol écrit les décimales avec une virgule. Notre KMZ écrit les couleurs sans point décimal.' },
        { q: 'Les propriétés de l’IFC sont-elles conservées ?', a: 'Non. Le KMZ et le GLB portent des formes et des couleurs. Gardez l’IFC comme original.' },
      ],
      refNotes: ['Les fichiers 3D acceptés par Google Earth sur le web, et leurs limites. Lu le 28 décembre 2026.', 'Comment un KML place un modèle : position, hauteur et rotation.', 'Rues, bâtiments et noms autour de la maison, par ses contributeurs (ODbL).'],
      intro: ['Google Earth n’ouvre pas les fichiers IFC. Pour Google Earth Pro, le logiciel de bureau, il vous faut un KMZ. Pour Google Earth sur le web, un GLB.', 'Vous pouvez créer les deux dans le navigateur, gratuitement et sans envoyer le modèle. Le plus difficile n’est pas le format. C’est la place : position, hauteur et nord.'],
      open: ['Pour vous exercer, ', 'ouvrez cette maison sur un versant', ' et exportez-la. Sur une pente, toutes les erreurs se voient d’un coup.'],
      takeaways: ['Earth Pro lit le KMZ. Earth sur le web lit le GLB.', 'Activez la carte avant d’exporter : elle indique au fichier où se trouve le modèle.', 'Commencez par la hauteur « Sur le terrain ».', 'Les formes et les couleurs voyagent. Les classes et les propriétés, non.'],
      parts: [
        {
          h: 'Quel fichier pour quel Google Earth',
          p: ['Deux programmes portent le même nom, et ils ne lisent pas les mêmes fichiers.'],
          table: {
            headers: ['', 'Google Earth Pro', 'Google Earth sur le web'],
            rows: [
              ['Fichier', 'KMZ, avec un modèle COLLADA', 'GLB'],
              ['Place', 'Écrite dans le fichier', 'Vous le placez à la main'],
              ['Nord', 'Écrit dans le fichier', 'Déjà tourné dans notre GLB'],
              ['Pour l’envoyer', 'Un fichier par e-mail', 'Vous partagez le projet'],
            ],
          },
          after: ['Sur le web, les modèles 3D sont encore une fonction expérimentale. ', 'La page d’aide de Google', ' dit que le GLB est le seul format accepté, que les textures liées et les animations ne le sont pas, et que le métal peut mal s’afficher. Un projet avec des modèles 3D ne peut pas non plus être exporté en KML ou en KMZ.'],
        },
        {
          h: 'De l’IFC au KMZ ou au GLB, étape par étape',
          p: ['Les étapes sont les mêmes pour un modèle de Revit, d’Archicad, de Tekla ou de tout programme qui enregistre en IFC :'],
          steps: [
            { title: 'Ouvrez l’IFC et activez la carte', body: 'Si le fichier a des coordonnées, le modèle va à sa place. S’il n’en a pas, cherchez l’adresse et posez-y le modèle.' },
            { title: 'Comparez-le avec ce qui l’entoure', body: 'Les rues et les voisins doivent coïncider avec le modèle. Il est plus facile de corriger ici que plus tard.' },
            { title: 'Ouvrez Exporter et cherchez Google Earth', body: 'Choisissez « Earth Pro (KMZ) » ou « Earth web (GLB) ». Tous les modèles visibles vont dans un seul fichier : masquez ce que vous ne voulez pas envoyer.' },
            { title: 'Pour Earth Pro, ouvrez le KMZ', body: 'Un double-clic suffit. Le programme vole jusqu’au modèle.' },
            { title: 'Pour le web, importez le GLB', body: 'Dans un projet, choisissez Fichier, puis Importer un fichier. Placez ensuite le modèle avec les coordonnées affichées dans notre fenêtre. Un bouton permet de les copier.' },
          ],
        },
        {
          h: 'Première erreur : la hauteur',
          p: [['Un KML peut compter la hauteur de deux façons : ', 'depuis le terrain ou depuis la mer', '. Si votre rez-de-chaussée est à 120 mètres au-dessus de la mer et que le programme compte depuis le terrain, le bâtiment flotte à 120 mètres. Dans l’autre sens, il est enterré.'], 'C’est pourquoi nous posons les modèles sur le terrain par défaut. L’option « Au-dessus du niveau de la mer » sert pour un niveau relevé. Même alors, le relief de Google Earth peut différer du vôtre de quelques mètres, et un modèle correct peut sembler un peu haut ou un peu bas.'],
        },
        {
          h: 'Deuxième erreur : le nord',
          p: ['Beaucoup de modèles sont dessinés droits sur la feuille, et non vers le nord. Si la rotation se perd, le bâtiment finit en travers de la rue.', 'Il existe une version plus discrète de la même erreur. Les quadrillages des cartes ne sont pas exactement orientés au nord : l’écart peut être d’un ou deux degrés. Pour un bâtiment de 100 mètres, deux degrés déplacent l’extrémité de trois mètres et demi. Notre export mesure la rotation sur la carte et tient donc compte des deux.'],
        },
        {
          h: 'Troisième erreur : la taille et le poids',
          p: ['Si le modèle sort mille fois trop petit, un programme a lu des millimètres comme des mètres. Nos fichiers sont en mètres. Google propose un essai pour un modèle invisible : passer son échelle à 1000 %.', 'Le poids compte aussi. Un hôpital avec tous ses tuyaux, c’est trop pour un globe. Nous nous arrêtons à un million de triangles et laissons d’abord de côté les plus petites pièces. La fenêtre vous dit combien. Pour choisir vous-même, masquez les tuyaux et les meubles avant d’exporter.'],
        },
        {
          h: 'Ce que vous perdez, et quand le globe ne suffit plus',
          p: ['Dans Google Earth, un mur est une forme avec une couleur. Il ne sait plus qu’il est un mur, à quel étage il se trouve ni combien de temps il résiste au feu. Pour montrer où se trouve un projet, cela suffit. Pour y travailler, non.', ['Pour cela, gardez l’IFC et ', 'regardez-le sur une carte 3D', ' qui lit encore ses données. Vous pouvez cliquer sur un mur, couper le terrain ou déplacer le soleil.']],
        },
      ],
      shots: [
        { alt: 'La maison du versant à sa place sur la carte 3D, à côté de sa rue', caption: 'Le modèle à sa place, avant l’export. La maison est inventée ; le versant est réel.' },
        { alt: 'La même maison posée sur la pente, à la bonne hauteur', caption: 'Faites glisser le bord : la même maison avec une mauvaise hauteur, puis avec la bonne.', before: { alt: 'La maison suspendue au-dessus de la pente à cause d’une mauvaise hauteur', labels: ['Mauvaise hauteur', 'Sur le terrain'] } },
        { alt: 'La maison vue de haut, orientée au nord et alignée sur sa rue', caption: 'Faites glisser le bord : rotation perdue, puis rotation correcte.', before: { alt: 'La maison vue de haut, tournée de travers sur la pente', labels: ['Rotation perdue', 'Bon nord'] } },
        { alt: 'Coupe de la maison sur la carte, avec ses pièces, ses murs et le terrain derrière', caption: 'Avec l’IFC, vous pouvez encore couper la maison et demander à chaque pièce ce qu’elle est.' },
      ],
      honest: { title: 'Ce que nous avons testé', text: 'Nous avons ouvert notre KMZ dans Google Earth Pro 7.3, et le modèle était à sa place, avec ses couleurs. Nous n’avons pas vérifié pas à pas l’import du GLB sur le web : Google le décrit comme expérimental, et il peut changer. Les images viennent de notre carte, pas de Google Earth. Nous n’avons aucun lien avec Google.' },
      limitsH: 'Ce que l’export ne fait pas',
      limits: ['Il ne porte pas de textures : chaque pièce a sa couleur unie.', 'Il laisse de côté le terrain enregistré comme IfcSite, car Google Earth a le sien.', 'Il ne crée pas de KML avec le seul contour du bâtiment.'],
      toolWhy: 'Ouvrez votre IFC, activez la carte et enregistrez le KMZ. Gratuit, sans rien envoyer.',
    },
  ],
}

export const BUILT_MODEL_POSTS_FR: BlogPost[] = buildBuiltModelPosts(FR)
