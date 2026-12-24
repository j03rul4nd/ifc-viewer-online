import type { TerrainCopy } from './types'

export const fr: TerrainCopy = {
  title: 'IFC sur terrain 3D — Votre maquette dans un paysage vivant',
  desc: 'Ouvrez un IFC dans le navigateur et posez-le sur le vrai relief 3D : prés fleuris, arbres, roche sur les pentes, brume sur les crêtes. Gratuit, sans envoi.',
  nav: 'IFC sur terrain 3D',
  kicker: 'Carte · Vue Présentation',
  h1: ['Votre maquette IFC sur un vrai terrain 3D', 'dans un paysage de montagne vivant, dans le navigateur'],
  lead: 'Déposez un fichier IFC et la visionneuse le pose sur le relief réel de son terrain, avec le village d’OpenStreetMap autour. Passez la carte en Présentation et le versant s’anime : arbres, sous-bois en fleur, prairies fleuries, roche là où la pente est forte et brume bleue sur les crêtes lointaines. Gratuit, et votre fichier n’est pas envoyé, sauf si vous le choisissez.',
  cta: 'Ouvrir la scène en direct',
  cta2: 'Ouvrir la visionneuse IFC gratuite',
  hero: {
    alt: 'Maison IFC FZK-Haus du KIT dans un pré de montagne fleuri au-dessus de Vielha, Pyrénées, sur terrain 3D, avec le village et la brume de la vallée derrière, dans IFC Viewer Online',
    cap: 'FZK-Haus (KIT) sur un versant au-dessus de Vielha, dans les Pyrénées : altimétrie IGN, village OpenStreetMap, vue Présentation.',
  },
  compare: {
    label: 'Simple ou Présentation',
    h2: 'La même vallée, deux vues',
    sub: 'Faites glisser le curseur. Simple garde la carte légère et rapide pour travailler ; Présentation dessine le paysage pour l’image envoyée au client.',
    before: 'Simple',
    after: 'Présentation',
    range: 'Déplacer la séparation entre la vue Simple et la vue Présentation',
    alt: [
      'Vallée de Vielha sur terrain 3D en vue Simple : arbres ronds lisses et versants verts unis, la maison IFC FZK-Haus sur un versant',
      'La même vallée en vue Présentation : feuillus et conifères en feuilles, prairies et brume bleue sur les crêtes lointaines',
    ],
  },
  features: {
    label: 'Ce qu’ajoute Présentation',
    h2: 'Un paysage, pas un tapis vert',
    items: [
      { h: 'Des arbres avec de vraies couronnes', p: 'Couronnes de feuillus et de conifères faites de cartes de feuilles, que la lumière traverse. En montagne, le mélange suit l’altitude et l’orientation de chaque versant.' },
      { h: 'Sous-bois et prairies en fleur', p: 'Arbustes et herbes au pied des arbres, et prairies fleuries autour du bâtiment, limités aux abords de la maquette pour que la scène reste fluide.' },
      { h: 'De la roche là où la pente est forte', p: 'Les faces raides deviennent roche nue et le terrain doux reste vert, d’après la pente du relief lui-même.' },
      { h: 'De la brume sur les crêtes lointaines', p: 'Les montagnes lointaines se fondent dans l’air bleu, comme dehors, et le regard trouve d’abord le bâtiment.' },
    ],
  },
  gallery: {
    label: 'Galerie',
    h2: 'Capturé dans la visionneuse, sans retouche',
    shots: [
      { alt: 'Crêtes au-dessus de Vielha, Pyrénées, avec roche sur les faces raides, versants boisés et brume bleue sur les sommets, sur terrain 3D dans IFC Viewer Online', cap: 'Au-dessus de la vallée : versants boisés, roche sur les faces raides, brume sur les sommets.' },
      { alt: 'Maison IFC FZK-Haus du KIT dans une prairie fleurie sur un versant pyrénéen, arbres derrière, sur terrain 3D dans IFC Viewer Online', cap: 'La maison dans sa prairie, avec des arbres sur le versant derrière.' },
      { alt: 'Maison IFC FZK-Haus du KIT sur un versant en bordure de Vielha sur terrain IGN, avec la source d’altitude, la licence et le datum dans le panneau carte', cap: 'Le panneau carte indique la source d’altitude, sa licence et son datum.' },
    ],
  },
  live: {
    label: 'Essayer',
    h2: 'Parcourez la scène vous-même',
    p: 'Un clic charge ici la visionneuse avec la FZK-Haus sur son versant au-dessus de Vielha. Tournez, zoomez sur la prairie ou ouvrez-la en [plein écran](live).',
    button: 'Charger la scène 3D en direct',
    note: 'Charge environ 3 Mo de maquette plus les tuiles de terrain et de carte. Plus fluide sur un ordinateur avec carte graphique ; sur téléphone, Simple est la meilleure vue.',
    title: 'Maquette IFC FZK-Haus sur terrain 3D au-dessus de Vielha, en direct dans IFC Viewer Online',
  },
  steps: {
    label: 'Comment',
    h2: 'Trois étapes, une minute',
    items: [
      { h: 'Ouvrez votre IFC', p: 'Déposez le fichier dans la [visionneuse](viewer). Il est lu dans votre navigateur, pas envoyé.' },
      { h: 'Activez la carte', p: 'La maquette est placée par son propre [géoréférencement](georef) ; sinon, choisissez l’endroit sur la carte. Activez terrain et bâtiments.' },
      { h: 'Choisissez Présentation', p: 'Dans le panneau carte, choisissez Présentation. Avec Clip Studio, enregistrez un survol ou une image fixe.' },
    ],
  },
  honest: {
    label: 'Ce qui est mesuré et ce qui est dessiné',
    h2: 'Un sol réel, une végétation illustrative',
    ps: [
      'Le relief, les rues et les bâtiments sont des données : altitude de modèles publics (IGN en Espagne, ICGC en Catalogne, GSI au Japon, un modèle mondial ailleurs) et village d’OpenStreetMap.',
      'La végétation est dessinée pour l’image. Bois et arbres apparaissent là où OpenStreetMap les cartographie, mais l’essence et la taille de chaque arbre et les fleurs de la prairie sont illustratives, pas un relevé. Prenez Simple pour une vue de travail sobre.',
    ],
  },
  faqLabel: 'FAQ',
  faqTitle: 'Questions',
  faq: [
    ['Est-ce gratuit ?', 'Oui. Ouvrir un IFC, la carte 3D, le terrain et la vue Présentation font partie de la [visionneuse](viewer) gratuite. Aucun compte requis.'],
    ['Mon IFC est-il envoyé quelque part ?', 'Non. Le fichier est lu dans votre navigateur. Seuls des tuiles de carte, l’altitude et des données OpenStreetMap sont téléchargés pour dessiner le site.'],
    ['D’où vient le terrain ?', 'De modèles d’altitude publics : MDT de l’IGN en Espagne, ICGC en Catalogne, GSI au Japon et un modèle mondial partout ailleurs. Le panneau carte indique la source utilisée et sa licence.'],
    ['Ma maquette n’a pas de coordonnées. Puis-je la placer ?', 'Oui. Si l’IFC n’a pas de géoréférencement, la visionneuse vous demande de choisir l’endroit sur la carte, puis vous pouvez déplacer et tourner la maquette.'],
    ['Est-ce que ça tourne sur mon portable ?', 'Présentation dessine quelques millions de triangles autour de la maquette. Un portable récent avec carte graphique s’en sort ; sur téléphone et machines anciennes, prenez Simple, plus sobre et bien plus rapide.'],
  ],
  credits: { label: 'Crédits', p: 'Maquette IFC FZK-Haus © IAI / Karlsruhe Institute of Technology (KIT), libre d’utilisation · altitude MDT © Instituto Geográfico Nacional (CC BY 4.0) · données cartographiques © contributeurs OpenStreetMap (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'Comment fonctionne le géoréférencement IFC',
  related: 'Voir aussi',
  bottom: ['Posez votre propre projet sur son versant', 'Ouvrez un IFC, activez la carte et choisissez Présentation. Gratuit, dans le navigateur.'],
}
