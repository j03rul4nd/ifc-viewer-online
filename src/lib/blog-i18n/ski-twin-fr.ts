// Les six articles du jumeau de station de ski (Grandvalira) en français.
// Structure dans buildSkiPosts() de blog-ski-twin-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildSkiPosts, type SkiText } from '../blog-ski-twin-en'

const T: SkiText = {
  lang: 'fr',
  category: 'Jumeaux numériques',
  previewTitle: 'Disponible maintenant',
  preview: ['Les couches ski gratuites — pistes et remontées sur le terrain, le survol, la visionneuse de captures 3D, les repères 360 et l’identification des sommets — sont ouvertes dans la visionneuse : ', 'ouvrir Grandvalira en 3D', '. Les fonctions serveur (flux d’état des remontées, météo par secteur, vidéo vers 3D) sont payantes et disponibles sur demande. Les vidéos sont tournées à Grandvalira après le voyage de captation ; d’ici là, chacune affiche une image provisoire.'],
  pending: 'Vidéo en production.',
  tiersH: 'Ce qui est gratuit et ce qui est payant',
  tiersHeaders: ['Fonction', 'Gratuit, dans votre navigateur', 'Payant, traité sur nos serveurs'],
  tiersRows: [
    ['Pistes et remontées en 3D', 'Oui : données OpenSkiMap posées sur le terrain', '—'],
    ['Ombrage par pente', 'Oui : calculé à partir du modèle d’élévation', '—'],
    ['Identifier les sommets sur une photo', 'Oui : l’horizon est calculé sur votre appareil', '—'],
    ['Voir des captures 3D et photos 360 publiées', 'Oui', '—'],
    ['De la vidéo à la 3D (gaussian splats, nuages de points)', '—', 'Traitement GPU de vos vidéos et photos'],
    ['Géoréférencer les captures par GPS et terrain', 'Placement manuel en trois points, pour visualiser', 'Alignement automatique et ajustement au terrain'],
    ['État des remontées et des pistes', '—', 'Connecteur vers le flux de la station'],
    ['Météo et neige par secteur', 'Lien vers des prévisions publiques', 'Prévision sous licence ou stations de la station'],
    ['Couverture neigeuse par satellite', '—', 'Traitement Sentinel-2 par date'],
  ],
  tiersCaption: 'Les fonctions gratuites tournent dans le navigateur du lecteur et n’envoient rien. Les fonctions payantes demandent un traitement sur notre infrastructure et sont disponibles sur demande.',
  creditsTitle: 'Données et crédits',
  credits: 'Pistes, remontées, pylônes et sommets : © contributeurs d’OpenStreetMap, disponible sous Open Database Licence (ODbL), via OpenSkiMap. Terrain : Copernicus DEM GLO-30, © DLR e.V. et © Airbus Defence and Space GmbH, fourni dans le cadre de COPERNICUS par l’Union européenne et l’ESA. Couverture neigeuse : contient des données Copernicus Sentinel-2 modifiées. Météo : Open-Meteo, CC BY 4.0. Grandvalira désigne seulement le lieu ; ce travail n’est ni affilié ni approuvé par la station.',
  cta: ['Vous exploitez un domaine skiable, des remontées ou un bureau d’études en transport par câble ? ', 'Inscrivez-vous sur la liste d’attente', ' et nous vous ouvrirons les couches payantes en premier, sur votre propre domaine.'],
  articles: {
    day: {
      title: 'D’une journée de ski à un jumeau 3D : Grandvalira avec une caméra 360',
      seoTitle: 'D’une journée de ski à un jumeau 3D en caméra 360',
      seoDescription: 'Comment une journée de vidéo 360 à Grandvalira devient une capture 3D géoréférencée sur le vrai terrain : images, structure from motion, gaussian splats.',
      excerpt: 'Une journée sur les pistes avec une Insta360 X4, un iPhone et une Osmo Pocket 3, transformée en gaussian splats posés sur le vrai terrain de Grandvalira, à côté des pistes et des remontées.',
      keywords: ['modèle 3D station de ski', 'gaussian splatting caméra 360', 'reconstruction 3D Insta360 X4', 'jumeau numérique station de ski', 'gaussian splat terrain'],
      faqs: [
        { q: 'Quelles caméras avez-vous utilisées ?', a: 'Une Insta360 X4 pour la vidéo 360 avec GPS, un iPhone pour des photos avec GPS dans le fichier et une DJI Osmo Pocket 3 pour de la vidéo stabilisée sans GPS.' },
        { q: 'Puis-je voir le résultat sur un téléphone ?', a: 'Oui. Les captures publiées sont limitées à environ un million de splats pour s’ouvrir sur un iPhone récent. Les plus grandes sont prévues pour un ordinateur.' },
        { q: 'Transformer une vidéo en 3D est-il gratuit ?', a: 'Non. Voir une capture publiée est gratuit. Transformer une vidéo en 3D demande un traitement GPU sur nos serveurs et fait partie des offres payantes, disponibles sur demande.' },
      ],
      intro: 'Une station de ski, c’est quelques centaines d’hectares de terrain, un réseau de pistes et des dizaines de remontées. Presque toutes ses vues 3D sont dessinées à la main pour un plan des pistes. Nous voulions voir jusqu’où va une seule journée de tournage : ce qu’un skieur avec trois caméras grand public peut capter, et à quoi cela ressemble une fois posé sur le vrai terrain.',
      takeaways: [
        'Trois caméras, une journée : vidéo 360 avec GPS, photos de téléphone avec GPS, vidéo de stabilisateur sans GPS.',
        'Les images sont choisies selon la distance parcourue et la netteté, puis reconstruites par structure from motion.',
        'Le résultat est un gaussian splat posé sur le modèle de terrain, à côté des pistes et remontées d’OpenStreetMap.',
        'La visualisation est gratuite dans le navigateur ; la conversion en 3D est un traitement payant sur serveur.',
      ],
      sections: [
        { h: 'Ce que nous avons capté', p: ['La caméra 360 était sur une perche le long de pistes de Grau Roig et du Pas de la Casa, en vidéo équirectangulaire 8K avec GPS. L’iPhone a pris des photos depuis des points de vue et des gares de remontée. L’Osmo Pocket 3 a filmé des passages fluides le long des lignes de remontée. Un téléphone a aussi enregistré la trace GPX de toute la journée.'] },
        { h: 'De la vidéo à des images nettes', p: ['Une reconstruction a besoin d’images nettes qui se recouvrent, pas de 30 images par seconde. Nous choisissons les images selon la distance parcourue, à partir de la vitesse GPS, et écartons les floues avec un test de netteté. Chaque image 360 est découpée en huit vues ordinaires, et le skieur et la perche sont masqués.'] },
        { h: 'Structure from motion', p: ['COLMAP trouve les points communs entre les images et GLOMAP résout les positions de caméra et un nuage de points clairsemé de la pente. La neige complique tout : les grandes surfaces blanches offrent peu de repères. Rochers, arbres, filets, pylônes et jalons portent la reconstruction.'] },
        { h: 'Des gaussian splats sur le vrai terrain', p: ['Le nuage clairsemé et les positions de caméra entraînent un gaussian splat : des millions de petits ellipsoïdes colorés qui restituent la scène telle qu’elle était. Une fois nettoyé, il est compressé et posé sur le modèle de terrain avec la transformation calculée à partir du GPS, pour coïncider avec les pistes et remontées d’OpenStreetMap.'] },
        { h: 'À quel point cela ressemble au réel', p: ['Le long du trajet de la caméra, un splat ressemble beaucoup à la vidéo. En s’en éloignant, le détail chute vite et les champs de neige sans repère restent flous. Pour des vues marketing et le contexte tel que construit des remontées et des gares, cela fonctionne ; pour mesurer, un relevé topographique reste la référence.'] },
      ],
      shots: [
        { title: 'Vidéo 360 brute', caption: 'Huit secondes de vidéo équirectangulaire de l’Insta360 X4, telle qu’enregistrée.' },
        { title: 'Choisir les images', caption: 'Images gardées selon la distance et la netteté ; les floues sont grisées.' },
        { title: 'La reconstruction clairsemée', caption: 'Positions de caméra et points apparaissent à mesure que les images sont enregistrées.' },
        { title: 'Survol à Grau Roig', caption: 'Le splat sur le modèle de terrain, avec pistes et remontées d’OpenStreetMap.' },
        { title: 'Vidéo et splat côte à côte', caption: 'La vidéo d’origine et le même trajet dans la reconstruction.' },
      ],
    },
    peaks: {
      title: 'Quel est ce sommet ? Identifier les sommets des Pyrénées sur une photo de téléphone avec des données d’élévation ouvertes',
      seoTitle: 'Identifier des sommets sur une photo, données ouvertes',
      seoDescription: 'Nommez les sommets des Pyrénées sur une photo : GPS de la photo, horizon calculé avec un modèle d’élévation ouvert, ajustement de la crête.',
      excerpt: 'Une photo depuis le Pic Blanc, et la visionneuse nomme les sommets de l’horizon. GPS de la photo, horizon calculé à partir de données d’élévation ouvertes, ajustement de la ligne de crête. Gratuit, dans le navigateur.',
      keywords: ['identifier montagnes sur photo', 'identificateur de sommets Pyrénées', 'ligne d’horizon MNT', 'horizon de montagnes données d’élévation', 'nom des montagnes sur une photo'],
      faqs: [
        { q: 'Ma photo quitte-t-elle mon appareil ?', a: 'Non. L’horizon est calculé dans votre navigateur à partir de tuiles d’élévation, et l’ajustement aussi. La photo n’est jamais envoyée.' },
        { q: 'Et si ma photo n’a pas de GPS ?', a: 'Vous placez vous-même le point de vue sur la carte. Tout le reste fonctionne de la même façon.' },
        { q: 'Quelle est la précision des étiquettes ?', a: 'Une fraction de degré quand la ligne de crête est dégagée. Nuages bas, arbres au premier plan ou photo prise derrière une vitre peuvent faire échouer l’ajustement ; la visionneuse le signale au lieu de deviner.' },
      ],
      intro: 'En haut d’une remontée en Andorre, on voit des dizaines de sommets, et personne dans le groupe n’est d’accord sur leurs noms. La réponse est dans le terrain : depuis une position connue, un modèle d’élévation dit exactement à quoi doit ressembler l’horizon. Ajustez-le à la photo et chaque sommet a un nom.',
      takeaways: [
        'La photo donne la position (GPS dans le fichier) ; la direction et le champ de vision viennent de l’ajustement de la ligne de crête.',
        'L’horizon attendu est calculé à partir d’un modèle d’élévation ouvert, dans un fil d’arrière-plan du navigateur.',
        'Noms et altitudes des sommets d’OpenStreetMap, vérifiés avec Wikidata.',
        'Gratuit : rien n’est envoyé.',
      ],
      sections: [
        { h: 'La position par la photo, l’horizon par le terrain', p: ['Un iPhone écrit sa position GPS dans chaque photo. Depuis ce point, la visionneuse lance des rayons sur le modèle d’élévation dans toutes les directions et note l’angle le plus haut atteint par chacun. Le résultat est l’horizon à 360 degrés que vous verriez de là, montagne par montagne.'] },
        { h: 'Ajuster la ligne de crête', p: ['Sur la photo, la ligne de crête sépare le ciel et la terre. La première version la trouve avec des seuils de luminosité et de contours, sans modèle entraîné. La visionneuse fait ensuite glisser et met à l’échelle l’horizon calculé jusqu’à ce qu’il coïncide, ce qui donne le cap, l’inclinaison et le champ de vision de la photo. Dès qu’il coïncide, les sommets d’OpenStreetMap sont étiquetés là où ils tombent.'] },
        { h: 'Quand cela échoue', p: ['Une arête à 200 mètres peut cacher le sommet derrière elle, et le modèle le sait : un sommet caché n’est pas étiqueté. Les nuages sur la crête, les arbres au premier plan et les objectifs très grand-angle compliquent l’ajustement. Le modèle d’élévation compte aussi : à 30 mètres, les petites aiguilles rocheuses disparaissent.'] },
      ],
      shots: [
        { title: 'L’horizon se met en place', caption: 'Une photo depuis le Pic Blanc, la ligne d’horizon calculée glissant sur la crête.' },
        { title: 'Sommets étiquetés', caption: 'Noms et altitudes d’OpenStreetMap sur la photo ajustée.' },
        { title: 'L’horizon complet à 360 degrés', caption: 'Tout ce qui est visible depuis le point de prise de vue, calculé avec le modèle d’élévation.' },
      ],
    },
    pistes: {
      title: 'Toutes les pistes et remontées de Grandvalira en 3D à partir de données ouvertes',
      seoTitle: 'Pistes et remontées de ski en 3D, données ouvertes',
      seoDescription: 'Toutes les pistes et remontées de Grandvalira sur le vrai terrain avec OpenSkiMap : pistes par difficulté, lignes avec pylônes, ombrage par pente.',
      excerpt: 'Pistes colorées par difficulté, lignes de remontée avec leurs pylônes et câbles, pentes par classes : tout le domaine de Grandvalira en 3D avec OpenSkiMap et un modèle d’élévation ouvert.',
      keywords: ['plan des pistes 3D', 'OpenSkiMap 3D', 'modèle 3D télésiège', 'carte des pentes ski', 'station de ski 3D données ouvertes'],
      faqs: [
        { q: 'D’où viennent les pistes ?', a: 'D’OpenSkiMap, qui publie les pistes et remontées cartographiées dans OpenStreetMap. Nous gardons un instantané du domaine et le créditons sous ODbL.' },
        { q: 'L’ombrage par pente est-il une carte d’avalanches ?', a: 'Non. Il montre la raideur du terrain d’après le modèle d’élévation. Il ne remplace ni le bulletin d’avalanches ni une évaluation professionnelle.' },
        { q: 'Une station peut-elle corriger les données ?', a: 'Oui, en modifiant OpenStreetMap, ce qui profite à tous ; ou, dans une offre payante, en superposant ses propres données de remontées et de pistes.' },
      ],
      intro: 'Tout plan des pistes est une peinture : beau, lisible et pas à l’échelle. Les données en dessous sont ouvertes. Des bénévoles ont cartographié les pistes et remontées de la plupart des stations dans OpenStreetMap, et OpenSkiMap les regroupe par domaine. Posées sur un modèle d’élévation, elles deviennent une carte 3D mesurable.',
      takeaways: [
        'Les pistes sont drapées sur le terrain et colorées par difficulté.',
        'Les remontées sont dessinées comme des câbles entre leurs pylônes, avec la flèche entre pylônes.',
        'Les pentes sont ombrées par classes de 30, 35, 40 et 45 degrés.',
        'Gratuit, à partir de données ouvertes, dans le navigateur.',
      ],
      sections: [
        { h: 'Le domaine en données ouvertes', p: ['L’instantané de Grandvalira contient les pistes, les remontées et le contour du domaine d’OpenSkiMap, téléchargés une fois et filtrés. Les pistes deviennent des rubans qui suivent le terrain, en vert, bleu, rouge ou noir. Les remontées deviennent des lignes entre gares avec leur type : télésiège, télécabine, téléski.'] },
        { h: 'Angles de pente', p: ['Le modèle d’élévation donne la raideur de chaque cellule. L’ombrer par classes de 30, 35, 40 et 45 degrés montre d’un coup d’œil où le terrain est assez raide pour compter dans le damage, la neige de culture et la gestion des avalanches. C’est une lecture du terrain, pas une carte des risques.'] },
        { h: 'Pylônes et câbles', p: ['Les pylônes sont souvent cartographiés comme des points isolés. Là où ils le sont, la visionneuse trace la ligne qui les relie et laisse le câble fléchir entre eux, pour qu’une remontée se lise comme une remontée. Comparer cette ligne à une vidéo de la vraie remontée est la vérification la plus rapide des données.'] },
      ],
      shots: [
        { title: 'Tout le domaine', caption: 'Pistes par difficulté et lignes de remontée sur le terrain.' },
        { title: 'Classes de pente', caption: 'Classes de 30, 35, 40 et 45 degrés calculées avec le modèle d’élévation.' },
        { title: 'Une ligne de télésiège, cartographiée et filmée', caption: 'La ligne de pylônes d’OpenStreetMap, puis la même remontée en vidéo.' },
      ],
    },
    ops: {
      title: 'Neige, vent et isotherme zéro par secteur : une vue d’exploitation pour les stations de ski',
      seoTitle: 'Neige, vent et isotherme zéro par secteur de station',
      seoDescription: 'Vue d’exploitation pour stations de ski : neige, vent et isotherme zéro par secteur, état des remontées par le flux de la station, neige satellite.',
      excerpt: 'Hauteur de neige, vent à hauteur des remontées et isotherme zéro par secteur, état des remontées depuis le flux de la station et couverture neigeuse satellite, le tout sur le terrain 3D.',
      keywords: ['tableau de bord exploitation station de ski', 'carte état des remontées', 'isotherme zéro station de ski', 'couverture neigeuse satellite ski', 'jumeau numérique station de ski exploitation'],
      faqs: [
        { q: 'L’état des remontées de la vidéo est-il en direct ?', a: 'Non. C’est un instantané enregistré une fois pour la démo et signalé comme tel. Chez un client, l’état vient du flux propre de la station.' },
        { q: 'Quelle source météo utilisez-vous ?', a: 'Les vidéos montrent des valeurs de prévision enregistrées une fois depuis Open-Meteo, créditées sous CC BY 4.0. Un déploiement en direct utilise une prévision sous licence ou les stations de la station.' },
        { q: 'À quelle fréquence la couverture neigeuse est-elle mise à jour ?', a: 'À chaque passage de Sentinel-2 par ciel dégagé, tous les quelques jours au mieux. C’est une vue de planification, pas du temps réel.' },
      ],
      intro: 'Une station tourne avec quelques chiffres par secteur : combien de neige, combien de vent en haut de chaque remontée, où se trouve l’isotherme zéro et quelles remontées sont ouvertes. Ils vivent souvent dans des outils séparés. Ici, ils sont sur le terrain, secteur par secteur.',
      takeaways: [
        'Hauteur de neige, neige fraîche, vent à 80 mètres et isotherme zéro par altitude de secteur.',
        'État des remontées et des pistes depuis le flux propre de la station, via un connecteur documenté.',
        'Couverture neigeuse Sentinel-2, nuages masqués, drapée sur le terrain.',
        'Les trois sont payantes : elles demandent un traitement ou des données sous licence de notre côté.',
      ],
      sections: [
        { h: 'Météo par secteur', p: ['Chaque secteur, d’Encamp à Grau Roig, a une carte à sa propre altitude : hauteur de neige, neige fraîche, vent à hauteur des remontées et isotherme zéro. Dans les vidéos, les valeurs ont été enregistrées une fois depuis Open-Meteo. Un déploiement les remplace par une prévision sous licence ou par les stations de la station, avec la même interface.'] },
        { h: 'L’isotherme zéro comme un plan', p: ['Un chiffre comme 2 150 m parle davantage quand on le voit : un plan translucide qui coupe le terrain montre quelles pistes sont au-dessus et lesquelles reçoivent de la pluie. Le déplacer au fil de la journée montre quand les pistes basses vont ramollir.'] },
        { h: 'L’état des remontées depuis le flux de la station', p: ['Le connecteur lit un flux simple contrôlé par la station : une entrée par remontée et par piste avec son état (ouverte, fermée, en attente, programmée) et l’heure de mise à jour. Remontées et pistes sont colorées en conséquence. La vidéo utilise un instantané enregistré une fois pour la démo ; en production, nous n’aspirons pas les sites des stations.'], li: ['Formats : JSON ou CSV, par URL ou webhook.', 'Correspondance par nom de remontée ou référence OpenStreetMap.', 'Alertes quand un flux cesse d’être mis à jour.'] },
        { h: 'La couverture neigeuse par satellite', p: ['Sentinel-2 voit nettement la neige dans deux bandes, le vert et l’infrarouge à ondes courtes. Leur différence normalisée, le NDSI, marque la neige au-dessus de 0,4. Traitée sur nos serveurs, nuages masqués, elle devient une couche par date : utile pour comparer les saisons et voir où la neige de culture porte le domaine.'] },
      ],
      shots: [
        { title: 'Cartes par secteur', caption: 'Neige, vent et isotherme zéro par secteur, valeurs enregistrées.' },
        { title: 'L’isotherme zéro au fil d’une journée', caption: 'Un plan à la hauteur de l’isotherme zéro, au fil des heures enregistrées.' },
        { title: 'Remontées par état', caption: 'Couleurs issues d’un instantané de démo enregistré une fois, pas d’un flux en direct.' },
        { title: 'Couverture neigeuse à deux dates', caption: 'Couverture neigeuse NDSI Sentinel-2, nuages masqués, drapée sur le terrain.' },
      ],
    },
    georef: {
      title: 'Géoréférencer de la vidéo 360 et de stabilisateur sans matériel de topographie',
      seoTitle: 'Géoréférencer une vidéo 360 sans matériel topo',
      seoDescription: 'Placer sur la carte des reconstructions 3D de vidéo 360 sans GNSS topo : GPS de la caméra, alignement, ajustement au terrain, points d’appui.',
      excerpt: 'Pas de station totale, pas de RTK, pas de points d’appui : comment le GPS de la caméra, une étape d’alignement et un ajustement au modèle d’élévation placent au bon endroit une reconstruction faite à partir de vidéo de ski.',
      keywords: ['géoréférencer vidéo 360', 'géoréférencer gaussian splat', 'COLMAP model_aligner GPS', 'aligner nuage de points sur MNT', 'alignement ICP terrain'],
      faqs: [
        { q: 'Quelle précision ?', a: 'Le GPS du téléphone et de la caméra est juste à quelques mètres près à l’horizontale, moins à la verticale. L’ajustement au terrain corrige l’essentiel de l’erreur verticale. Comptez sur un placement métrique, pas de qualité topographique.' },
        { q: 'Quel système de coordonnées utilisez-vous ?', a: 'ETRS89 / UTM zone 31N (EPSG:25831) pour l’Andorre, enregistré avec la capture sous forme d’origine et de transformation 4×4.' },
        { q: 'Puis-je placer une capture moi-même ?', a: 'Oui. Le placement en trois points est gratuit pour visualiser et ajuster dans le navigateur. L’alignement automatique tourne sur nos serveurs et est payant.' },
      ],
      intro: 'Une reconstruction sort du structure from motion dans son propre repère : forme juste, échelle, position et orientation inconnues. Pour la poser sur la carte à côté des pistes et des remontées, il faut une transformation. Sur une piste de ski, pas d’équipe de géomètres : la transformation doit venir de ce que les caméras ont enregistré.',
      takeaways: [
        'L’Insta360 X4 et l’iPhone enregistrent le GPS ; l’Osmo Pocket 3, non.',
        'Un alignement à sept paramètres sur le GPS de la caméra donne échelle, rotation et position.',
        'Ajuster les points du sol au modèle d’élévation corrige l’altitude.',
        'Pour une vidéo sans GPS, trois points d’appui pointés sur le terrain suffisent.',
      ],
      sections: [
        { h: 'Le GPS des caméras', p: ['La caméra 360 stocke le GPS dans ses fichiers vidéo ; l’iPhone l’écrit dans chaque photo ; un téléphone enregistre la trace GPX de la journée. Chaque image reçoit une position interpolée entre les points les plus proches, convertie en UTM zone 31N.'] },
        { h: 'Aligner la reconstruction', p: ['Le model aligner de COLMAP prend les positions de caméra reconstruites et leurs positions GPS et résout la similitude entre les deux : échelle, rotation et translation. Un seuil robuste de quelques mètres écarte les mauvais points que donne tout téléphone sous le toit d’une gare de remontée.'] },
        { h: 'Ajuster au terrain', p: ['L’altitude GPS est la donnée la plus faible. Les points du sol de la reconstruction sont ajustés au modèle d’élévation par ICP, et le décalage vertical est indiqué. Une capture qui flotte à deux mètres au-dessus de la neige est repérée ici.'] },
        { h: 'Vidéo sans GPS', p: ['L’Osmo Pocket 3 n’enregistre pas de position. Sa reconstruction est placée avec trois points ou plus pointés sur des repères reconnaissables, un pied de pylône, un angle de gare, un rocher, appariés sur le terrain. Elle peut aussi être recalée sur une reconstruction avec GPS de la même zone.'] },
      ],
      shots: [
        { title: 'La trace de la journée', caption: 'La trace GPX sur la carte, les positions de caméra en points.' },
        { title: 'Avant et après l’alignement', caption: 'La reconstruction dans son propre repère, puis sur la carte.' },
        { title: 'Ajustement au terrain', caption: 'Les points du sol se calent sur le modèle d’élévation ; le décalage vertical en mètres.' },
        { title: 'Trois points pour un clip de stabilisateur', caption: 'Placer une reconstruction Osmo Pocket 3 avec trois points d’appui.' },
      ],
    },
    b2b: {
      title: 'Jumeaux numériques pour les stations de ski et l’ingénierie des remontées',
      seoTitle: 'Jumeaux numériques pour stations de ski et remontées',
      seoDescription: 'Un jumeau numérique dans le navigateur pour stations de ski et bureaux d’études câble : pistes et remontées en 3D, captures, météo par secteur.',
      excerpt: 'Terrain, pistes et remontées en données ouvertes, captures des remontées et des gares telles que construites, météo et état par secteur : un jumeau de domaine skiable qui s’ouvre dans le navigateur.',
      keywords: ['jumeau numérique station de ski', 'remontée mécanique tel que construit', 'ingénierie remontées 3D', 'logiciel exploitation montagne', 'SIG 3D domaine skiable'],
      faqs: [
        { q: 'À qui cela s’adresse-t-il ?', a: 'Aux équipes exploitation et marketing des stations, aux exploitants qui gèrent plusieurs domaines et aux bureaux d’études qui conçoivent, installent ou inspectent des remontées.' },
        { q: 'Faut-il installer quelque chose ?', a: 'Non. Cela s’ouvre dans le navigateur, sur ordinateur ou téléphone. Les captures sont traitées sur nos serveurs ; les couches gratuites tournent sur l’appareil du visiteur.' },
        { q: 'Pouvons-nous utiliser nos propres données ?', a: 'Oui : votre flux d’état des remontées et des pistes, vos stations météo, votre relevé ou votre CAO des remontées et des gares. Les offres payantes les connectent ; rien des vôtres n’est partagé.' },
      ],
      intro: 'Un domaine skiable est une infrastructure répartie sur une montagne : des remontées aux dizaines de pylônes, des gares, des réseaux de neige de culture, des pistes qui changent chaque hiver. Ceux qui l’exploitent et le construisent travaillent avec des plans des pistes, des dessins CAO et des tableurs. Une vue 3D partagée du vrai terrain aide tout le monde.',
      takeaways: [
        'Exploitation : météo, neige, état des remontées et des pistes par secteur, sur le terrain.',
        'Ingénierie des remontées : captures telles que construites des pylônes et des gares, placées sur la carte.',
        'Marketing : survols 3D et photos 360 épinglées là où elles ont été prises.',
        'Couches gratuites dans le navigateur ; traitement des captures et flux en direct dans les offres payantes.',
      ],
      sections: [
        { h: 'Une vue pour toute la montagne', p: ['Terrain issu d’un modèle d’élévation ouvert, pistes et remontées d’OpenStreetMap via OpenSkiMap, sommets nommés, classes de pente ombrées. Par-dessus, les captures d’une journée de tournage, géoréférencées. Météo par secteur, couverture neigeuse et état des remontées depuis le flux de la station complètent le tout. Tout s’ouvre dans le navigateur, sans rien installer.'] },
        { h: 'Des remontées telles que construites', p: ['Pour un bureau d’études câble, l’intérêt est la ligne elle-même : position et hauteur des pylônes, gabarits au-dessus du terrain, emprises des gares. Une capture vidéo ne remplace pas un relevé, mais donne à tous les intervenants la même image de ce qui existe, posée sur le terrain, avant que quiconque monte sur la montagne.'], li: ['Ligne de pylônes comparée à la ligne cartographiée et au profil du terrain.', 'Gares et pylônes capturés en 3D avec des caméras grand public.', 'Les maquettes de conception (IFC) peuvent côtoyer la capture dans la même visionneuse.'] },
      ],
      shots: [
        { title: 'Cinq couches, une montagne', caption: 'Captures, pistes, sommets, météo et couverture neigeuse dans une seule vue.' },
        { title: 'Une remontée telle que construite', caption: 'Pylônes et gare amont capturés en vidéo, posés sur le terrain.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_FR: BlogPost[] = buildSkiPosts(T)
