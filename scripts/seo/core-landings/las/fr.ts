import type { PageCopy } from '../types'

export const las: PageCopy = {
  title: 'Visionneuse LAS, LAZ et COPC en ligne — gratuite',
  desc: 'Ouvrez des nuages de points LAS, LAZ et COPC dans le navigateur : couleur par classe, hauteur ou intensité, coordonnées, IFC. Le relevé n’est pas téléversé.',
  nav: 'Visionneuse LAS et LAZ',
  kicker: 'LAS 1.0 à 1.4 · LAZ · COPC · Sans compte · Gratuit',
  h1: ['Visionneuse LAS et LAZ', 'dans le navigateur, avec votre IFC à côté du relevé'],
  lead: 'Oui, vous pouvez ouvrir un fichier LAS, LAZ ou COPC sans rien installer : ajoutez-le à la visionneuse et colorez-le par classe, hauteur ou intensité. Cliquez un point pour lire ses coordonnées, puis ajoutez la maquette IFC pour comparer les deux. Le relevé est lu dans l’onglet de votre navigateur et n’est pas téléversé.',
  cta: 'Ouvrir la visionneuse',
  cta2: 'ou ouvrir un relevé d’exemple avec son IFC',
  note: 'Sans compte. L’IFC ajouté à côté du relevé peut peser jusqu’à 1,5 Go.',
  shots: [
    { alt: 'Nuage de points COPC de Notre-Dame et des rues voisines dans la visionneuse du navigateur, coloré par classification : bâtiments en saumon, végétation en vert, sol en brun, avec le panneau du nuage de points et ses boutons de couleur à droite', cap: 'Un fichier COPC sur Notre-Dame, à Paris, coloré par classification. Le fichier contient 1 498 742 points ; le panneau compte ceux déjà chargés. Source du relevé :' },
    { alt: 'Relevé LAS d’une parcelle avec des arbres et des façades voisines, et la maquette IFC de structure à sa place dans le relevé ; l’onglet Position indique le géoréférencement en EPSG:25831', cap: 'Notre relevé d’exemple (synthétique, 150 000 points) et l’IFC de structure de la même parcelle. Les deux déclarent EPSG:25831, le relevé se pose donc seul sur la maquette.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Comment l’ouvrir', h2: 'Du fichier au relevé avec son IFC, en quatre étapes',
      steps: [
        ['Ajouter le relevé', '[Ouvrez la visionneuse](viewer), cliquez sur « Ouvrir un fichier IFC » puis sur « Ajouter des données », et choisissez le fichier LAS, LAZ ou COPC. Une fois dans la visionneuse, vous pouvez aussi déposer des fichiers sur la vue 3D.'],
        ['Le colorer', 'Dans l’onglet Apparence, choisissez Couleur du relevé, Intensité, Hauteur ou Classification. Un mode pour lequel le fichier n’a pas de données est grisé.'],
        ['Lire un point', 'Dans l’onglet Analyser, cliquez sur « Cliquer un point » pour obtenir les coordonnées telles qu’elles sont dans le fichier, avec la classe et l’intensité si elles existent. Vous pouvez aussi ne garder qu’une tranche de hauteur.'],
        ['Ajouter l’IFC', 'Déposez la maquette sur la vue. Si le relevé était là en premier, cliquez sur « Relancer l’alignement » dans l’onglet Position. Avec un IFC chargé, distances, surfaces et angles s’accrochent aux points du relevé.'],
      ],
    },
    {
      kind: 'table', label: 'Formats', h2: 'Ce que la visionneuse lit dans chaque format',
      head: ['Format', 'À quoi s’attendre'],
      rows: [
        ['LAS', 'Versions 1.0 à 1.4, formats de point 0 à 10.'],
        ['LAZ', 'Décompressé dans le navigateur. Le fichier entier doit tenir en mémoire, la limite est donc de 600 Mo.'],
        ['COPC', 'Lu par morceaux, les points grossiers d’abord, avec plus de détail quand vous vous approchez. C’est le meilleur choix pour un grand relevé.'],
        ['Plus de 20 millions de points', 'D’un LAS ou d’un LAZ, la visionneuse garde les 20 premiers millions de points du fichier, et le panneau indique combien sont affichés sur le total.'],
      ],
    },
    { kind: 'shot', label: 'Avec la maquette', h2: 'Le relevé et l’IFC au même endroit', sub: 'Quand les deux fichiers déclarent le même système de coordonnées, la visionneuse pose le relevé sur la maquette. Vous pouvez [ouvrir cette scène](scanScene) ou [télécharger le LAS d’exemple](scanFile) (3,9 Mo) et refaire les étapes.' },
    {
      kind: 'cols', label: 'Limites', h2: 'Ce qu’elle fait, et ce qu’elle ne fait pas',
      cols: [
        { h: 'Elle fait', items: [
          'Affiche plusieurs relevés à la fois, chacun avec sa visibilité.',
          'Place le relevé d’après son système de coordonnées, ou vous laisse le déplacer, le tourner et le mettre à l’échelle à la main dans l’onglet Position.',
          'Masque des classes, par exemple la végétation, si le fichier est classifié.',
          'Trace des courbes de niveau et limite le relevé à une tranche de hauteur.',
        ] },
        { h: 'Elle ne fait pas', items: [
          'Modifier, classifier ou exporter le nuage de points.',
          'Mesurer une distance, une surface ou un angle tant qu’il n’y a pas d’IFC dans la scène. Lire les coordonnées d’un point fonctionne sans.',
          'Savoir où va un relevé sans système de coordonnées : il est centré sur la maquette, avec un avertissement.',
          'Ouvrir des projets RCP, RCS ou FARO. Exportez-les d’abord en [E57](e57), LAS ou LAZ.',
        ] },
      ],
    },
  ],
  faq: [
    ['Mon relevé est-il téléversé ?', 'Non. Les fichiers LAS, LAZ et COPC sont lus dans l’onglet de votre navigateur. L’IFC ajouté à côté n’est pas téléversé, sauf si vous choisissez de l’envoyer ou de le convertir.'],
    ['Puis-je ouvrir un LAZ sans le convertir en LAS ?', 'Oui, jusqu’à 600 Mo. Au-delà, enregistrez-le en COPC, qui est lu par morceaux. Quelques anciens LAZ utilisent une compression que la visionneuse ne peut pas lire ; elle vous le dit, et les réenregistrer en LAS ou COPC règle le problème.'],
    ['Puis-je ouvrir un relevé sans IFC ?', 'Oui. Le relevé est placé seul, et vous pouvez le colorer, le couper en hauteur et lire des coordonnées. Pour mesurer des distances, il faut un IFC dans la scène.'],
    ['Pourquoi le panneau affiche-t-il moins de points que mon fichier ?', 'Un COPC charge plus de points quand vous vous approchez. Un LAS ou un LAZ de plus de 20 millions de points est lu jusqu’à ce nombre.'],
    ['Est-ce gratuit ?', 'Oui. Ouvrir, colorer et aligner des relevés est gratuit et ne demande pas de compte.'],
  ],
  bottom: ['Ouvrez votre fichier LAS ou LAZ', 'Dans le navigateur, sans compte.'],
}
