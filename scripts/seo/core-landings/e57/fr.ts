import type { PageCopy } from '../types'

export const e57: PageCopy = {
  title: 'Visionneuse E57 en ligne — gratuite, avec votre IFC',
  desc: 'Ouvrez des scans laser E57 dans le navigateur : tous les scans à leur position, en couleur. Lisez les coordonnées, ajoutez l’IFC. L’E57 n’est pas téléversé.',
  nav: 'Visionneuse E57',
  kicker: 'E57 (ASTM E2807) · Tous les scans du fichier · Sans compte · Gratuit',
  h1: ['Visionneuse E57', 'dans le navigateur, avec votre IFC à côté du relevé'],
  lead: 'Oui, vous pouvez ouvrir un E57 sans rien installer : ajoutez-le à la visionneuse et vous voyez tous les scans du fichier à leur position, avec leur couleur. Cliquez un point pour lire ses coordonnées, mesurez des distances sur le relevé, puis ajoutez la maquette IFC. L’E57 est lu dans l’onglet de votre navigateur et n’est pas téléversé.',
  cta: 'Ouvrir la visionneuse',
  cta2: 'ou ouvrir un relevé d’exemple (LAS) avec son IFC',
  note: 'Sans compte. L’IFC ajouté à côté du relevé peut peser jusqu’à 1,5 Go.',
  shots: [
    { alt: 'Scan laser E57 d’une salle d’essais industrielle dans la visionneuse du navigateur : bras robotisés, bureaux, écrans et chaises dans leur couleur réelle, avec le panneau du nuage de points indiquant 4,9 millions de points, E57 et les boutons de couleur', cap: 'Un E57 de 73,8 Mo issu d’un Leica BLK360, avec 4 896 310 points. Intensité et Classification sont grisées car ce fichier n’en contient pas. Source du relevé :' },
    { alt: 'Vue rapprochée d’un poste robotisé dans un scan E57, avec l’onglet Analyser ouvert à droite : position dans la scène, coordonnées du fichier et distance à la caméra d’un point cliqué', cap: 'Un point du poste robotisé : sa position dans la scène, ses coordonnées dans le fichier et sa distance à la caméra. Source du relevé :' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Comment l’ouvrir', h2: 'De l’E57 au relevé avec son IFC, en quatre étapes',
      steps: [
        ['Ajouter le relevé', 'Déposez le fichier E57 sur la [page d’accueil](viewer), ou cliquez-y sur « Ouvrir un fichier IFC » et choisissez-le. La visionneuse s’ouvre avec le relevé.'],
        ['Le colorer', 'Dans l’onglet Apparence, choisissez Couleur du relevé, Intensité, Hauteur ou Classification. Un mode pour lequel le fichier n’a pas de données est grisé.'],
        ['Lire et mesurer', 'Dans l’onglet Analyser, cliquez sur « Cliquer un point » pour obtenir ses coordonnées. Dans le même onglet, vous pouvez ne garder qu’une tranche de hauteur, par exemple pour voir le plan de la salle. Distance, surface et angle s’accrochent aux points du relevé.'],
        ['Ajouter l’IFC', 'Déposez la maquette sur la vue. Si le relevé était là en premier, cliquez sur « Relancer l’alignement » dans l’onglet Position.'],
      ],
    },
    {
      kind: 'cols', label: 'Ce qui est lu', h2: 'Ce que la visionneuse lit dans un E57, et ce qu’elle laisse',
      cols: [
        { h: 'Elle lit', items: [
          'Tous les scans du fichier, chacun avec sa position et sa rotation.',
          'Les points en coordonnées cartésiennes ou sphériques.',
          'La couleur, l’intensité et la classification, si le fichier en contient. Les points sans couleur sont dessinés en gris.',
          'Le système de coordonnées, si le fichier le déclare. L’unité est le mètre et Z pointe vers le haut, comme le fixe la norme.',
        ] },
        { h: 'Elle laisse', items: [
          'Les photos stockées dans l’E57. Seuls les points sont affichés.',
          'Les points que le scanner a marqués comme non valides.',
          'Une partie des points au-delà de 20 millions : ils sont réduits uniformément sur tous les scans, et le panneau indique combien sont affichés.',
          'Les fichiers endommagés : la visionneuse vérifie le fichier en le lisant et vous dit s’il est endommagé ou incomplet.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Coordonnées', h2: 'Lire les coordonnées de n’importe quel point', sub: 'Cela fonctionne avec le relevé seul, sans maquette chargée. Vous pouvez copier les coordonnées ou couper le relevé à cette hauteur.' },
    {
      kind: 'text', label: 'Avec la maquette', h2: 'Réunir l’IFC et l’E57',
      ps: [
        'Si l’E57 déclare le même système de coordonnées que l’IFC, le relevé se pose sur la maquette. Beaucoup d’E57 n’en déclarent aucun : le relevé est alors centré sur la maquette avec un avertissement, et vous le déplacez et le tournez dans l’onglet Position.',
        'Vous pouvez mesurer distances, surfaces et angles sur le relevé, avec ou sans IFC. L’outil prend le point du relevé le plus proche du curseur ; approchez-vous donc avant de cliquer : de loin, il peut prendre un point situé derrière celui que vous vouliez.',
        'Si votre fichier est un LAS, un LAZ ou un COPC, voyez la [visionneuse LAS et LAZ](las).',
      ],
    },
  ],
  faq: [
    ['Mon E57 est-il téléversé ?', 'Non. Il est lu dans l’onglet de votre navigateur. L’IFC ajouté à côté n’est pas téléversé, sauf si vous choisissez de l’envoyer ou de le convertir.'],
    ['Quelle taille peut avoir l’E57 ?', 'La visionneuse garde jusqu’à 20 millions de points et réduit le reste uniformément. Nous l’avons essayée avec un E57 de 73,8 Mo et 4 896 310 points. Un très gros fichier dépend de la mémoire de votre ordinateur.'],
    ['Affiche-t-elle les photos panoramiques ?', 'Non. Elle lit les points et leur couleur, et laisse de côté les images stockées dans le fichier.'],
    ['Puis-je ouvrir un projet ReCap ou FARO ?', 'Pas directement. Exportez-le en E57, LAS ou LAZ depuis ReCap ou FARO SCENE et ouvrez ce fichier.'],
    ['Est-ce gratuit ?', 'Oui. Ouvrir, colorer et aligner des relevés est gratuit et ne demande pas de compte.'],
  ],
  bottom: ['Ouvrez votre fichier E57', 'Dans le navigateur, sans compte.'],
}
