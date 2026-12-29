import { buildCanalHousePost, type CanalHouseText } from '../blog-canal-house-en'

const PT: CanalHouseText = {
  lang: 'pt',
  category: 'Ferramentas e comparativos',
  post: {
    title: 'Escoa sozinha? Uma casa em IFC sobre o esgoto real da sua rua',
    seoTitle: 'Uma casa em IFC sobre o esgoto real, com WFS em 3D',
    seoDescription: 'A sua cave fica abaixo do coletor de esgoto? Veja uma casa em IFC sobre a rede real da rua, com cada tubo na sua cota, a partir de um WFS.',
    excerpt: 'Uma casa com cave em Delft, num ficheiro IFC, sobre o esgoto real da sua rua. O rés do chão escoa sozinho. A cave, não.',
    heroAlt: 'Uma casa de tijolo cortada ao meio sobre uma rua de vidro, com esgotos verdes, vermelhos e azuis e o coletor público laranja ao lado',
    keywords: ['cave abaixo do esgoto', 'cota de soleira', 'rede de esgoto 3D', 'redes subterrâneas 3D', 'visualizador WFS 3D', 'WFS e IFC', 'saneamento BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'bomba de esgoto cave'],
    faqs: [
      { q: 'O que é a cota de soleira de um coletor?', a: 'A altura do fundo interior do tubo, por onde corre a água. Mede-se a partir do nível zero do país, não da rua.' },
      { q: 'Como sei se uma cave pode escoar sozinha?', a: 'Compare as cotas. O esgoto tem de chegar à rua acima do coletor, e os aparelhos têm de ficar acima do nível da rua. Se não, é preciso uma bomba ou uma proteção contra o refluxo, segundo as regras locais.' },
      { q: 'Posso abrir um WFS com um ficheiro IFC?', a: 'Sim. Cole o endereço do WFS nas camadas de dados do visualizador. A camada fica no mesmo sítio que o modelo, sem conta.' },
      { q: 'Posso usar este mapa para escavar?', a: 'Não. Peça primeiro o aviso oficial do seu país. Nos Países Baixos chama-se KLIC.' },
    ],
    refNotes: [
      'Uma lista de verificação de esgotos, em neerlandês. Pede bomba ou proteção contra o refluxo abaixo de 150 mm sobre a rua, e cita a NEN 3215, artigo 4.1.4.',
      'O guia de um fabricante, com a volta do tubo sob pressão acima do nível de refluxo.',
      'O registo de esgotos que os municípios neerlandeses partilham, com os seus serviços web.',
      'A classe que junta tubos, poços e aparelhos num sistema com um fim.',
      'O serviço neerlandês que diz onde passam cabos e tubos antes de escavar.',
      'Os edifícios, as ruas e as árvores, dos seus colaboradores (ODbL).',
    ],
    intro: [
      'Uma cave com casa de banho parece simples. Até alguém perguntar a que altura está o esgoto e ninguém saber.',
      'Nos Países Baixos pode-se consultar. Por isso desenhámos uma casa em Delft num ficheiro IFC, pusemo-la no mapa e deixámos entrar ao lado o esgoto real da rua.',
    ],
    open: ['Pode ', 'abrir a casa com o seu esgoto', ' no navegador, sem conta. A casa é inventada. O esgoto, não.'],
    takeaways: [
      'O que conta é a cota do fundo do coletor, não o fundo que parece ter.',
      'O rés do chão chega à rua 49 centímetros acima do coletor e escoa sozinho.',
      'O esgoto da cave acaba 1,11 metros abaixo, por isso uma bomba tem de elevar a água.',
      'Os tubos chegam de um WFS público. A sua própria rede pode ser desenhada da mesma forma.',
    ],
    parts: [
      {
        h: 'Oito cotas contam a história toda',
        p: ['Todas as alturas estão em metros sobre o NAP, o nível zero neerlandês. Leia a tabela de cima para baixo, como faria a água:'],
        table: {
          headers: ['O quê', 'Cota', 'De onde vem'],
          rows: [
            ['Ponto mais alto do tubo sob pressão', '+0,85', 'Casa'],
            ['Rés do chão', '+0,60', 'Casa'],
            ['Rua', '+0,30', 'Medição a laser'],
            ['Esgoto verde, onde encontra o coletor', '−0,63', 'Casa'],
            ['Topo do coletor', '−1,13', 'Registo'],
            ['Fundo do coletor', '−1,53', 'Registo'],
            ['Chão da cave', '−2,00', 'Casa'],
            ['Esgoto vermelho, onde entra no poço', '−2,64', 'Casa'],
          ],
        },
        after: 'O que está acima do coletor pode cair nele. O que está abaixo, não.',
      },
      {
        h: 'O rés do chão escoa sozinho',
        p: [
          'A cozinha, a sanita e a casa de banho de cima partilham o tubo verde. Desce um centímetro por metro e chega com folga.',
          ['Há uma segunda regra. Depois de muita chuva, um coletor pode encher até à rua. Nos Países Baixos, ', 'o que fica a menos de 15 centímetros acima da rua', ' precisa de uma bomba ou de uma proteção contra o refluxo. Este chão está a 30.'],
        ],
      },
      {
        h: 'A cave precisa de uma bomba',
        p: [
          'O duche, a sanita e a máquina de lavar de baixo escoam para um poço sob o chão. Uma boia liga a bomba quando a água sobe.',
          ['O tubo laranja faz uma coisa que parece estranha: sobe ', 'acima do nível da rua', ' e volta a descer. Essa volta existe para que um coletor cheio não possa voltar a entrar na casa. Uma válvula ajuda, mas a volta não depende dela.'],
        ],
      },
      {
        h: 'A chuva tem o seu tubo até à rua',
        p: ['O azul é chuva. O registo mostra um só coletor nesta rua para as duas águas, por isso hoje os dois tubos acabam no mesmo sítio. A casa separa-as na mesma. Se um dia o município puser um tubo de chuva, ninguém terá de abrir o chão.'],
      },
      {
        h: 'De onde vem o esgoto',
        p: [
          ['Os municípios neerlandeses registam os seus tubos num ', 'registo comum', ', aberto a todos. Responde por WFS, um serviço que entrega dados de mapa com todos os seus campos. A cena pede-os ao abrir.'],
          'Nesta parte de Delft devolveu 363 tubos a 28 de dezembro de 2026, e 362 tinham a cota. Não é assim em todo o lado. Nas zonas de Utrecht e Leiden que vimos, nenhum a tinha. Aí o visualizador desenha o tubo plano sobre a rua e não inventa nada.',
        ],
        table: {
          headers: ['Campo do registo', 'O que dá'],
          rows: [
            ['breedteLeiding', 'Largura do tubo, em milímetros'],
            ['bobBeginpuntLeiding', 'Cota do fundo no início'],
            ['bobEindpuntLeiding', 'Cota do fundo no fim'],
            ['maaiveldhoogte', 'Cota do terreno numa caixa de visita'],
            ['hoogtePut', 'Profundidade da caixa de visita'],
          ],
        },
      },
      {
        h: 'Como os esgotos ficam escritos no IFC',
        p: [['Um tubo sozinho diz pouco. ', 'Um sistema', ' diz para que serve, e neste ficheiro há três:']],
        table: {
          headers: ['O quê', 'Classe', 'Tipo'],
          rows: [
            ['Desce sozinha', 'IfcDistributionSystem', 'WASTEWATER'],
            ['Elevada pela bomba', 'IfcDistributionSystem', 'SEWAGE'],
            ['Chuva', 'IfcDistributionSystem', 'RAINWATER'],
            ['Tubos', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Poço da bomba', 'IfcDistributionChamberElement', 'SUMP'],
            ['Bomba', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Boia', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Cada tubo deitado leva também a inclinação e a cota nas duas pontas. Clique num para as ler.',
      },
      {
        h: 'Faça-o com o seu edifício',
        p: ['Funciona com qualquer rede que registe as suas cotas: esgoto, água, gás ou aquecimento.'],
        steps: [
          { title: 'Abra o seu IFC no mapa', body: 'Com coordenadas no ficheiro, fica no seu lugar e à sua altura.' },
          { title: 'Junte a rede', body: 'Nos Países Baixos, escolha os esgotos na lista de dados públicos. Noutro lugar, cole o endereço de um WFS ou largue um GeoJSON ou um Shapefile.' },
          { title: 'Marque «Desenhar como tubos»', body: 'Está no estilo da camada. Diga qual o campo do diâmetro e quais os das cotas.' },
          { title: 'Torne o chão de vidro', body: 'Com o botão da seta para baixo, na margem direita do mapa.' },
        ],
        after: ['Se os tubos flutuam ou se afundam, há dois níveis zero misturados. ', 'Verifique primeiro as coordenadas e as alturas', '.'],
      },
    ],
    shots: [
      { alt: 'Casa de tijolo com cave sobre uma rua de vidro, com um coletor laranja ao longo do canal', caption: 'Arraste a margem: a rua, e a mesma rua tornada vidro. A laranja, o esgoto real; os cilindros escuros são as caixas de visita.', before: { alt: 'A mesma casa de tijolo na sua rua junto ao canal, com árvores e vizinhos', labels: ['Rua', 'Por baixo'] } },
      { alt: 'Casa cortada ao meio, com um esgoto verde que segue para o coletor laranja da rua', caption: 'A casa cortada ao meio. O tubo verde desce sozinho.' },
      { alt: 'Cave cortada, com um esgoto vermelho sob o chão que acaba num poço preto com uma bomba azul', caption: 'O tubo vermelho acaba no poço, mais baixo do que o coletor à direita. O tubo laranja sobe da bomba.' },
      { alt: 'Vala em frente da casa com um tubo azul de chuva e um verde de esgoto que chegam ao coletor público', caption: 'A rua aberta: chuva a azul, esgoto a verde, coletor público a laranja.' },
      { alt: 'Bairro de Delft visto à transparência, com coletores laranja sob todas as ruas', caption: 'O bairro inteiro. Clique num tubo para ler a sua ficha.' },
    ],
    honest: { title: 'Casa inventada, esgoto real', text: 'Ninguém projeta esta casa. Está sobre um parque de estacionamento. Os seus tubos têm medidas habituais que ninguém calculou, e o ponto onde se ligam ao coletor foi escolha nossa. As cotas do coletor são as que o município escreveu, e não as medimos.' },
    limitsH: 'O que não faz',
    limits: [
      'Não calcula quanta água um tubo pode levar.',
      'Não conhece as suas regras locais. É o município que decide como se liga.',
      'Não serve de aviso antes de escavar. Aqui faltam ligações das casas, cabos e gás.',
    ],
    toolWhy: 'Abra o seu edifício e ponha por baixo os tubos da sua rua. Grátis, e o seu ficheiro IFC não é enviado.',
  },
}

export const CANAL_HOUSE_POST_PT = buildCanalHousePost(PT)
