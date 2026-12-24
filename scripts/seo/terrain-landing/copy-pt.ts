import type { TerrainCopy } from './types'

export const pt: TerrainCopy = {
  title: 'IFC sobre terreno 3D — O seu modelo numa paisagem viva',
  desc: 'Abra um IFC no navegador e coloque-o sobre o relevo 3D real: prados em flor, árvores, rocha nas encostas e neblina nas cumeadas. Grátis, sem carregar nada.',
  nav: 'IFC sobre terreno 3D',
  kicker: 'Mapa · Vista Apresentação',
  h1: ['O seu modelo IFC sobre terreno 3D real', 'numa paisagem de montanha viva, no navegador'],
  lead: 'Arraste um ficheiro IFC e o visualizador coloca-o sobre o relevo real do terreno, com a vila do OpenStreetMap à volta. Mude o mapa para Apresentação e a encosta ganha vida: árvores, sub-bosque em flor, prados de flores silvestres, rocha onde a inclinação é forte e neblina azul nas cumeadas distantes. Grátis, e o seu ficheiro não é enviado, a menos que o escolha.',
  cta: 'Abrir a cena ao vivo',
  cta2: 'Abrir o visualizador IFC grátis',
  hero: {
    alt: 'Casa IFC FZK-Haus do KIT num prado de montanha em flor acima de Vielha, Pirenéus, sobre terreno 3D, com a vila e a neblina do vale atrás, no IFC Viewer Online',
    cap: 'FZK-Haus (KIT) numa encosta acima de Vielha, nos Pirenéus: altimetria do IGN, vila do OpenStreetMap, vista Apresentação.',
  },
  compare: {
    label: 'Simples ou Apresentação',
    h2: 'O mesmo vale, duas vistas',
    sub: 'Arraste o divisor. Simples mantém o mapa leve e rápido para trabalhar; Apresentação desenha a paisagem para a imagem que envia ao cliente.',
    before: 'Simples',
    after: 'Apresentação',
    range: 'Mover o divisor entre a vista Simples e a vista Apresentação',
    alt: [
      'Vale de Vielha sobre terreno 3D na vista Simples: árvores redondas lisas e encostas verdes planas, com a casa IFC FZK-Haus numa encosta',
      'O mesmo vale na vista Apresentação: folhosas e coníferas de folhas, prados e neblina azul nas cumeadas distantes',
    ],
  },
  features: {
    label: 'O que a Apresentação acrescenta',
    h2: 'Uma paisagem, não um tapete verde',
    items: [
      { h: 'Árvores com copa a sério', p: 'Copas de folhosas e coníferas feitas de folhas, que deixam passar a luz. Na montanha, a mistura segue a altitude e a orientação de cada encosta.' },
      { h: 'Sub-bosque e prados em flor', p: 'Arbustos e erva ao pé das árvores e prados de flores silvestres à volta do edifício, limitados à zona próxima do modelo para a cena continuar fluida.' },
      { h: 'Rocha onde a encosta é íngreme', p: 'As faces íngremes passam a rocha nua e o terreno suave fica verde, a partir da inclinação do próprio relevo.' },
      { h: 'Neblina nas cumeadas distantes', p: 'As montanhas ao longe fundem-se em ar azul, como lá fora, e o olhar encontra primeiro o edifício.' },
    ],
  },
  gallery: {
    label: 'Galeria',
    h2: 'Capturado no visualizador, sem retoques',
    shots: [
      { alt: 'Cumeadas acima de Vielha, Pirenéus, com rocha nas faces íngremes, encostas arborizadas e neblina azul nos picos, sobre terreno 3D no IFC Viewer Online', cap: 'Do alto do vale: encostas arborizadas, rocha nas faces íngremes, neblina nos picos.' },
      { alt: 'Casa IFC FZK-Haus do KIT num prado de flores silvestres numa encosta dos Pirenéus, com árvores atrás, sobre terreno 3D no IFC Viewer Online', cap: 'A casa no seu prado, com árvores na encosta atrás.' },
      { alt: 'Casa IFC FZK-Haus do KIT numa encosta junto a Vielha sobre terreno do IGN, com a fonte de altimetria, a licença e o datum no painel do mapa', cap: 'O painel do mapa indica a fonte de altimetria, a licença e o datum.' },
    ],
  },
  live: {
    label: 'Experimente',
    h2: 'Percorra a cena por si',
    p: 'Um clique carrega aqui o visualizador com a FZK-Haus na sua encosta acima de Vielha. Rode, aproxime-se do prado ou abra em [ecrã inteiro](live).',
    button: 'Carregar a cena 3D ao vivo',
    note: 'Descarrega cerca de 3 MB de modelo mais mosaicos de terreno e mapa. Corre melhor num computador com placa gráfica; no telemóvel, Simples é a melhor vista.',
    title: 'Modelo IFC FZK-Haus sobre terreno 3D acima de Vielha, ao vivo no IFC Viewer Online',
  },
  steps: {
    label: 'Como',
    h2: 'Três passos, um minuto',
    items: [
      { h: 'Abra o seu IFC', p: 'Arraste o ficheiro para o [visualizador](viewer). É lido no navegador, não é carregado.' },
      { h: 'Ligue o mapa', p: 'O modelo é colocado pela sua própria [georreferenciação](georef); se não a tiver, escolha o ponto no mapa. Ligue terreno e edifícios.' },
      { h: 'Escolha Apresentação', p: 'No painel do mapa, escolha Apresentação. Com o Clip Studio grava um voo ou tira uma imagem fixa.' },
    ],
  },
  honest: {
    label: 'O que é medido e o que é desenhado',
    h2: 'Solo real, vegetação ilustrativa',
    ps: [
      'O relevo, as ruas e os edifícios são dados: altimetria de modelos públicos (IGN em Espanha, ICGC na Catalunha, GSI no Japão, um modelo mundial no resto) e a vila do OpenStreetMap.',
      'A vegetação é desenhada para a imagem. Bosques e árvores aparecem onde o OpenStreetMap os cartografa, mas a espécie e o tamanho de cada árvore e as flores do prado são ilustrativos, não um levantamento. Use Simples quando precisar de uma vista de trabalho sóbria.',
    ],
  },
  faqLabel: 'Perguntas',
  faqTitle: 'Perguntas frequentes',
  faq: [
    ['É grátis?', 'Sim. Abrir um IFC, o mapa 3D, o terreno e a vista Apresentação fazem parte do [visualizador](viewer) gratuito. Não precisa de conta.'],
    ['O meu IFC é carregado para algum lado?', 'Não. O ficheiro é lido dentro do navegador. Só se descarregam mosaicos de mapa, altimetria e dados do OpenStreetMap para desenhar o local.'],
    ['De onde vem o terreno?', 'De modelos de elevação públicos: MDT do IGN em Espanha, ICGC na Catalunha, GSI no Japão e um modelo mundial no resto. O painel do mapa indica a fonte em uso e a licença.'],
    ['O meu modelo não tem coordenadas. Posso colocá-lo?', 'Sim. Se o IFC não tiver georreferenciação, o visualizador pede-lhe o ponto no mapa, e depois pode mover e rodar o modelo.'],
    ['Vai correr no meu portátil?', 'A Apresentação desenha alguns milhões de triângulos perto do modelo. Um portátil recente com placa gráfica aguenta; em telemóveis e máquinas antigas use Simples, mais sóbria e muito mais rápida.'],
  ],
  credits: { label: 'Créditos', p: 'Modelo IFC FZK-Haus © IAI / Karlsruhe Institute of Technology (KIT), de uso livre · altimetria MDT © Instituto Geográfico Nacional (CC BY 4.0) · dados do mapa © contribuidores do OpenStreetMap (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'Como funciona a georreferenciação IFC',
  related: 'Relacionado',
  bottom: ['Ponha o seu próprio projeto na sua encosta', 'Abra um IFC, ligue o mapa e escolha Apresentação. Grátis, no navegador.'],
}
