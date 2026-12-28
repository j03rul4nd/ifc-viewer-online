import { buildWindTurbinePost, type WindTurbineText } from '../blog-wind-turbine-en'

const FR: WindTurbineText = {
  lang: 'fr',
  category: 'Outils & comparatifs',
  post: {
    title: 'Éolienne en IFC : 40 anciennes et une nouvelle',
    seoTitle: 'Modèle IFC d’une éolienne à ouvrir et couper',
    seoDescription: 'Une éolienne IFC sur une vraie crête, à côté de celles des années 1990. Voyez quelles classes IFC utiliser, ouvrez-la en coupe et comparez les tailles.',
    excerpt: 'Sur une crête de Navarre se dressent 40 éoliennes des années 1990. Nous en avons placé une de la taille actuelle à côté, dans un fichier IFC que vous pouvez ouvrir, couper et explorer.',
    heroAlt: 'Une grande éolienne moderne sur une crête dans la lumière chaude du soir, avec derrière elle une rangée d’éoliennes bien plus petites des années 1990',
    keywords: ['éolienne IFC', 'éolienne BIM', 'modèle 3D éolienne', 'parc éolien BIM', 'taille d’une éolienne', 'impact visuel éolienne', 'fondation éolienne', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: 'Quelle est la classe IFC d’une éolienne ?', a: 'L’IFC 4.3 n’a pas de classe dédiée. Nous utilisons un IfcFacility pour l’ensemble et des classes générales pour les parties, et chaque partie indique dans son type ce qu’elle est.' },
      { q: 'Quelle est la hauteur d’une éolienne moderne par rapport à une éolienne des années 1990 ?', a: 'Dans cet exemple, 199,5 mètres en bout de pale, contre 59,5 mètres.' },
      { q: 'Une nouvelle éolienne est-elle prévue sur la Sierra del Perdón ?', a: 'Nous n’avons connaissance d’aucun projet de ce type. Le modèle est inventé et n’est là que pour comparer les tailles.' },
      { q: 'Puis-je utiliser ces images dans une demande d’autorisation ?', a: 'Non. Il faut pour cela des photomontages vérifiés, réalisés selon la méthode que demande l’administration.' },
    ],
    refNotes: ['La page du propriétaire sur le parc éolien : 40 éoliennes de 500 kW avec le moyeu à 40 mètres, les six premières depuis décembre 1994.', 'Une question de 2022 sur les classes à utiliser pour une éolienne, avec des avis différents.', 'La classe d’une machine qui transforme l’énergie mécanique en électricité.', 'Les anciennes éoliennes, la route et les chemins, par leurs contributeurs (ODbL).'],
    intro: [
      'Il est difficile de se rendre compte de la taille d’une éolienne. Sur un plan, c’est un chiffre, et sur une crête, il n’y a rien à côté pour comparer.',
      'Ici, si. La Sierra del Perdón, près de Pampelune, compte 40 éoliennes depuis les années 1990. Nous en avons placé une de la taille actuelle à côté, dans un fichier IFC.',
    ],
    open: ['Vous pouvez ', 'ouvrir la crête avec l’éolienne', ' dans votre navigateur, sans compte. Les anciennes viennent de la carte. La nouvelle est inventée, et personne ne la prévoit à cet endroit.'],
    takeaways: [
      'L’IFC 4.3 n’a pas de classe pour les éoliennes. On les construit avec des classes générales, en indiquant ce qu’est chaque partie.',
      'Trois éoliennes de la taille actuelle ont autant de puissance nominale que les 40 anciennes.',
      'À 3,4 kilomètres, la nouvelle paraît aussi haute qu’une ancienne à 1 kilomètre.',
      'L’essentiel de ce qui la tient est sous l’herbe : une semelle de 24 mètres de large.',
    ],
    parts: [
      {
        h: 'Deux tailles, à trente ans d’écart',
        p: [['Les six premières éoliennes de cette crête ont démarré en décembre 1994. ', 'Leur propriétaire les décrit', ' comme les plus grandes du monde à l’époque. À côté d’une éolienne d’aujourd’hui, on dirait des maquettes.']],
        table: {
          headers: ['', 'Sur la crête', 'La nouvelle'],
          rows: [
            ['Hauteur du moyeu', '40 m', '118 m'],
            ['Rotor', '39 m', '163 m'],
            ['Bout de pale', '59,5 m', '199,5 m'],
            ['Puissance nominale', '500 kW', '6 800 kW'],
          ],
        },
        after: 'Le rotor des anciennes est une supposition de notre part, d’après la taille habituelle de cette catégorie. Quarante fois 500 kilowatts font 20 mégawatts. Trois fois 6,8 font 20,4.',
      },
      {
        h: 'L’IFC n’a pas de classe pour les éoliennes',
        p: [
          ['Les ponts, les routes et les voies ferrées ont leurs propres classes dans l’IFC 4.3. Pas les éoliennes. ', 'La question a été posée sur le forum du standard', ' en 2022, sans aboutir à une réponse unique.'],
          ['Voici donc une façon raisonnable de faire, pas la seule. Ne classez pas l’éolienne entière comme génératrice : ', 'cette classe est réservée à la machine', ' qui produit l’électricité, et cette machine se trouve à l’intérieur.'],
        ],
        table: {
          headers: ['Partie', 'Classe', 'Type'],
          rows: [
            ['L’éolienne entière', 'IfcFacility', 'Éolienne'],
            ['Semelle', 'IfcFooting', 'PAD_FOOTING'],
            ['128 boulons d’ancrage', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Tour en cinq tronçons', 'IfcElementAssembly', 'MAST'],
            ['Rotor et ses trois pales', 'IfcElementAssembly, IfcMember', 'Nos propres noms'],
            ['Génératrice', 'IfcElectricGenerator', 'Notre propre nom'],
            ['Transformateur', 'IfcTransformer', 'VOLTAGE'],
            ['Ascenseur', 'IfcTransportElement', 'ELEVATOR'],
            ['Feux rouges', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'Les chiffres de l’ensemble, comme la hauteur du moyeu et la surface balayée, sont dans un jeu de propriétés à nous. Un autre logiciel peut le lire, mais il ne le reconnaîtra pas à son nom.',
      },
      {
        h: 'La salle des machines, vue en coupe',
        p: ['À 118 mètres de haut se trouve une salle aussi longue qu’un bus. La visite en retire un côté, et vous voyez comment le vent devient de l’électricité, de gauche à droite :'],
        steps: [
          { title: 'Rotor et arbre principal', body: 'Les trois pales tournent lentement et avec beaucoup de force.' },
          { title: 'Multiplicateur', body: 'Il transforme une rotation lente en rotation rapide, comme les vitesses d’un vélo.' },
          { title: 'Génératrice', body: 'Elle produit l’électricité, à 690 volts.' },
          { title: 'Transformateur', body: 'Il la porte à 30 000 volts, pour qu’elle puisse passer dans des câbles plus fins.' },
        ],
      },
      {
        h: 'Au pied de la tour et sous l’herbe',
        p: [
          'La tour est un tube d’acier de 4,3 mètres de large au pied. À l’intérieur, il y a une échelle qui monte jusqu’à 113 mètres, un ascenseur pour deux personnes et les câbles qui descendent.',
          'Ce que personne ne voit en se promenant, c’est la semelle. Dans ce modèle, c’est un bloc rond en béton de 24 mètres de large et de 582 mètres cubes. On remet la terre par-dessus, et l’herbe repousse.',
          'Nous ne l’avons pas calculée. Une vraie semelle dépend du sol, et il faut d’abord faire des sondages.',
        ],
      },
      {
        h: 'Quelle taille paraît-elle avoir de loin ?',
        p: ['Tout dépend de l’angle, et il se calcule. La pleine lune mesure environ un demi-degré de large. Comparez :'],
        table: {
          headers: ['À', 'Une ancienne', 'La nouvelle'],
          rows: [['1 km', '3,4°', '11,3°'], ['5 km', '0,7°', '2,3°'], ['15 km', '0,2°', '0,8°']],
        },
        after: 'Ce sont des hauteurs sur terrain plat, du pied au bout de pale. Les collines en cachent une partie, et la brume en cache davantage. L’image la montre à 5 kilomètres, avec une partie agrandie.',
      },
      {
        h: 'La lumière rouge la nuit',
        p: ['Sur le toit, deux feux rouges avertissent les avions. Dans le fichier, ce sont des objets comme les autres, et la vue de nuit de la visionneuse les allume.'],
      },
      {
        h: 'Faites-le avec votre propre éolienne',
        p: ['Cela marche aussi avec le modèle d’un fabricant ou avec le vôtre :'],
        steps: [
          { title: 'Exportez-la en IFC', body: 'L’IFC 4.3 est le meilleur choix si vous voulez des ouvrages d’infrastructure et des terrassements. Les versions plus anciennes s’ouvrent aussi.' },
          { title: 'Donnez-lui sa place', body: 'Si le fichier contient des coordonnées, elle se pose sur sa crête, à la hauteur du terrain.' },
          { title: 'Regardez-la depuis les endroits habités', body: 'Allez au village le plus proche sur la carte et retournez-vous.' },
        ],
        after: ['Si elle se pose au mauvais endroit, ', 'vérifiez d’abord ses coordonnées', '.'],
      },
    ],
    shots: [
      { alt: 'La même crête avec une nouvelle éolienne, bien plus haute que la rangée d’anciennes derrière elle', caption: 'Faites glisser le bord : la crête aujourd’hui, et avec une éolienne de la taille actuelle.', before: { alt: 'La crête de la Sierra del Perdón avec sa rangée d’anciennes éoliennes', labels: ['Aujourd’hui', 'Avec une nouvelle'] } },
      { alt: 'Vue de face d’une grande éolienne neuve à côté d’une petite ancienne, avec un détail agrandi d’une personne à son pied', caption: 'La nouvelle et l’ancienne côte à côte. Dans le cadre, agrandie : une personne au pied de la tour.' },
      { alt: 'Salle des machines de l’éolienne vue en coupe, avec l’arbre, le multiplicateur, la génératrice et le transformateur', caption: 'La salle des machines, en coupe. Les dimensions et la disposition sont supposées.' },
      { alt: 'Pied de la tour vu en coupe, avec des armoires électriques, une cabine d’ascenseur jaune, une échelle et des câbles', caption: 'L’entrée : armoires, ascenseur et échelle.' },
      { alt: 'Le sol coupé sous la tour, avec la large semelle ronde en brun foncé', caption: 'Ce qui reste sous l’herbe. La coupe du béton est dessinée en brun foncé.' },
      { alt: 'Une personne en veste jaune à côté de l’escalier et de la tour blanche', caption: 'Une personne de 1,75 mètre devant la porte.' },
      { alt: 'Paysage vu à cinq kilomètres, avec la crête agrandie dans un cadre où la nouvelle éolienne dépasse les anciennes', caption: 'À 5 kilomètres. Le cadre agrandit trois fois le centre de l’image.' },
      { alt: 'Le haut de l’éolienne la nuit, avec deux feux rouges allumés et les anciennes éoliennes derrière', caption: 'Les feux rouges, la nuit.' },
    ],
    honest: { title: 'Inventée, et non calculée', text: 'La nouvelle éolienne n’est pas un projet et ne copie aucun fabricant. Nous n’avons vérifié ni le vent, ni les charges, ni le sol, ni le réseau électrique. La carte dessine les anciennes éoliennes proches du modèle, pas les 40, et à une taille estimée, car OpenStreetMap ne donne que leur puissance.' },
    limitsH: 'Ce que cela ne fait pas',
    limits: [
      'Les pales sont immobiles. Un fichier IFC ne contient pas de mouvement, et la scène n’a pas de données de vent.',
      'Cela ne dit rien du bruit ni des battements d’ombre.',
      'Ce n’est pas un photomontage vérifié. L’administration vous en demandera un.',
    ],
    toolWhy: 'Ouvrez l’IFC de votre éolienne ou de votre bâtiment et posez-le sur sa colline. Gratuit, et rien n’est envoyé.',
  },
}

export const WIND_TURBINE_POST_FR = buildWindTurbinePost(FR)
