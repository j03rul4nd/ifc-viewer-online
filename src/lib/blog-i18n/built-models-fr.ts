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
  ],
}

export const BUILT_MODEL_POSTS_FR: BlogPost[] = buildBuiltModelPosts(FR)
