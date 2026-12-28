import { buildSnowGondolaPost, type SnowGondolaText } from '../blog-snow-gondola-en'

const FR: SnowGondolaText = {
  lang: 'fr',
  category: 'Jumeaux numériques',
  post: {
    title: 'Plan des pistes 3D avec neige mesurée et télécabine en IFC',
    seoTitle: 'Plan des pistes 3D : neige mesurée et télécabine',
    seoDescription: 'Un plan des pistes 3D dans le navigateur : pistes et remontées de la carte, hauteur de neige mesurée et gare de télécabine IFC traversée par les cabines.',
    excerpt: 'Un petit domaine skiable du Tyrol du Sud, dessiné à partir de la carte ouverte. La hauteur de neige a été mesurée par des personnes sur la montagne. La gare de la télécabine est un fichier IFC, et les cabines de la carte la traversent.',
    heroAlt: 'Gare de télécabine en IFC à la tombée de la nuit, lumières allumées, cabines sur le câble et piste rouge qui monte sur la montagne enneigée derrière',
    keywords: ['plan des pistes 3D', 'carte de ski 3D', 'station de ski 3D', 'carte hauteur de neige', 'hauteur de neige station de ski', 'API état des remontées mécaniques', 'gare de télécabine', 'IfcSensor', 'jumeau numérique'],
    faqs: [
      { q: 'L’état des remontées sur ce plan est-il en direct ?', a: 'Non. Les remontées suivent une journée simulée, et l’écran le dit. Parmi les valeurs qui changent, seule la hauteur de neige vient d’une source réelle.' },
      { q: 'D’où vient la hauteur de neige ?', a: 'De trois points de mesure à Reinswald, publiés par l’Open Data Hub South Tyrol sous licence CC0. Chaque valeur est affichée avec la date de sa mesure.' },
      { q: 'Existe-t-il une API ouverte pour l’état des remontées mécaniques ?', a: 'Nous n’en avons pas trouvé avec une licence ouverte claire. Si vous exploitez un domaine skiable, votre propre système peut alimenter la même scène.' },
      { q: 'Puis-je placer ma propre gare sur la carte ?', a: 'Oui, avec un IFC qui contient ses coordonnées. S’il a un élément nommé « Drive wheel », le câble de la carte arrive dessus.' },
    ],
    refNotes: ['Hauteur de neige, neige fraîche et température en des points de tout le Tyrol du Sud, sous licence CC0. Certaines données ont plusieurs années : vérifiez la date.', 'La liste des types de capteurs dans l’IFC. La hauteur de neige en fait partie.', 'Remontées, pistes, bâtiments et routes du secteur, par leurs contributeurs (ODbL).'],
    intro: [
      'Un plan des pistes vous dit où sont les pistes. Il vous dit rarement combien de neige les recouvre, et il ne vous laisse pas entrer dans la gare où commence la journée.',
      'Celui-ci fait les deux. C’est Reinswald, un petit domaine skiable du Tyrol du Sud. Les pistes et les remontées viennent de la carte ouverte, la neige a été mesurée sur place, et la gare de la télécabine est un fichier IFC.',
    ],
    open: ['Vous pouvez ', 'ouvrir la montagne', ' dans votre navigateur, sans compte. Les hauteurs de neige sont réelles et datées. La gare est inventée et la journée des remontées est simulée.'],
    takeaways: [
      'Une hauteur de neige ne vaut quelque chose qu’avec sa date. Après 48 heures, cette carte ne l’affiche plus comme actuelle.',
      'Dans l’IFC, un nivomètre est un IfcSensor. La mesure reste hors du fichier et le retrouve par son GlobalId.',
      'Les cabines de la carte traversent le bâtiment du fichier et tournent autour de sa propre poulie motrice.',
      'Nous n’avons trouvé aucune source ouverte pour l’état des remontées : elles suivent donc ici une journée simulée.',
    ],
    parts: [
      {
        h: 'Une neige que vous pouvez vérifier',
        p: [
          ['Le matin du 27 décembre 2026, quelqu’un a mesuré la neige en trois points de cette montagne. ', 'La région publie ces mesures en données ouvertes', ', libres d’utilisation, et la scène les demande quand vous l’ouvrez.'],
        ],
        table: {
          headers: ['Point', 'Altitude', 'Neige', 'Neige fraîche', 'Mesuré'],
          rows: [
            ['Gare aval', '1 570 m', '30 cm', '20 cm', '27 déc. 2026, 07:54'],
            ['Arrivée de la télécabine', '2 130 m', '40 cm', '25 cm', '27 déc. 2026, 07:54'],
            ['Arrivée du télésiège Sattele', '2 460 m', '40 cm', '25 cm', '27 déc. 2026, 07:54'],
          ],
        },
        after: 'À l’ouverture, vous recevez la dernière mesure : vos chiffres peuvent donc être différents. La partie bleue de l’échelle est la hauteur de neige, et la date est toujours à côté.',
      },
      {
        h: 'Pourquoi la date compte plus que le chiffre',
        p: [
          'La même source ouverte contient aussi un relevé de 2017. Il ressemble en tout point aux nouveaux. Une carte qui le montre sans date vous annonce de la neige alors qu’il n’y en a peut-être pas.',
          'La règle est donc simple : une hauteur de plus de 48 heures n’est pas affichée comme actuelle. Le nivomètre n’indique alors rien, et c’est la bonne réponse.',
          'Le blanc au sol suit aussi les trois points. Entre eux, il est calculé d’après l’altitude, et sous le plus bas nous supposons 5 cm de moins tous les 100 mètres de descente. C’est un dessin, pas un relevé.',
        ],
      },
      {
        h: 'Un câble qui traverse un bâtiment',
        p: [
          'La carte sait où passe la télécabine, mais pas de quel bâtiment elle part. Ce bâtiment, nous l’avons dessiné : 208 objets, avec son hall, ses cinq portillons à forfait, une salle de commande et un toit en bois.',
          ['Le câble de la carte arrive sur la poulie motrice du fichier, et les cabines en font le tour. À côté de la gare se dresse le nivomètre, ', 'un capteur du type standard pour la hauteur de neige', '. Un second fichier place le même nivomètre en haut.'],
        ],
      },
      {
        h: 'Une journée sur les remontées',
        p: ['L’horloge parcourt une journée entière en 24 secondes. Elle est simulée, et une mention à l’écran le dit en permanence.'],
        steps: [
          { title: 'Les remontées ouvrent', body: 'Les lumières au-dessus du hall passent au vert, la poulie tourne et les premières cabines partent.' },
          { title: 'Le vent se lève', body: 'Avant 13:00, deux remontées sont mises en attente. Leurs lumières passent à l’orange et les cabines attendent.' },
          { title: 'Tout ferme', body: 'En fin d’après-midi, les lumières passent au rouge et les pistes prennent les rayures qui signalent leur fermeture.' },
        ],
      },
      {
        h: 'Du hall à toute la montagne',
        p: [
          'La visite monte avec les cabines, de 1 570 à 2 130 mètres. Les pylônes sont là où la carte les place ; leur hauteur et la courbe du câble sont estimées.',
          ['À la fin, vous voyez toutes les pistes de la carte avec leur couleur. Le passage des pistes et des remontées de la carte ouverte à la 3D ', 'a son propre article', '.'],
        ],
      },
      {
        h: 'Ce que demanderait le responsable de la gare',
        p: ['Cliquez sur le moteur dans le hall. La réponse est dans le fichier, pas dans un classeur rangé ailleurs :'],
        table: {
          headers: ['Objet', 'Ce qu’il indique', 'Type de valeur'],
          rows: [
            ['Moteur principal', '520 kW, 690 V', 'Valeur de démonstration'],
            ['Poulie motrice', 'Câble à 6 m/s, garniture usée à 18 %', 'Valeur de démonstration'],
            ['Prochaine inspection', '10 mai 2027', 'Valeur de démonstration'],
            ['Nivomètre', 'Hauteur de neige et date', 'Mesuré'],
            ['Lumières au-dessus du hall', 'En marche, en attente, fermé', 'Simulé'],
          ],
        },
        after: 'Trois types de valeurs dans un seul bâtiment. Chacune dit de quel type elle est, pour que personne ne prenne un chiffre de démonstration pour un vrai.',
      },
      {
        h: 'Faites-le avec votre montagne',
        p: ['Il vous faut moins de choses qu’il n’y paraît :'],
        steps: [
          { title: 'Ouvrez la carte sur votre domaine skiable', body: 'Les pistes et les remontées apparaissent partout où OpenStreetMap les connaît.' },
          { title: 'Ajoutez l’IFC de votre gare', body: 'Si le fichier contient ses coordonnées, il se place tout seul. Sinon, cherchez l’adresse et posez-le à cet endroit.' },
          { title: 'Reliez vos mesures', body: 'Une liste sur le web ou un serveur MQTT suffit. Indiquez à la visionneuse quelle mesure va avec quel capteur.' },
        ],
        after: ['La troisième étape est la même pour un bâtiment. ', 'Cette gare routière est raccordée ainsi', ', étape par étape.'],
      },
    ],
    shots: [
      { alt: 'La gare de la télécabine à 17:19 de la journée simulée, avec des lumières rouges et des pistes fermées rayées de rouge', caption: 'Faites glisser le bord : la journée simulée à 11:29, avec quatre remontées en marche, et à 17:19, quand toutes sont fermées.', before: { alt: 'La même gare à 11:29 de la journée simulée, avec des lumières vertes et des pistes ouvertes', labels: ['11:29', '17:19'] } },
      { alt: 'Nivomètre IFC à côté de la gare de la télécabine, échelle bleue jusqu’à 30 centimètres, avec la date de la mesure', caption: 'Le nivomètre dans la vallée : 30 cm, mesurés le 27 décembre 2026 à 07:54.' },
      { alt: 'Le même nivomètre en pleine neige près de la gare amont, bleu jusqu’à 40 centimètres', caption: 'Le nivomètre en haut : 40 cm. Il se trouve près de la remontée, pas au vrai point de mesure.' },
      { alt: 'Hall de la gare de télécabine en IFC, avec des cabines rouges qui tournent autour de la poulie motrice sous un toit en bois', caption: 'Le hall. Le bâtiment vient du fichier ; le câble et ses cabines viennent de la carte.' },
      { alt: 'Vue pendant la montée, avec des cabines sur le câble, un pylône et des pistes en rouge sur la neige', caption: 'La montée. Les pylônes viennent de la carte, leur hauteur est estimée.' },
      { alt: 'Tout le domaine skiable de Reinswald vu du ciel, avec des pistes en rouge et trois hauteurs de neige datées', caption: 'Toute la montagne, avec les trois points mesurés.' },
    ],
    honest: { title: 'Une vraie neige, une gare inventée', text: 'Le domaine skiable, la région et la société des remontées n’ont rien à voir avec cette page. La gare est la nôtre et ne ressemble pas à la vraie. N’utilisez pas cette carte pour décider d’aller skier : demandez à la station et lisez le bulletin d’avalanche.' },
    limitsH: 'Ce que cela ne fait pas',
    limits: [
      'Cela ne vous dit pas quelles remontées sont ouvertes aujourd’hui.',
      'Cela n’informe ni sur les avalanches ni sur la qualité de la neige.',
      'La montagne est dessinée à partir d’un relief mondial : les petites bosses et les petits creux manquent.',
    ],
    toolWhy: 'Ouvrez l’IFC de votre gare ou de votre bâtiment et posez-le sur sa montagne. Gratuit, et rien n’est envoyé.',
  },
}

export const SNOW_GONDOLA_POST_FR = buildSnowGondolaPost(FR)
