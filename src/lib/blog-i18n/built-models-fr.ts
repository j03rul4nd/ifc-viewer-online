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
  ],
}

export const BUILT_MODEL_POSTS_FR: BlogPost[] = buildBuiltModelPosts(FR)
