// The viewer performance post in français. Structure comes from
// buildPerformancePosts() in blog-performance-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildPerformancePosts, type PerformanceText } from '../blog-performance-en'

const T: PerformanceText = {
  lang: 'fr',
  category: 'Outils & comparatifs',
  title: 'Ce qui rend une visionneuse IFC rapide dans le navigateur, avec nos propres mesures',
  seoTitle: 'Visionneuse IFC rapide en ligne : que faut-il tester ?',
  seoDescription: 'Ce qui rend une visionneuse IFC rapide ou lente : ouverture, rotation, repos et mémoire sur mobile, avec nos mesures et un test de cinq minutes.',
  excerpt: 'Toutes les visionneuses IFC se disent rapides. Voici de quoi ce « rapide » est fait, ce que nous avons mesuré sur la nôtre, ce que nous n’avons pas pu prouver, et un test de cinq minutes pour n’importe quelle visionneuse avec votre propre maquette.',
  heroAlt: 'Maquette IFC de l’Hotel Vela ouverte dans le navigateur avec IFC Viewer Online',
  keywords: ['visionneuse IFC rapide', 'visionneuse IFC lente', 'performance visionneuse IFC', 'visionneuse BIM en ligne rapide', 'visionneuse IFC grosses maquettes', 'ouvrir IFC sur iPhone', 'fast IFC viewer', 'IFC viewer performance'],
  faqs: [
    { q: 'Quelle est la visionneuse IFC la plus rapide ?', a: 'Nous n’avons pas trouvé de test indépendant qui les compare avec les mêmes fichiers et les mêmes ordinateurs, nous ne revendiquons donc pas le titre. Faites le test de cinq minutes de cet article sur deux ou trois visionneuses avec votre plus grosse maquette : cette réponse vaut mieux que n’importe quel classement.' },
    { q: 'Pourquoi ma visionneuse IFC est-elle lente ?', a: 'Cela dépend du moment. Lente à l’ouverture : le fichier est en cours de conversion en géométrie 3D. Lente en rotation : trop de pixels ou trop d’objets pour la puce graphique. Lente tout le temps, ventilateur en marche : la visionneuse dessine peut-être alors que rien ne bouge.' },
    { q: 'Une visionneuse IFC dans le navigateur utilise-t-elle ma carte graphique ?', a: 'Oui, par WebGL. Sur un portable doté de deux puces graphiques, le navigateur peut choisir la moins puissante ; les réglages graphiques du système d’exploitation permettent de décider. La première conversion d’un IFC dépend surtout du processeur et de la mémoire.' },
    { q: 'Puis-je ouvrir un gros fichier IFC sur un iPhone ?', a: 'Parfois. La limite est la mémoire, pas la vitesse. À partir de 120 Mo, notre visionneuse demande confirmation avant de convertir un fichier sur un téléphone ou une tablette, car la page pourrait se fermer. Sur un ordinateur, elle ne demande rien.' },
    { q: 'Mes fichiers sont-ils envoyés pour accélérer la visionneuse ?', a: 'Non. L’IFC est converti sur votre propre appareil et le résultat y est conservé, dans un stockage privé du navigateur. C’est pour cela que la deuxième ouverture est plus rapide.' },
  ],
  refNotes: [
    'Un ingénieur de WebKit décrit une limite souple d’environ 1,5 Go par page sur iPhone, plus basse sur les modèles qui ont moins de mémoire.',
    'Un développeur signale des pages arrêtées à 2 Go sur un iPhone 17 Pro. Apple n’a pas confirmé ce chiffre.',
    'Un développeur signale des pages qui s’arrêtent sans l’avertissement dont un site aurait besoin pour réagir.',
    'Le stockage privé du navigateur où est conservée la maquette convertie.',
  ],
  intro: [
    'Une visionneuse peut ouvrir une maquette rapidement puis saccader quand vous la faites tourner. Une autre tourne avec fluidité, mais laisse le ventilateur en marche pendant que vous lisez une propriété. « Rapide » désigne plusieurs choses différentes, et chacune a sa propre cause.',
    'Nous venons de revoir la façon dont notre visionneuse utilise la puce graphique, le processeur et la mémoire de chaque appareil. Voici ce que nous avons appris, avec les chiffres qui sont bons et ceux qui n’ont rien tranché.',
  ],
  takeaways: [
    'Ouvrir, tourner, rester au repos et la mémoire sont des problèmes distincts. Testez-les séparément.',
    'La deuxième ouverture de la même maquette a pris 0,70 s au lieu de 3,39 s dans notre test, parce que la conversion est conservée.',
    'Sur un téléphone, la limite est la mémoire, pas la vitesse. Une bonne visionneuse vous prévient avant que la page se ferme.',
    'Ne croyez personne qui se dit « la visionneuse la plus rapide », nous compris. Testez avec votre propre maquette : cinq minutes suffisent.',
  ],
  partsH: 'Lente, mais à quel moment ? Cinq problèmes différents',
  partsTable: {
    headers: ['Ce que vous remarquez', 'Ce qu’il y a derrière', 'Ce que fait une bonne visionneuse'],
    rows: [
      ['La première ouverture est longue', 'L’IFC est du texte, à convertir en géométrie 3D', 'Convertit en arrière-plan, pour que la page réponde toujours'],
      ['La deuxième ouverture est aussi longue', 'La conversion a été jetée', 'Conserve la maquette convertie sur votre appareil'],
      ['L’image saccade en rotation', 'Trop de pixels ou d’objets par image', 'Dessine moins de pixels en mouvement et tous au repos'],
      ['Le ventilateur tourne alors que rien ne bouge', 'La même image est dessinée sans arrêt', 'Cesse de dessiner jusqu’au prochain changement'],
      ['La page se ferme ou se recharge toute seule', 'Le navigateur n’avait plus de mémoire pour cette page', 'Fixe des limites selon l’appareil et demande avant un fichier risqué'],
    ],
  },
  openH: 'Ouvrir : convertir une fois, puis réutiliser',
  open1: ['Un fichier IFC décrit un bâtiment ; il ne contient pas de triangles prêts à dessiner. Le convertir est la partie coûteuse. Notre visionneuse le fait une fois, en arrière-plan, et conserve le résultat dans un ', 'stockage privé du navigateur', ' sur votre appareil. À la prochaine ouverture du même fichier, cette étape est sautée.'],
  openBars: {
    title: 'Temps avant de voir la maquette à l’écran',
    labels: ['Une maquette, première fois', 'Une maquette, deuxième fois', 'Trois maquettes, première fois', 'Trois maquettes, deuxième fois'],
    caption: 'Maquette d’exemple Hotel Vela : architecture 5,2 Mo, structure 1,4 Mo, CVC/MEP 0,2 Mo. Médiane de trois passages dans Chromium sur un ordinateur à 12 cœurs et 16 Go, 24 septembre 2026, version de développement. Moins, c’est mieux.',
  },
  open2: 'Ce sont de petits fichiers : regardez l’écart entre la première et la deuxième fois, pas les secondes. Une grosse maquette prend bien plus de temps la première fois. Si vous effacez les données du navigateur, vous repartez de la première fois.',
  turnH: 'Tourner : moins de pixels pendant le mouvement',
  turn1: 'Un écran moderne compte plusieurs millions de pixels, et la puce graphique doit les remplir à chaque image. Pour 60 images par seconde, elle dispose de 16,7 millisecondes par image. Voici ce que coûtait une maquette de 66 Mo sur une puce Intel intégrée, sans carte graphique dédiée :',
  turnBars: {
    title: 'Temps graphique par image, maquette de 66 Mo',
    labels: ['Pleine résolution (2×)', 'Réduite (1,4×)', 'De base (1×)'],
    caption: 'Mesuré sur la puce graphique en 1920×1080, 22 décembre 2026. Entre parenthèses : pixels dessinés par point d’écran sur chaque axe. Moins, c’est mieux.',
  },
  turn2: 'Quand les images sont lentes, notre visionneuse baisse donc la résolution uniquement pendant le mouvement, et redessine la maquette nette dès que vous vous arrêtez. Si une baisse fait gagner moins de 8 %, elle est annulée : une image plus floue qui n’est pas plus rapide n’aide personne.',
  turnNote: 'Cela ne règle pas tout. Avec une très grosse maquette, le processeur limite aussi la vitesse, et moins de pixels n’y change rien. Dans nos tests, la maquette de 5 Mo tournait nettement mieux ; avec celle de 66 Mo, deux passages se sont contredits, nous n’annonçons donc aucun gain.',
  restH: 'Au repos : ne pas redessiner la même image',
  rest1: 'Devant une maquette, on passe surtout du temps à lire : une propriété, une liste, un commentaire. Beaucoup de logiciels 3D continuent alors de dessiner la même image. Le nôtre dessine désormais quand la caméra ou la maquette change, avec une vérification lente au cas où quelque chose aurait échappé.',
  restBars: {
    title: 'Images dessinées par seconde quand rien ne bouge',
    labels: ['Maquette de 5 Mo, avant', 'Maquette de 5 Mo, maintenant', 'Maquette de 66 Mo, avant', 'Maquette de 66 Mo, maintenant'],
    caption: 'Premier de deux passages sur un portable occupé à d’autres tâches, 22 décembre 2026. Au second : de 15 à 1 et de 10 à 2,5. Nous n’avons pas mesuré l’autonomie de la batterie. Moins, c’est mieux.',
  },
  phoneH: 'iPhone, iPad et Android : la limite est la mémoire',
  phone1: ['Sur un téléphone, le problème n’est généralement pas la vitesse. Un ingénieur de WebKit décrit ', 'une limite souple d’environ 1,5 Go par page', ' sur iPhone, et un développeur signale des ', 'pages arrêtées à 2 Go', ' sur un iPhone 17 Pro. Un autre signale que la page peut s’arrêter ', 'sans aucun avertissement pour le site', '. Safari la recharge alors, la même maquette s’ouvre, et cela peut recommencer. Nous avons donc changé ce que fait la visionneuse sur téléphone et tablette :'],
  phoneList: [
    'Elle garde moins de géométrie en mémoire que sur un ordinateur.',
    'À partir de 60 Mo, elle ne valide pas le fichier automatiquement : vous appuyez sur Valider quand vous le souhaitez.',
    'À partir de 120 Mo, elle demande avant de convertir. Vous pouvez continuer avec « Essayer quand même ».',
    'Si la page s’est fermée avec une maquette ouverte, elle revient dans un mode plus léger. Si cela se reproduit aussitôt, elle s’arrête et vous décidez.',
    'Si le navigateur lui retire la puce graphique, la maquette est reconstruite avec la même caméra, les éléments masqués et les couleurs.',
  ],
  shot: {
    alt: 'Avertissement d’IFC Viewer Online sur un téléphone : l’appareil n’a peut-être pas assez de mémoire pour un fichier IFC de 130 Mo, avec le bouton Essayer quand même',
    caption: 'La question posée pour un fichier de 130 Mo, avec le bouton « Essayer quand même ». Visionneuse réelle avec l’écran d’un iPhone 14 Pro émulé ; fichier de test complété jusqu’à cette taille.',
  },
  testH: 'Tester n’importe quelle visionneuse IFC en cinq minutes',
  test1: 'Prenez votre plus grosse maquette, le même ordinateur et le même navigateur, les autres logiciels fermés. Cela vaut pour toutes les visionneuses, pas seulement la nôtre.',
  steps: [
    { title: 'Ouvrez la maquette et chronométrez', body: 'Comptez jusqu’au moment où vous pouvez faire tourner le bâtiment, pas jusqu’à la fin de la barre de progression. Ajoutez l’envoi si la visionneuse transmet le fichier à un serveur.' },
    { title: 'Essayez d’utiliser la page pendant ce temps', body: 'Ouvrez un menu pendant le chargement. Si rien ne répond, la visionneuse fait le travail au même endroit que le dessin de la page.' },
    { title: 'Fermez l’onglet et rouvrez la maquette', body: 'Si la deuxième fois prend autant de temps que la première, la conversion n’est pas conservée.' },
    { title: 'Faites tourner toute la maquette, puis approchez-vous', body: 'La vue complète contient le plus d’objets. Dans une pièce il y en a moins, mais ils remplissent davantage l’écran. La maquette devrait suivre votre main dans les deux cas.' },
    { title: 'Laissez-la immobile une minute', body: 'Regardez le moniteur système, ou le gestionnaire de tâches du navigateur dans Chrome et Edge. L’activité devrait tomber presque à zéro.' },
    { title: 'Recommencez sur votre téléphone', body: 'Prenez la maquette que vous ouvririez vraiment sur le chantier. Regardez si la visionneuse vous prévient ou si la page se ferme sans rien dire.' },
  ],
  compare: ['Vous pouvez aussi comparer notre visionneuse avec elle-même. Ouvrez l’', 'hôtel d’exemple tel qu’il fonctionne aujourd’hui', ' et la ', 'même maquette sans ces améliorations du dessin', '. Sur un ordinateur puissant, vous ne verrez peut-être aucune différence, et c’est aussi un résultat valable.'],
  otherH: 'Quand un autre outil vous convient mieux',
  otherList: [
    'Des maquettes fédérées de plusieurs centaines de Mo sur un téléphone : prenez un ordinateur, ou un service qui prépare la maquette sur son serveur.',
    'Un ordinateur avec peu de mémoire et de très gros fichiers tous les jours : un logiciel de bureau n’est pas freiné par les limites de mémoire d’un onglet.',
    'Un fichier plus lourd qu’il ne devrait : allégez-le d’abord. Cela aide dans toutes les visionneuses.',
  ],
  otherMore: ['Si votre fichier ne s’ouvre pas du tout, commencez par ', 'pourquoi les gros fichiers IFC font planter le navigateur', '.'],
  otherCompare: ['Pour choisir selon les fonctions et le prix, voyez le ', 'comparatif des visionneuses IFC gratuites', '.'],
  limitsH: 'Ce que nous n’avons pas prouvé',
  limits: [
    'Nous n’avons pas testé sur un iPhone physique. Nous avons utilisé le moteur de Safari avec un profil d’iPhone sur un ordinateur, ce qui ne reproduit pas la limite de mémoire d’Apple.',
    'Nous n’avons pas comparé nos temps avec ceux d’autres visionneuses.',
    'Nos chiffres viennent de quelques maquettes et d’ordinateurs sous Linux. Les vôtres seront différents.',
  ],
  toolWhy: 'Ouvrez votre plus grosse maquette et faites le test. C’est gratuit, sans compte, et le fichier reste sur votre appareil.',
}

export const PERFORMANCE_POSTS_FR: BlogPost[] = buildPerformancePosts(T)
