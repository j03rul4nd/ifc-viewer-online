import type { BlogPost } from '../blog-posts'
import { buildLivingModelPosts, type LivingModelsText } from '../blog-living-models-en'

const FR: LivingModelsText = {
  lang: 'fr',
  category: 'Jumeaux numériques',
  posts: [
    {
      title: 'Maquette BIM d’un tunnel : ventilateurs, éclairage et capteurs en action',
      seoTitle: 'Tunnel en BIM : ventilation et capteurs',
      seoDescription: 'Six fichiers IFC d’un tunnel qui fonctionnent ensemble : les capteurs sentent l’air vicié, les ventilateurs démarrent. À ouvrir en ligne.',
      excerpt: 'Un tunnel routier est une machine. Nous en avons séparé un en six fichiers IFC, relié ses capteurs à ses ventilateurs et fait passer une journée simulée, du bouchon du matin à la fumée dans le refuge.',
      heroAlt: 'Intérieur d’un tunnel routier en IFC, avec des ventilateurs bleus en marche sous la voûte, des luminaires, des panneaux et un capteur avec sa mesure',
      keywords: ['maquette BIM tunnel', 'BIM tunnel', 'ventilation tunnel routier', 'ventilation longitudinale tunnel', 'accélérateur tunnel', 'jumeau numérique tunnel', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: 'Un fichier IFC peut-il contenir des mesures de capteurs ?', a: 'Il peut en garder l’historique. Les mesures en direct sont mieux à l’extérieur, reliées au capteur par son GlobalId. Le fichier dit de quel capteur il s’agit et où il se trouve ; la source dit ce qu’il mesure maintenant.' },
        { q: 'Quelle est la classe IFC d’un accélérateur de tunnel ?', a: 'IfcFan. Dans notre fichier, il est du type TUBEAXIAL, et le jeu de propriétés Pset_FanTypeCommon contient son débit, sa vitesse et sa puissance.' },
        { q: 'Un seul fichier pour le tunnel, ou un par métier ?', a: 'Un par métier, tous avec la même conversion cartographique. Chaque bureau répond de son fichier, et tout se met en place à l’ouverture.' },
        { q: 'Ces valeurs viennent-elles d’un vrai tunnel ?', a: 'Non. Le tunnel, le trafic, les seuils et les charges sont inventés. Le tracé de la route et la montagne sont réels.' },
      ],
      refNotes: ['La relation qui joint deux ports : ici, un capteur à son contrôleur, et le contrôleur à un ventilateur.', 'La classe qui enregistre le fonctionnement d’un objet dans le temps, mesuré ou simulé.', 'Le tracé de la route et ses environs, par leurs contributeurs (ODbL).'],
      intro: [
        'Un tunnel routier est une machine. Quand l’air se dégrade, des capteurs préviennent un contrôleur, le contrôleur lance les ventilateurs, et les ventilateurs poussent l’air dehors. La plupart des maquettes de tunnel ne montrent que les parois.',
        'Celle-ci montre la machine. Structure, chaussée, électricité, ventilation, sécurité et drainage sont six fichiers IFC, qu’une journée simulée parcourt en quatre minutes.',
      ],
      open: ['Vous pouvez ', 'ouvrir le tunnel en action', ' dans votre navigateur, sans compte. La journée est simulée et le tunnel inventé ; la montagne autour est réelle.'],
      takeaways: [
        'Chaque valeur appartient à un objet : une mesure à son capteur, une marche à son ventilateur, une charge au transformateur.',
        'L’IFC dit ce qui est relié à quoi. La valeur en direct reste dehors et se rattache par le GlobalId.',
        'Les 136 luminaires du tunnel réunis consomment moins de la moitié d’un seul accélérateur.',
        'Vous pouvez mettre vos mesures sur votre maquette de la même façon.',
      ],
      parts: [
        {
          h: 'Six fichiers, un tunnel',
          p: ['Personne ne livre un tunnel d’un seul bloc. Chaque métier remet son fichier, et la machine ne marche que s’ils concordent. Les nôtres décrivent 340 mètres du même tube, avec la même conversion cartographique.'],
          table: {
            headers: ['Fichier', 'Contenu', 'Éléments'],
            rows: [
              ['Structure', 'Revêtement, mur de tête, portes, garde-corps et boulons des panneaux', '91'],
              ['Chaussée', 'Revêtement routier, bordures, marquages et panneaux', '94'],
              ['Électricité', '184 luminaires, 9 tableaux, un transformateur, chemins de câbles et conduits', '471'],
              ['Ventilation', '10 accélérateurs, 16 capteurs, 4 volets de désenfumage, une gaine et un contrôleur', '52'],
              ['Sécurité', 'Réseau incendie, bornes, signaux de voie, caméras et postes de secours', '128'],
              ['Drainage', 'Avaloirs, regards et tuyaux', '71'],
            ],
          },
        },
        {
          h: 'L’air : qui remarque, qui agit',
          p: [
            'Quatre groupes de capteurs sont fixés à la paroi. Chacun mesure le monoxyde de carbone, le dioxyde d’azote, la visibilité et la vitesse de l’air. Le trafic dégrade l’air au fil du tube, donc le dernier groupe lit plus que le premier.',
            ['Dans le fichier, ce ne sont pas des boîtes isolées. Chaque capteur a un port ', 'relié à un port du contrôleur', ', et le contrôleur est relié aux dix ventilateurs et aux quatre volets. Trente signaux en tout. En sélectionnant un ventilateur, vous pouvez savoir qui le commande.'],
          ],
        },
        {
          h: 'Un bouchon à huit heures du matin',
          p: ['C’est le moment à regarder. L’horloge part de minuit et une heure dure dix secondes.'],
          steps: [
            { title: 'Le trafic ralentit', body: 'Juste avant huit heures, les voitures avancent au pas. Les signaux de voie passent à l’orange. Une voiture au pas reste plus longtemps dans le tube et charge davantage l’air.' },
            { title: 'Les capteurs montent, l’un après l’autre', body: 'Celui de l’entrée reste vert. Plus loin ils passent à l’orange, et le plus profond au rouge. La mesure flotte à côté de chacun.' },
            { title: 'Les ventilateurs répondent par paliers', body: 'D’abord quatre, puis six, et les dix quand cela ne suffit pas. En marche ils sont bleus, et la vitesse de l’air monte avec eux.' },
            { title: 'Le contrôleur attend', body: 'Quand l’air redevient sain, les ventilateurs ne s’arrêtent pas aussitôt. Sinon, ils démarreraient et s’arrêteraient toute la matinée.' },
          ],
        },
        {
          h: 'Où va l’énergie',
          p: [
            'Le transformateur porte la somme de tout le reste, et vous pouvez la vérifier. Dans le fichier, un luminaire du tunnel prend 60 watts et il y en a 136 : 8,2 kilowatts à plein régime. Un accélérateur prend 22 kilowatts et il y en a dix : 220.',
            'Ce ne sont donc pas les luminaires qui dimensionnent ce transformateur. Ce sont les ventilateurs, aux rares moments de la journée où ils tournent tous. Une liste d’équipements dirait la même chose, mais ici vous le voyez arriver.',
            'L’éclairage a sa propre journée. Près de l’entrée il suit la lumière du dehors, pour que l’œil s’habitue à l’obscurité. Plus loin, ce n’est pas nécessaire.',
          ],
        },
        {
          h: '14 h 30 : de la fumée dans le refuge',
          p: ['Une camionnette s’arrête, de la fumée sort du moteur. Quatre fichiers doivent maintenant concorder au même instant.'],
          list: [
            'Ventilation : les dix ventilateurs tournent et les volets au-dessus du refuge s’ouvrent.',
            'Sécurité : les voies se ferment et les panneaux des postes de secours s’allument en vert.',
            'Électricité : tous les luminaires passent à fond, quelle que soit l’heure.',
            'Structure : les portes sont là où les panneaux le disent. Autant le vérifier avant que quelqu’un ne construise.',
          ],
          after: 'C’est un schéma de l’idée, pas une étude incendie. Il montre quels objets doivent réagir, pas si la fumée partirait.',
        },
        {
          h: 'Quel objet porte quelle valeur',
          p: ['Les jeux de propriétés sont ceux de la norme : un autre logiciel peut donc les lire aussi.'],
          table: {
            headers: ['Objet', 'Classe', 'Fixe, dans le fichier', 'Change dans la journée'],
            rows: [
              ['Accélérateur', 'IfcFan', 'Débit, vitesse et puissance', 'En marche ou arrêté'],
              ['Capteurs d’air', 'IfcSensor', 'Ce qu’il mesure et où il est', 'La mesure'],
              ['Contrôleur', 'IfcController', 'Ses trois seuils, inventés', 'Niveau 0 à 3'],
              ['Volet de désenfumage', 'IfcDamper', 'Quand il s’ouvre', 'Ouvert ou fermé'],
              ['Luminaire', 'IfcLightFixture', 'Watts', 'Part du plein éclairage'],
              ['Transformateur', 'IfcTransformer', 'Tensions et puissance, 400 kVA', 'Charge'],
            ],
          },
          after: ['La norme a aussi une classe pour ', 'l’enregistrement d’un fonctionnement dans le temps', '. Notre visionneuse ne la lit pas encore : les valeurs qui changent viennent donc de l’extérieur du fichier.'],
        },
        {
          h: 'Faites-le avec vos capteurs',
          p: ['Il faut une source, une règle et un élément. Pour cela, la visionneuse n’envoie votre maquette nulle part.'],
          steps: [
            { title: 'Ouvrez votre IFC', body: 'Vos capteurs devraient avoir une classe et un nom. S’ils sont tous des IfcBuildingElementProxy, vous pouvez encore les choisir à la main.' },
            { title: 'Ajoutez la source', body: 'Une adresse qui renvoie vos mesures en JSON ou en CSV, ou un serveur MQTT. Indiquez la fréquence des demandes.' },
            { title: 'Reliez une mesure à un élément', body: 'Choisissez l’appareil dans la source et l’élément dans la maquette.' },
            { title: 'Écrivez la règle', body: 'Par exemple : au-dessus de cette valeur, orange. Dès lors la couleur change seule, et la mesure peut flotter à côté de l’élément.' },
          ],
        },
      ],
      shots: [
        { alt: 'Intérieur du tunnel IFC la nuit, avec des luminaires sous la voûte et des capteurs verts', caption: 'Minuit dans le tunnel. Peu de trafic, air sain, éclairage réduit. Valeurs simulées.' },
        { alt: 'Capteurs sur la paroi du tunnel avec leur mesure à côté : 14 ppm en vert près de l’entrée, 26 ppm en orange plus loin', caption: 'Les capteurs pendant le bouchon, chacun avec sa mesure. Valeurs simulées sur des équipements inventés.' },
        { alt: 'Accélérateurs bleus sous la voûte du tunnel IFC, les signaux de voie orange annonçant un trafic lent', caption: 'Les ventilateurs en marche sont bleus. Valeurs simulées.' },
        { alt: 'Transformateur et tableaux du tunnel IFC dans leur local à côté du tube, la charge flottant au-dessus', caption: 'Le local du transformateur. La charge est la somme des luminaires, des ventilateurs et du reste. Valeurs simulées.' },
        { alt: 'Refuge du tunnel IFC avec les volets de désenfumage ouverts en orange et les panneaux de secours en vert', caption: 'Fumée dans le refuge : volets ouverts, voies fermées, panneaux allumés. Un schéma de l’idée, pas une étude incendie.' },
      ],
      honest: { title: 'Un tunnel inventé, une journée inventée', text: 'Il y a un tunnel sous ce col, et ce n’est pas celui-ci. Nous avons dessiné le nôtre avec des dimensions courantes et inventé le trafic, les seuils et les charges. N’utilisez aucun de ces chiffres pour un projet.' },
      limitsH: 'Ce que cela ne fait pas',
      limits: [
        'Ce n’est pas une étude de ventilation. L’air est une simple somme sur quatre tronçons du tube.',
        'Les ventilateurs changent de couleur mais ne tournent pas.',
        'La visionneuse affiche des mesures. Elle n’envoie d’ordre à aucun équipement.',
      ],
      toolWhy: 'Ouvrez votre tunnel, ou l’un de ses fichiers. Gratuit, et rien n’est envoyé.',
    },
    {
      title: 'Des trains en direct dans une station IFC : Tokyo sous la rue',
      seoTitle: 'Station en BIM avec les trains de Tokyo',
      seoDescription: 'Une station IFC sous une rue de Tokyo, avec des trains qui suivent les vrais. Ce qui est en direct, ce qui est calculé, comment les quais réagissent.',
      excerpt: 'Nous avons ouvert une rue de Shinjuku et placé dessous une station IFC. Les trains à quai suivent les vrais, grâce aux données ouvertes, et le dallage et les écrans réagissent à leur arrivée.',
      heroAlt: 'Rue de Shinjuku ouverte sur la maquette IFC d’une station, avec un train à quai et des tours au-dessus',
      keywords: ['BIM ferroviaire', 'maquette BIM gare', 'jumeau numérique ferroviaire', 'carte métro Tokyo 3D', 'trains Tokyo temps réel', 'carte des trains en direct', 'station IFC', 'ODPT'],
      faqs: [
        { q: 'Les trains sont-ils exactement là où je les vois ?', a: 'Pas au mètre près. La source dit à quelle station se trouve un train, ou entre quelles deux. La visionneuse calcule le mouvement entre elles, avec l’accélération et le freinage d’un vrai train.' },
        { q: 'Pourquoi la station est-elle vide ?', a: 'Il fait peut-être nuit à Tokyo, et le métro est fermé. Appuyez sur le bouton qui rejoue le matin enregistré. L’étiquette dit alors que c’est un enregistrement, et de quel jour.' },
        { q: 'Faut-il une clé pour les données ?', a: 'Pas pour cette source de Toei. D’autres exploitants japonais demandent de s’inscrire d’abord.' },
        { q: 'Est-ce la vraie station ?', a: 'Le lieu, les voies et les quais viennent de la carte. Les salles et les profondeurs sont des valeurs courantes, dessinées par nous. Ce n’est pas un relevé.' },
      ],
      refNotes: ['À quelle station se trouve chaque train, ou entre quelles deux. CC BY 4.0.', 'Rues, voies, quais et bâtiments, par leurs contributeurs (ODbL).'],
      intro: [
        'Les trains de cette station suivent les vrais. Toei publie où se trouve chaque train de son métro, et la visionneuse le déplace le long du quai de notre maquette IFC.',
        'Au-dessus passe une rue de Shinjuku, au pied des tours du Gouvernement métropolitain. Nous l’avons ouverte pour que vous puissiez regarder dedans.',
      ],
      open: ['Vous pouvez ', 'ouvrir la station et attendre un train', '. Tout se passe dans le navigateur, sans compte.'],
      takeaways: [
        'Une ligne de données ouvertes suffit à faire passer un train dans un bâtiment.',
        'La source donne une station ou un tronçon. Le mouvement entre les deux est calculé, et nous le disons.',
        'Le dallage et les écrans sont des objets IFC : une règle peut les faire réagir à un train.',
        'Quand Tokyo dort, vous pouvez rejouer un matin enregistré, avec sa date à l’écran.',
      ],
      parts: [
        {
          h: 'Une station est un bâtiment sous une rue',
          p: [
            'Sur la plupart des cartes, une station de métro est un point avec un nom. Ici elle a quatre niveaux : la rue, les couloirs, la salle des billets et les quais. La maquette compte environ 1 300 objets, des portillons aux ascenseurs.',
            'Le sol ne s’ouvre que là où se trouve la station, et vous ne perdez jamais la rue de vue. C’est ce qui sert à quiconque conçoit sous terre : vous voyez ce que vous avez au-dessus.',
          ],
        },
        {
          h: 'Ce qui est en direct, ce qui est calculé',
          p: [['Toutes les 30 secondes, la visionneuse interroge ', 'la source ouverte de Toei', '. Des informations de nature différente se rejoignent à l’écran, et elles ne sont pas aussi sûres les unes que les autres.']],
          table: {
            headers: ['Ce que vous voyez', 'D’où cela vient'],
            rows: [
              ['Quels trains circulent, sur quelle ligne et dans quel sens', 'En direct, de la source'],
              ['Le retard d’un train', 'En direct, de la source'],
              ['La station où il est, ou les deux entre lesquelles il roule', 'En direct, de la source'],
              ['Sa place sur la voie entre deux stations', 'Calculée par la visionneuse'],
              ['Le quai qu’il utilise', 'Déduit de son sens et des voies de la carte'],
              ['La profondeur des voies et la forme des salles', 'Valeur de démonstration, courante'],
            ],
          },
        },
        {
          h: 'La station répond',
          p: ['Voir passer un train est agréable. Cela devient utile quand le bâtiment le sait. Nous avons donc relié les dalles podotactiles et les écrans de départ de chaque quai à la voie voisine.'],
          list: [
            'Orange : un train arrive à ce quai.',
            'Vert : un train est à l’arrêt ici.',
            'Sans couleur : la voie est libre.',
          ],
          after: 'Dans l’un de vos projets, ce pourrait être l’ascenseur qui dessert ce quai, la ventilation de la salle ou l’équipe de nettoyage. La règle est la même.',
        },
        {
          h: 'Quand Tokyo dort',
          p: ['Le métro ferme la nuit, et une station vide n’explique rien. Nous avons donc enregistré un matin, celui du lundi 28 décembre 2026, que vous pouvez rejouer quand vous voulez. Il garde son heure et sa date, et l’étiquette dit Enregistré. Il ne se fait jamais passer pour du direct.'],
        },
        {
          h: 'Faites-le avec votre station',
          p: [['Cet article n’explique pas la source elle-même. Pour cela, lisez ', 'comment nous avons relié les données de transport de Tokyo', '. Avec votre propre maquette, il y a quatre étapes :']],
          steps: [
            { title: 'Mettez la station à sa place', body: 'Avec sa conversion cartographique, ou à la main. Les voies de la carte devraient longer vos quais.' },
            { title: 'Activez les trains', body: 'Choisissez une source en direct si votre ville en a une. Sinon, des trains simulés circulent sur les voies de la carte, et l’étiquette le dit.' },
            { title: 'Donnez leur hauteur aux rails', body: 'Une carte ne sait pas à quelle profondeur est une voie. Votre maquette, si.' },
            { title: 'Reliez un quai à sa voie', body: 'Choisissez les éléments qui doivent réagir et la couleur de chaque état.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku vu du ciel, le sol ouvert au-dessus d’une station IFC et les tours autour', caption: 'La station sous sa rue. Lieu et contours viennent de la carte ; salles et profondeurs sont des valeurs courantes.' },
        { alt: 'Quai de la station IFC avec une rame de métro à l’arrêt', caption: 'Sur le quai. Le train suit un vrai train ; la station est notre maquette.' },
        { alt: 'Dalles podotactiles et écrans de départ du quai IFC en orange à l’approche d’un train', caption: 'Orange : un train arrive à ce quai.' },
        { alt: 'Le même quai avec dallage et écrans en vert et un train à l’arrêt', caption: 'Vert : le train est là.' },
        { alt: 'La même station pendant le matin enregistré, avec l’étiquette qui le dit', caption: 'Le matin enregistré du 28 décembre 2026, avec son étiquette.' },
      ],
      honest: { title: 'Données ouvertes, maquette à nous', text: 'Toei et ODPT publient les données des trains et n’ont aucun lien avec cette page. La station est une démonstration dessinée sur les voies de la carte. Ne vous en servez ni pour vous orienter ni pour prendre un train.' },
      limitsH: 'Ce que cela ne fait pas',
      limits: [
        'Ce n’est pas un horaire. Pour votre trajet, utilisez le service de l’exploitant.',
        'Seuls les trains publiés par Toei apparaissent. D’autres compagnies desservent aussi Shinjuku.',
        'Le nombre de voyageurs n’est pas indiqué. La source utilisée ne le donne pas.',
      ],
      toolWhy: 'Ouvrez l’IFC de votre station ou de votre bâtiment. Gratuit, et rien n’est envoyé.',
    },
  ],
}

export const LIVING_MODEL_POSTS_FR: BlogPost[] = buildLivingModelPosts(FR)
