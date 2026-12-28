import { buildCanalHousePost, type CanalHouseText } from '../blog-canal-house-en'

const FR: CanalHouseText = {
  lang: 'fr',
  category: 'Outils & comparatifs',
  post: {
    title: 'L’eau s’écoule-t-elle seule ? Une maison en IFC sur le vrai égout de sa rue',
    seoTitle: 'Maison en IFC sur le vrai égout de sa rue, via WFS',
    seoDescription: 'Votre sous-sol est-il plus bas que l’égout ? Une maison en IFC sur le vrai réseau de sa rue, chaque tuyau à sa cote, depuis un WFS.',
    excerpt: 'Une maison avec sous-sol à Delft, dans un fichier IFC, sur le vrai égout de sa rue. Le rez-de-chaussée s’écoule seul. Le sous-sol, non.',
    heroAlt: 'Une maison en brique coupée en deux sur une rue de verre, avec des évacuations vertes, rouges et bleues et l’égout public orange à côté',
    keywords: ['sous-sol plus bas que l’égout', 'fil d’eau', 'réseau d’assainissement 3D', 'réseaux enterrés 3D', 'visionneuse WFS 3D', 'WFS et IFC', 'assainissement BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'pompe de relevage sous-sol'],
    faqs: [
      { q: 'Qu’est-ce que le fil d’eau d’un égout ?', a: 'La hauteur du fond intérieur du tuyau, là où l’eau coule. On la mesure depuis le niveau zéro du pays, pas depuis la rue.' },
      { q: 'Comment savoir si un sous-sol peut s’écouler seul ?', a: 'Comparez les cotes. Son évacuation doit arriver dans la rue au-dessus de l’égout, et ses appareils doivent être au-dessus du niveau de la rue. Sinon, il faut une pompe ou une protection contre le reflux, selon vos règles locales.' },
      { q: 'Puis-je ouvrir un WFS avec un fichier IFC ?', a: 'Oui. Collez l’adresse du WFS dans les couches de données de la visionneuse. La couche se place au même endroit que le modèle, sans compte.' },
      { q: 'Puis-je utiliser cette carte pour creuser ?', a: 'Non. Demandez d’abord l’avis officiel de votre pays. Aux Pays-Bas, il s’appelle KLIC.' },
    ],
    refNotes: [
      'Une liste de contrôle des évacuations, en néerlandais. Elle demande une pompe ou une protection contre le reflux à moins de 150 mm au-dessus de la rue, et cite la NEN 3215, article 4.1.4.',
      'Le guide d’un fabricant, avec la boucle du tuyau sous pression au-dessus du niveau de reflux.',
      'Le registre des égouts que partagent les communes néerlandaises, avec ses services web.',
      'La classe qui réunit tuyaux, fosses et appareils dans un système qui a un but.',
      'Le service néerlandais qui dit où passent câbles et tuyaux avant de creuser.',
      'Les bâtiments, les rues et les arbres, par leurs contributeurs (ODbL).',
    ],
    intro: [
      'Un sous-sol avec salle de bains, cela paraît simple. Puis quelqu’un demande à quelle hauteur se trouve l’égout, et personne ne le sait.',
      'Aux Pays-Bas, on peut le consulter. Nous avons donc dessiné une maison à Delft dans un fichier IFC, nous l’avons posée sur la carte, et le vrai égout de la rue est venu se placer à côté.',
    ],
    open: ['Vous pouvez ', 'ouvrir la maison avec son égout', ' dans votre navigateur, sans compte. La maison est inventée. L’égout, non.'],
    takeaways: [
      'Ce qui compte, c’est la cote du fond de l’égout, pas la profondeur qu’on lui donne à l’œil.',
      'Le rez-de-chaussée arrive dans la rue 49 centimètres au-dessus de l’égout et s’écoule seul.',
      'L’évacuation du sous-sol finit 1,11 mètre plus bas : une pompe doit remonter l’eau.',
      'Les tuyaux viennent d’un WFS public. Votre propre réseau se dessine de la même façon.',
    ],
    parts: [
      {
        h: 'Huit cotes racontent toute l’histoire',
        p: ['Toutes les hauteurs sont en mètres au-dessus du NAP, le niveau zéro néerlandais. Lisez le tableau de haut en bas, comme le ferait l’eau :'],
        table: {
          headers: ['Quoi', 'Cote', 'Source'],
          rows: [
            ['Point haut du tuyau sous pression', '+0,85', 'Maison'],
            ['Rez-de-chaussée', '+0,60', 'Maison'],
            ['Rue', '+0,30', 'Relevé laser'],
            ['Évacuation verte, à l’arrivée sur l’égout', '−0,63', 'Maison'],
            ['Haut de l’égout', '−1,13', 'Registre'],
            ['Fond de l’égout', '−1,53', 'Registre'],
            ['Sol du sous-sol', '−2,00', 'Maison'],
            ['Évacuation rouge, à l’entrée de la fosse', '−2,64', 'Maison'],
          ],
        },
        after: 'Ce qui est au-dessus de l’égout peut y tomber. Ce qui est en dessous, non.',
      },
      {
        h: 'Le rez-de-chaussée s’écoule seul',
        p: [
          'La cuisine, les toilettes et la salle de bains de l’étage partagent le tuyau vert. Il descend d’un centimètre par mètre et arrive avec de la marge.',
          ['Il y a une deuxième règle. Après une forte pluie, un égout peut se remplir jusqu’à la rue. Aux Pays-Bas, ', 'ce qui se trouve à moins de 15 centimètres au-dessus de la rue', ' a besoin d’une pompe ou d’une protection contre le reflux. Ce sol est à 30.'],
        ],
      },
      {
        h: 'Le sous-sol a besoin d’une pompe',
        p: [
          'La douche, les toilettes et le lave-linge du bas se vident dans une fosse sous le sol. Un flotteur démarre la pompe quand l’eau monte.',
          ['Le tuyau orange fait une chose étrange : il monte ', 'au-dessus du niveau de la rue', ', puis redescend. Cette boucle est là pour qu’un égout plein ne puisse pas revenir dans la maison. Un clapet aide, mais la boucle n’en dépend pas.'],
        ],
      },
      {
        h: 'La pluie a son tuyau jusqu’à la rue',
        p: ['Le bleu, c’est la pluie. Le registre montre un seul égout dans cette rue pour les deux eaux, et les deux tuyaux finissent aujourd’hui au même endroit. La maison les sépare quand même. Si la commune pose un tuyau de pluie, personne n’aura à ouvrir le sol.'],
      },
      {
        h: 'D’où vient l’égout',
        p: [
          ['Les communes néerlandaises notent leurs tuyaux dans ', 'un registre commun', ', ouvert à tous. Il répond par un WFS, un service qui donne des données de carte avec tous leurs champs. La scène les demande à l’ouverture.'],
          'Dans cette partie de Delft, il a renvoyé 363 tuyaux le 28 décembre 2026, dont 362 avec leur cote. Ce n’est pas partout ainsi. Dans les secteurs d’Utrecht et de Leyde que nous avons regardés, aucun n’en avait. Là, la visionneuse dessine le tuyau à plat sur la rue et n’invente rien.',
        ],
        table: {
          headers: ['Champ du registre', 'Ce qu’il donne'],
          rows: [
            ['breedteLeiding', 'Largeur du tuyau, en millimètres'],
            ['bobBeginpuntLeiding', 'Cote du fond, au départ'],
            ['bobEindpuntLeiding', 'Cote du fond, à l’arrivée'],
            ['maaiveldhoogte', 'Cote du terrain à un regard'],
            ['hoogtePut', 'Profondeur du regard'],
          ],
        },
      },
      {
        h: 'Comment les évacuations sont écrites dans l’IFC',
        p: [['Un tuyau seul dit peu de choses. ', 'Un système', ' dit à quoi il sert, et ce fichier en contient trois :']],
        table: {
          headers: ['Quoi', 'Classe', 'Type'],
          rows: [
            ['S’écoule seul', 'IfcDistributionSystem', 'WASTEWATER'],
            ['Remonté par la pompe', 'IfcDistributionSystem', 'SEWAGE'],
            ['Pluie', 'IfcDistributionSystem', 'RAINWATER'],
            ['Tuyaux', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Fosse de la pompe', 'IfcDistributionChamberElement', 'SUMP'],
            ['Pompe', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Flotteur', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Chaque tuyau couché porte aussi sa pente et sa cote aux deux bouts. Cliquez sur l’un d’eux pour les lire.',
      },
      {
        h: 'Faites-le avec votre bâtiment',
        p: ['Cela marche avec tout réseau qui note ses cotes : égouts, eau, gaz ou chauffage.'],
        steps: [
          { title: 'Ouvrez votre IFC sur la carte', body: 'Avec des coordonnées dans le fichier, il se pose à sa place et à sa hauteur.' },
          { title: 'Ajoutez le réseau', body: 'Aux Pays-Bas, choisissez les égouts dans la liste des données publiques. Ailleurs, collez l’adresse d’un WFS ou déposez un GeoJSON ou un Shapefile.' },
          { title: 'Cochez « Dessiner en tuyaux »', body: 'C’est dans le style de la couche. Dites quel champ est le diamètre et lesquels sont les cotes.' },
          { title: 'Rendez le sol transparent', body: 'Avec le bouton à la flèche vers le bas, au bord droit de la carte.' },
        ],
        after: ['Si les tuyaux flottent ou s’enfoncent, deux niveaux zéro sont mélangés. ', 'Vérifiez d’abord les coordonnées et les hauteurs', '.'],
      },
    ],
    shots: [
      { alt: 'Maison en brique avec sous-sol sur une rue de verre, avec un égout orange le long du canal', caption: 'Faites glisser le bord : la rue, puis la même rue devenue verre. En orange, le vrai égout ; les cylindres sombres sont ses regards.', before: { alt: 'La même maison en brique dans sa rue au bord du canal, avec des arbres et des voisins', labels: ['Rue', 'Dessous'] } },
      { alt: 'Maison coupée en deux, avec une évacuation verte qui part vers l’égout orange de la rue', caption: 'La maison coupée en deux. Le tuyau vert descend tout seul.' },
      { alt: 'Sous-sol coupé, avec une évacuation rouge sous le sol qui finit dans une fosse noire avec une pompe bleue', caption: 'Le tuyau rouge finit dans la fosse, plus bas que l’égout à droite. Le tuyau orange remonte de la pompe.' },
      { alt: 'Tranchée devant la maison avec un tuyau bleu de pluie et un tuyau vert d’eaux usées qui rejoignent l’égout public', caption: 'La rue ouverte : pluie en bleu, eaux usées en vert, égout public en orange.' },
      { alt: 'Quartier de Delft vu en transparence, avec des égouts orange sous toutes les rues', caption: 'Tout le quartier. Cliquez sur un tuyau pour lire sa fiche.' },
    ],
    honest: { title: 'Maison inventée, vrai égout', text: 'Personne ne projette cette maison. Elle est posée sur un parking. Ses tuyaux ont des tailles courantes que personne n’a calculées, et nous avons choisi l’endroit où ils rejoignent l’égout. Les cotes de l’égout sont celles que la commune a notées, et nous ne les avons pas mesurées.' },
    limitsH: 'Ce que cela ne fait pas',
    limits: [
      'Cela ne calcule pas combien d’eau un tuyau peut porter.',
      'Cela ne connaît pas vos règles locales. La commune décide du raccordement.',
      'Ce n’est pas un avis avant de creuser. Les branchements, les câbles et le gaz manquent ici.',
    ],
    toolWhy: 'Ouvrez votre bâtiment et posez dessous les tuyaux de sa rue. Gratuit, et votre fichier IFC n’est pas envoyé.',
  },
}

export const CANAL_HOUSE_POST_FR = buildCanalHousePost(FR)
