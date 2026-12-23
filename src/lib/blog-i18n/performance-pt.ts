// The viewer performance post in português. Structure comes from
// buildPerformancePosts() in blog-performance-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildPerformancePosts, type PerformanceText } from '../blog-performance-en'

const T: PerformanceText = {
  lang: 'pt',
  category: 'Ferramentas e comparativos',
  title: 'O que torna um visualizador IFC rápido no navegador, com as nossas próprias medições',
  seoTitle: 'Visualizador IFC rápido no navegador: o que testar',
  seoDescription: 'O que deixa um visualizador IFC rápido ou lento no navegador: abrir, girar, repouso e memória no celular, com medições e um teste de cinco minutos.',
  excerpt: 'Todo visualizador IFC diz que é rápido. Veja do que é feito esse “rápido”, o que medimos no nosso, o que não conseguimos provar e um teste de cinco minutos para qualquer visualizador, com o seu próprio modelo.',
  heroAlt: 'Modelo IFC do Hotel Vela aberto no navegador com o IFC Viewer Online',
  keywords: ['visualizador IFC rápido', 'visualizador IFC lento', 'desempenho visualizador IFC', 'visualizador BIM online rápido', 'visualizador IFC modelos grandes', 'abrir IFC no iPhone', 'fast IFC viewer', 'IFC viewer performance'],
  faqs: [
    { q: 'Qual é o visualizador IFC mais rápido?', a: 'Não encontramos um teste independente que os compare com os mesmos arquivos e computadores, por isso não reivindicamos o título. Faça o teste de cinco minutos deste artigo em dois ou três visualizadores com o seu maior modelo: essa resposta vale mais do que qualquer ranking.' },
    { q: 'Por que meu visualizador IFC está lento?', a: 'Depende de quando. Lento ao abrir: o arquivo está sendo convertido em geometria 3D. Lento ao girar: pixels ou objetos demais para o chip gráfico. Lento o tempo todo e com a ventoinha ligada: o visualizador pode estar desenhando mesmo sem nada se mover.' },
    { q: 'Um visualizador IFC no navegador usa a minha placa de vídeo?', a: 'Sim, por meio do WebGL. Em um notebook com dois chips gráficos, o navegador pode escolher o mais fraco; nas configurações gráficas do sistema operacional você indica qual usar. A primeira conversão de um IFC depende principalmente do processador e da memória.' },
    { q: 'Posso abrir um arquivo IFC grande no iPhone?', a: 'Às vezes. O limite é a memória, não a velocidade. A partir de 120 MB, nosso visualizador pergunta antes de converter um arquivo no celular ou tablet, porque a página pode fechar. No computador ele não pergunta.' },
    { q: 'Meus arquivos são enviados para deixar o visualizador mais rápido?', a: 'Não. O IFC é convertido no seu próprio dispositivo e o resultado fica guardado nele, em um armazenamento privado do navegador. É por isso que a segunda abertura é mais rápida.' },
  ],
  refNotes: [
    'Um engenheiro do WebKit descreve um limite flexível de cerca de 1,5 GB por página no iPhone, menor nos modelos com menos memória.',
    'Um desenvolvedor relata páginas encerradas ao chegar a 2 GB em um iPhone 17 Pro. A Apple não confirmou o número.',
    'Um desenvolvedor relata páginas que se encerram sem o aviso de que um site precisaria para reagir.',
    'O armazenamento privado do navegador onde fica o modelo convertido.',
  ],
  intro: [
    'Um visualizador pode abrir um modelo depressa e depois engasgar quando você o gira. Outro gira com fluidez, mas mantém a ventoinha ligada enquanto você lê uma propriedade. “Rápido” são várias coisas diferentes, e cada uma tem a sua causa.',
    'Acabamos de refazer a forma como o nosso visualizador usa o chip gráfico, o processador e a memória de cada dispositivo. Isto é o que aprendemos, com os números que deram certo e os que não esclareceram nada.',
  ],
  takeaways: [
    'Abrir, girar, ficar em repouso e a memória são problemas diferentes. Teste cada um separadamente.',
    'A segunda abertura do mesmo modelo levou 0,70 s em vez de 3,39 s no nosso teste, porque a conversão fica guardada.',
    'No celular o limite é a memória, não a velocidade. Um bom visualizador avisa antes de a página fechar.',
    'Não confie em quem diz ser “o visualizador mais rápido”, nem em nós. Teste com o seu próprio modelo: leva cinco minutos.',
  ],
  partsH: 'Lento em quê? Cinco problemas diferentes',
  partsTable: {
    headers: ['O que você percebe', 'O que está por trás', 'O que faz um bom visualizador'],
    rows: [
      ['A primeira abertura demora', 'O IFC é texto e precisa ser convertido em geometria 3D', 'Converte em segundo plano, para a página continuar respondendo'],
      ['A segunda abertura demora o mesmo', 'A conversão foi jogada fora', 'Guarda o modelo convertido no seu dispositivo'],
      ['Engasga ao girar o modelo', 'Pixels ou objetos demais por quadro', 'Desenha menos pixels em movimento e todos em repouso'],
      ['A ventoinha liga sem nada se mover', 'A mesma imagem é desenhada repetidamente', 'Para de desenhar até que algo mude'],
      ['A página fecha ou recarrega sozinha', 'O navegador ficou sem memória para aquela página', 'Define limites por dispositivo e pergunta antes de um arquivo arriscado'],
    ],
  },
  openH: 'Abrir: converter uma vez e reaproveitar',
  open1: ['Um arquivo IFC descreve um edifício; não contém triângulos prontos para desenhar. Convertê-lo é a parte cara. Nosso visualizador faz isso uma vez, em segundo plano, e guarda o resultado em um ', 'armazenamento privado do navegador', ' no seu dispositivo. Na próxima vez que você abrir o mesmo arquivo, essa etapa é pulada.'],
  openBars: {
    title: 'Tempo até o modelo aparecer na tela',
    labels: ['Um modelo, primeira vez', 'Um modelo, segunda vez', 'Três modelos, primeira vez', 'Três modelos, segunda vez'],
    caption: 'Modelo de exemplo Hotel Vela: arquitetura 5,2 MB, estrutura 1,4 MB, instalações 0,2 MB. Mediana de três rodadas no Chromium, em um computador com 12 núcleos e 16 GB, 24 de setembro de 2026, versão de desenvolvimento. Menos é melhor.',
  },
  open2: 'São arquivos pequenos, então observe a diferença entre a primeira e a segunda vez, não os segundos: um modelo grande demora muito mais na primeira vez. Se você apagar os dados do navegador, volta à primeira vez.',
  turnH: 'Girar o modelo: menos pixels enquanto ele se move',
  turn1: 'Uma tela moderna tem vários milhões de pixels, e o chip gráfico precisa preenchê-los a cada quadro. Para 60 quadros por segundo, há 16,7 milissegundos para cada um. Isto é o que um modelo de 66 MB custava em um chip Intel integrado, sem placa de vídeo dedicada:',
  turnBars: {
    title: 'Tempo gráfico por quadro, modelo de 66 MB',
    labels: ['Resolução completa (2×)', 'Reduzida (1,4×)', 'Básica (1×)'],
    caption: 'Medido no chip gráfico a 1920×1080, 22 de dezembro de 2026. Entre parênteses, os pixels desenhados por ponto de tela em cada eixo. Menos é melhor.',
  },
  turn2: 'Por isso, quando os quadros estão lentos, nosso visualizador reduz a resolução só enquanto o modelo se move e volta a desenhá-lo nítido assim que você para. Se uma redução ganha menos de 8 %, ela é desfeita: uma imagem mais borrada que não fica mais rápida não ajuda ninguém.',
  turnNote: 'Isso não resolve tudo. Com um modelo muito grande, o processador também limita a velocidade, e aí menos pixels não ajudam. Nos nossos testes, o modelo de 5 MB girou claramente com mais fluidez; com o de 66 MB, duas rodadas se contradisseram, por isso não afirmamos que houve melhora.',
  restH: 'Em repouso: não desenhar de novo a mesma imagem',
  rest1: 'A maior parte do tempo com um modelo é de leitura: uma propriedade, uma lista, um comentário. Muitos programas 3D continuam desenhando a mesma imagem nesse período. O nosso agora desenha quando a câmera ou o modelo muda, com uma verificação lenta caso algo tenha escapado.',
  restBars: {
    title: 'Imagens desenhadas por segundo sem nada se mover',
    labels: ['Modelo de 5 MB, antes', 'Modelo de 5 MB, agora', 'Modelo de 66 MB, antes', 'Modelo de 66 MB, agora'],
    caption: 'Primeira de duas rodadas em um notebook ocupado com outras tarefas, 22 de dezembro de 2026. Na segunda: de 15 para 1 e de 10 para 2,5. Não medimos a duração da bateria. Menos é melhor.',
  },
  phoneH: 'iPhone, iPad e Android: o limite é a memória',
  phone1: ['No celular, o problema normalmente não é a velocidade. Um engenheiro do WebKit descreve ', 'um limite flexível de cerca de 1,5 GB por página', ' no iPhone, e um desenvolvedor relata ', 'páginas encerradas ao chegar a 2 GB', ' em um iPhone 17 Pro. Outro relata que a página pode se encerrar ', 'sem nenhum aviso ao site', '. O Safari então a recarrega, o mesmo modelo é aberto e pode acontecer de novo. Por isso mudamos o que o visualizador faz em celulares e tablets:'],
  phoneList: [
    'Mantém menos geometria na memória do que no computador.',
    'A partir de 60 MB, não valida o arquivo automaticamente: você toca em Validar quando quiser.',
    'A partir de 120 MB, pergunta antes de converter. Você pode seguir com “Tentar mesmo assim”.',
    'Se a página fechou com um modelo aberto, ela volta em um modo mais leve. Se acontecer de novo logo em seguida, ela para e você decide.',
    'Se o navegador retirar o chip gráfico, o modelo é reconstruído com a mesma câmera, os elementos ocultos e as cores.',
  ],
  shot: {
    alt: 'Aviso do IFC Viewer Online em um celular: o dispositivo pode não ter memória suficiente para um IFC de 130 MB, com o botão Tentar mesmo assim',
    caption: 'A pergunta para um arquivo de 130 MB, com o botão “Tentar mesmo assim”. Visualizador real com a tela de um iPhone 14 Pro emulada; arquivo de teste preenchido até esse tamanho.',
  },
  testH: 'Teste qualquer visualizador IFC em cinco minutos',
  test1: 'Use o seu maior modelo, o mesmo computador e o mesmo navegador, com os outros programas fechados. Serve para qualquer visualizador, não só para o nosso.',
  steps: [
    { title: 'Abra o modelo e cronometre', body: 'Conte até conseguir girar o edifício, não até a barra de progresso terminar. Inclua o envio se o visualizador mandar o arquivo para um servidor.' },
    { title: 'Tente usar a página enquanto isso', body: 'Abra um menu enquanto o modelo carrega. Se nada responder, o visualizador está fazendo o trabalho no mesmo lugar que desenha a página.' },
    { title: 'Feche a aba e abra o modelo de novo', body: 'Se a segunda vez demorar tanto quanto a primeira, a conversão não está sendo guardada.' },
    { title: 'Gire o modelo inteiro e depois aproxime', body: 'A vista completa é a que tem mais objetos. Dentro de um cômodo há menos, mas eles ocupam mais a tela. Deve acompanhar a sua mão nas duas.' },
    { title: 'Deixe parado por um minuto', body: 'Olhe o monitor do sistema, ou o gerenciador de tarefas do próprio navegador no Chrome e no Edge. A atividade deve cair quase a zero.' },
    { title: 'Repita no celular', body: 'Use o modelo que você realmente abriria na obra. Veja se o visualizador avisa ou se a página simplesmente fecha.' },
  ],
  compare: ['Você também pode comparar o nosso visualizador com ele mesmo. Abra o ', 'hotel de exemplo como funciona hoje', ' e o ', 'mesmo modelo sem estas melhorias de desenho', '. Em um computador potente talvez você não veja diferença, e esse resultado também vale.'],
  otherH: 'Quando outra ferramenta é melhor para você',
  otherList: [
    'Modelos federados de várias centenas de MB no celular: use um computador, ou um serviço que prepare o modelo no servidor dele.',
    'Um computador com pouca memória e arquivos muito grandes todos os dias: um programa de desktop não esbarra nos limites de memória de uma aba do navegador.',
    'Um arquivo mais pesado do que deveria: reduza-o primeiro. Ajuda em todos os visualizadores.',
  ],
  otherMore: ['Se o seu arquivo nem abre, comece por ', 'por que arquivos IFC grandes travam o navegador', '.'],
  otherCompare: ['Para escolher por recursos e preço, veja o ', 'comparativo de visualizadores IFC gratuitos', '.'],
  limitsH: 'O que não provamos',
  limits: [
    'Não testamos em um iPhone físico. Usamos o motor do Safari com um perfil de iPhone em um computador, e isso não reproduz o limite de memória da Apple.',
    'Não comparamos os nossos tempos com os de outros visualizadores.',
    'Nossos números vêm de poucos modelos e de computadores com Linux. Os seus serão diferentes.',
  ],
  toolWhy: 'Abra o seu maior modelo e faça o teste. É grátis, sem conta, e o arquivo fica no seu dispositivo.',
}

export const PERFORMANCE_POSTS_PT: BlogPost[] = buildPerformancePosts(T)
