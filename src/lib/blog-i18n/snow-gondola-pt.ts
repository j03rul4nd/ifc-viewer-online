import { buildSnowGondolaPost, type SnowGondolaText } from '../blog-snow-gondola-en'

const PT: SnowGondolaText = {
  lang: 'pt',
  category: 'Gêmeos digitais',
  post: {
    title: 'Mapa de esqui 3D com neve medida e um teleférico em IFC',
    seoTitle: 'Mapa de esqui 3D com neve medida e teleférico',
    seoDescription: 'Abra um mapa de esqui 3D no navegador: pistas e teleféricos do mapa, altura da neve medida e uma estação de teleférico em IFC com cabines em movimento.',
    excerpt: 'Uma pequena estação de esqui no Tirol do Sul, desenhada a partir do mapa aberto. A altura da neve foi medida por pessoas na montanha. A estação do teleférico é um arquivo IFC, e as cabines do mapa passam por dentro dela.',
    heroAlt: 'Estação de teleférico em IFC ao anoitecer, com as luzes acesas, cabines no cabo e uma pista vermelha subindo a montanha nevada ao fundo',
    keywords: ['mapa de esqui 3D', 'mapa de pistas de esqui', 'estação de esqui 3D', 'mapa de altura da neve', 'altura da neve estação de esqui', 'API status de teleféricos', 'estação de teleférico', 'IfcSensor', 'gêmeo digital'],
    faqs: [
      { q: 'O status dos teleféricos neste mapa é ao vivo?', a: 'Não. Os teleféricos seguem um dia simulado, e a tela diz isso. Dos valores que mudam, só a altura da neve vem de uma fonte real.' },
      { q: 'De onde vem a altura da neve?', a: 'De três pontos de medição em Reinswald, publicados pelo Open Data Hub South Tyrol com licença CC0. Cada valor aparece com a data em que foi medido.' },
      { q: 'Existe uma API aberta com o status dos teleféricos?', a: 'Não encontramos nenhuma com uma licença aberta clara. Se você administra uma estação de esqui, o seu próprio sistema pode alimentar a mesma cena.' },
      { q: 'Posso colocar a minha própria estação no mapa?', a: 'Sim, com um IFC que traga as suas coordenadas. Se ele tiver um elemento chamado “Drive wheel”, o cabo do mapa vai até ele.' },
    ],
    refNotes: ['Altura da neve, neve nova e temperatura em pontos de todo o Tirol do Sul, com licença CC0. Alguns registros têm anos, então confira a data.', 'A lista de tipos de sensor do IFC. A altura da neve é um deles.', 'Teleféricos, pistas, edifícios e estradas da região, dos seus colaboradores (ODbL).'],
    intro: [
      'Um mapa de esqui mostra onde ficam as pistas. Raramente diz quanta neve há nelas, e não deixa você entrar na estação do teleférico, onde o dia começa.',
      'Este faz as duas coisas. É Reinswald, uma pequena estação de esqui no Tirol do Sul. As pistas e os teleféricos vêm do mapa aberto, a neve foi medida lá e a estação do teleférico é um arquivo IFC.',
    ],
    open: ['Você pode ', 'abrir a montanha', ' no navegador, sem conta. As alturas da neve são reais e têm data. A estação é inventada e o dia dos teleféricos é simulado.'],
    takeaways: [
      'A altura da neve só tem valor com a data. Depois de 48 horas, este mapa deixa de mostrá-la como atual.',
      'No IFC, um medidor de neve é um IfcSensor. A leitura fica fora do arquivo e o encontra pelo GlobalId.',
      'As cabines do mapa atravessam o edifício do arquivo e dão a volta na polia motriz dele.',
      'Não encontramos nenhuma fonte aberta com o status dos teleféricos, então aqui eles seguem um dia simulado.',
    ],
    parts: [
      {
        h: 'Neve que você pode conferir',
        p: [
          ['Na manhã de 27 de dezembro de 2026, alguém mediu a neve em três pontos desta montanha. ', 'A região publica as medições como dados abertos', ', de uso livre, e a cena busca esses dados quando você a abre.'],
        ],
        table: {
          headers: ['Ponto', 'Altitude', 'Neve', 'Neve nova', 'Medido'],
          rows: [
            ['Estação do vale', '1.570 m', '30 cm', '20 cm', '27 dez. 2026, 07:54'],
            ['Topo do teleférico de cabines', '2.130 m', '40 cm', '25 cm', '27 dez. 2026, 07:54'],
            ['Topo do teleférico de cadeiras Sattele', '2.460 m', '40 cm', '25 cm', '27 dez. 2026, 07:54'],
          ],
        },
        after: 'Ao abrir a cena, você recebe a medição mais recente, então seus números podem ser outros. A parte azul da escala é a altura da neve, e a data está sempre ao lado.',
      },
      {
        h: 'Por que a data importa mais que o número',
        p: [
          'A mesma fonte aberta também guarda um registro de 2017. Ele tem a mesma aparência dos novos. Um mapa que mostra esse registro sem data diz que há neve quando talvez não haja nenhuma.',
          'Por isso a regra é simples: uma medição com mais de 48 horas não é mostrada como atual. O medidor então não marca nada, e essa é a resposta certa.',
          'O branco no chão também segue os três pontos. Entre eles, é calculado pela altitude, e abaixo do mais baixo supomos 5 cm a menos a cada 100 metros de descida. É um desenho, não um levantamento.',
        ],
      },
      {
        h: 'Um cabo que atravessa um edifício',
        p: [
          'O mapa sabe por onde passa o teleférico, mas não conhece o edifício de onde ele sai. Esse edifício nós desenhamos: 208 objetos, com a plataforma de embarque, cinco catracas, uma sala de controle e um telhado de madeira.',
          ['O cabo do mapa vai até a polia motriz do arquivo, e as cabines dão a volta nela. Ao lado da estação fica o medidor de neve, ', 'um sensor do tipo padrão para altura da neve', '. Um segundo arquivo coloca o mesmo medidor no topo.'],
        ],
      },
      {
        h: 'Um dia nos teleféricos',
        p: ['O relógio percorre um dia inteiro em 24 segundos. É simulado, e um aviso na tela diz isso o tempo todo.'],
        steps: [
          { title: 'Os teleféricos abrem', body: 'As luzes sobre a plataforma ficam verdes, a polia gira e as primeiras cabines saem.' },
          { title: 'O vento aumenta', body: 'Antes das 13:00, dois teleféricos ficam em espera. As luzes deles ficam laranja e as cabines aguardam.' },
          { title: 'Tudo fecha', body: 'No fim da tarde, as luzes ficam vermelhas e as pistas ganham as listras de fechado.' },
        ],
      },
      {
        h: 'Da plataforma à montanha inteira',
        p: [
          'O passeio sobe com as cabines, de 1.570 a 2.130 metros. As torres estão onde o mapa as registra; a altura delas e a curva do cabo são estimadas.',
          ['No fim, você vê todas as pistas do mapa com a sua cor. A passagem das pistas e dos teleféricos do mapa aberto para o 3D ', 'tem um artigo próprio', '.'],
        ],
      },
      {
        h: 'O que perguntaria quem cuida da estação',
        p: ['Clique no motor da plataforma. A resposta está no arquivo, não em uma pasta em outro lugar:'],
        table: {
          headers: ['Objeto', 'O que informa', 'Tipo de valor'],
          rows: [
            ['Motor principal', '520 kW, 690 V', 'Valor de demonstração'],
            ['Polia motriz', 'Cabo a 6 m/s, revestimento com 18% de desgaste', 'Valor de demonstração'],
            ['Próxima inspeção', '10 de maio de 2027', 'Valor de demonstração'],
            ['Medidor de neve', 'Altura da neve e data', 'Medido'],
            ['Luzes sobre a plataforma', 'Em operação, em espera, fechado', 'Simulado'],
          ],
        },
        after: 'Três tipos de valor em um só edifício. Cada um diz de que tipo é, para que ninguém confunda um número de demonstração com um real.',
      },
      {
        h: 'Faça com a sua montanha',
        p: ['Você precisa de menos do que parece:'],
        steps: [
          { title: 'Abra o mapa na sua estação de esqui', body: 'As pistas e os teleféricos aparecem onde o OpenStreetMap os tem.' },
          { title: 'Adicione o IFC da sua estação', body: 'Se o arquivo traz as coordenadas, ele já cai no lugar certo. Se não, procure o endereço e coloque-o ali.' },
          { title: 'Ligue as suas leituras', body: 'Basta uma lista na web ou um servidor MQTT. Diga ao visualizador qual leitura pertence a qual sensor.' },
        ],
        after: ['O terceiro passo é igual para um edifício. ', 'Este terminal de ônibus está ligado assim', ', passo a passo.'],
      },
    ],
    shots: [
      { alt: 'A estação do teleférico às 17:19 do dia simulado, com luzes vermelhas e pistas fechadas com listras vermelhas', caption: 'Arraste a borda: o dia simulado às 11:29, com quatro teleféricos em operação, e às 17:19, com todos fechados.', before: { alt: 'A mesma estação às 11:29 do dia simulado, com luzes verdes e pistas abertas', labels: ['11:29', '17:19'] } },
      { alt: 'Medidor de neve em IFC ao lado da estação do teleférico, com a escala azul até 30 centímetros e a data da leitura', caption: 'O medidor no vale: 30 cm, medidos em 27 de dezembro de 2026 às 07:54.' },
      { alt: 'O mesmo medidor na neve aberta perto da estação superior, azul até 40 centímetros', caption: 'O medidor no topo: 40 cm. Ele fica perto do teleférico, não no ponto de medição real.' },
      { alt: 'Plataforma da estação de teleférico em IFC, com cabines vermelhas dando a volta na polia motriz sob um telhado de madeira', caption: 'A plataforma. O edifício vem do arquivo; o cabo e as cabines vêm do mapa.' },
      { alt: 'Vista durante a subida, com cabines no cabo, uma torre e pistas em vermelho na neve', caption: 'A subida. As torres vêm do mapa; a altura delas é estimada.' },
      { alt: 'Toda a estação de esqui de Reinswald vista do alto, com pistas em vermelho e três alturas da neve com a data', caption: 'A montanha inteira, com os três pontos medidos.' },
    ],
    honest: { title: 'Neve real, estação inventada', text: 'A estação de esqui, a região e a empresa dos teleféricos não têm nada a ver com esta página. O edifício é nosso e não se parece com o real. Não use este mapa para decidir se vai esquiar: pergunte à estação de esqui e leia o boletim de avalanches.' },
    limitsH: 'O que ele não faz',
    limits: [
      'Não diz quais teleféricos estão abertos hoje.',
      'Não informa sobre avalanches nem sobre a qualidade da neve.',
      'A montanha é desenhada a partir de um relevo mundial, então faltam as pequenas ondulações e os pequenos cortes do terreno.',
    ],
    toolWhy: 'Abra o IFC da sua estação ou do seu edifício e coloque-o na montanha dele. Grátis, e nada é enviado.',
  },
}

export const SNOW_GONDOLA_POST_PT = buildSnowGondolaPost(PT)
