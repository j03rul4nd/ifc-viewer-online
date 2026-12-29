import { buildWindTurbinePost, type WindTurbineText } from '../blog-wind-turbine-en'

const PT: WindTurbineText = {
  lang: 'pt',
  category: 'Ferramentas e comparativos',
  post: {
    title: 'Aerogerador em IFC: 40 torres antigas e uma nova',
    seoTitle: 'Modelo IFC de aerogerador para abrir e cortar',
    seoDescription: 'Um aerogerador IFC em uma serra real, ao lado dos que estão lá desde os anos 1990. Veja quais classes IFC usar, abra-o em corte e compare os tamanhos.',
    excerpt: 'Em uma serra de Navarra há 40 aerogeradores dos anos 1990. Colocamos ao lado deles um do tamanho de hoje, em um arquivo IFC que você pode abrir, cortar e ver por dentro.',
    heroAlt: 'Um grande aerogerador moderno em uma serra sob a luz quente do fim da tarde, com uma fileira de outros bem menores, dos anos 1990, ao fundo',
    keywords: ['aerogerador IFC', 'aerogerador BIM', 'turbina eólica modelo 3D', 'parque eólico BIM', 'tamanho de um aerogerador', 'impacto visual parque eólico', 'fundação de aerogerador', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: 'Qual é a classe IFC de um aerogerador?', a: 'O IFC 4.3 não tem uma própria. Usamos um IfcFacility para o conjunto e classes gerais para as partes, e cada parte diz no seu tipo o que é.' },
      { q: 'Qual é a altura de um aerogerador moderno em comparação com um dos anos 1990?', a: 'Neste exemplo, 199,5 metros até a ponta da pá, contra 59,5 metros.' },
      { q: 'Há um aerogerador novo previsto na Sierra del Perdón?', a: 'Não conhecemos nenhum projeto assim. O modelo é inventado e só está ali para comparar tamanhos.' },
      { q: 'Posso usar estas imagens em um pedido de licença?', a: 'Não. Para isso são necessárias fotomontagens verificadas, feitas com o método que o órgão licenciador exige.' },
    ],
    refNotes: ['A página da empresa proprietária sobre o parque: 40 aerogeradores de 500 kW com o cubo a 40 metros, os seis primeiros desde dezembro de 1994.', 'Uma pergunta de 2022 sobre quais classes usar para um aerogerador, com opiniões diferentes.', 'A classe para uma máquina que transforma energia mecânica em eletricidade.', 'Os aerogeradores antigos, a estrada e os caminhos, feitos por seus colaboradores (ODbL).'],
    intro: [
      'É difícil ter noção do tamanho de um aerogerador. Em um desenho ele é um número, e no alto de uma serra não há nada ao lado para comparar.',
      'Aqui há. A Sierra del Perdón, perto de Pamplona, tem 40 aerogeradores desde os anos 1990. Colocamos ao lado deles um do tamanho de hoje, em um arquivo IFC.',
    ],
    open: ['Você pode ', 'abrir a serra com o aerogerador', ' no navegador, sem conta. Os antigos vêm do mapa. O novo é inventado, e ninguém o planeja ali.'],
    takeaways: [
      'O IFC 4.3 não tem uma classe para aerogeradores. Você o monta com classes gerais e diz o que é cada parte.',
      'Três aerogeradores do tamanho de hoje têm tanta potência nominal quanto os 40 antigos.',
      'A 3,4 quilômetros, o novo parece tão alto quanto um antigo a 1 quilômetro.',
      'Quase tudo o que o sustenta está sob a grama: uma sapata de 24 metros de largura.',
    ],
    parts: [
      {
        h: 'Dois tamanhos, com trinta anos de diferença',
        p: [['Os seis primeiros aerogeradores desta serra começaram a funcionar em dezembro de 1994. ', 'A empresa proprietária os descreve', ' como os maiores do mundo na época. Ao lado de um de hoje, parecem maquetes.']],
        table: {
          headers: ['', 'Os da serra', 'O novo'],
          rows: [
            ['Altura do cubo', '40 m', '118 m'],
            ['Rotor', '39 m', '163 m'],
            ['Ponta da pá', '59,5 m', '199,5 m'],
            ['Potência nominal', '500 kW', '6.800 kW'],
          ],
        },
        after: 'O rotor dos antigos é uma suposição nossa, com base no tamanho comum dessa classe. Quarenta vezes 500 quilowatts são 20 megawatts. Três vezes 6,8 são 20,4.',
      },
      {
        h: 'O IFC não tem uma classe para aerogeradores',
        p: [
          ['Pontes, estradas e ferrovias têm classes próprias no IFC 4.3. Os aerogeradores não. ', 'Perguntaram sobre isso no fórum do padrão', ' em 2022, e não houve acordo sobre uma única resposta.'],
          ['Por isso, este é um jeito razoável de fazer, não o único. Não classifique o aerogerador inteiro como gerador: ', 'essa classe é para a máquina', ' que produz a eletricidade, e ela fica lá dentro.'],
        ],
        table: {
          headers: ['Parte', 'Classe', 'Tipo'],
          rows: [
            ['O aerogerador inteiro', 'IfcFacility', 'Aerogerador'],
            ['Sapata', 'IfcFooting', 'PAD_FOOTING'],
            ['128 chumbadores', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Torre de cinco segmentos', 'IfcElementAssembly', 'MAST'],
            ['Rotor e suas três pás', 'IfcElementAssembly, IfcMember', 'Nomes criados por nós'],
            ['Gerador', 'IfcElectricGenerator', 'Nome criado por nós'],
            ['Transformador', 'IfcTransformer', 'VOLTAGE'],
            ['Elevador', 'IfcTransportElement', 'ELEVATOR'],
            ['Luzes vermelhas', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'Os números do conjunto, como a altura do cubo e a área varrida, ficam em um conjunto de propriedades nosso. Outro programa consegue lê-lo, mas não vai reconhecê-lo pelo nome.',
      },
      {
        h: 'A sala de máquinas, aberta',
        p: ['A 118 metros de altura há uma sala do comprimento de um ônibus. O passeio retira um dos lados, e você vê como o vento vira eletricidade, da esquerda para a direita:'],
        steps: [
          { title: 'Rotor e eixo principal', body: 'As três pás giram devagar e com muita força.' },
          { title: 'Multiplicadora', body: 'Transforma o giro lento em rápido, como as marchas de uma bicicleta.' },
          { title: 'Gerador', body: 'Produz a eletricidade, a 690 volts.' },
          { title: 'Transformador', body: 'Eleva a tensão para 30.000 volts, para que a eletricidade possa seguir por cabos mais finos.' },
        ],
      },
      {
        h: 'Torre abaixo e sob a grama',
        p: [
          'A torre é um tubo de aço com 4,3 metros de largura no pé. Dentro dela há uma escada que sobe até 113 metros, um elevador para duas pessoas e os cabos que descem.',
          'O que ninguém vê em um passeio é a sapata. Neste modelo, ela é uma peça redonda de concreto com 24 metros de largura e 582 metros cúbicos. A terra volta por cima, e a grama cresce de novo.',
          'Nós não a calculamos. Uma sapata real depende do solo, e antes alguém precisa fazer sondagens.',
        ],
      },
      {
        h: 'De que tamanho ele parece visto de longe?',
        p: ['Depende do ângulo, e dá para calcular esse ângulo. A lua cheia tem cerca de meio grau de largura. Compare:'],
        table: {
          headers: ['A', 'Um antigo', 'O novo'],
          rows: [['1 km', '3,4°', '11,3°'], ['5 km', '0,7°', '2,3°'], ['15 km', '0,2°', '0,8°']],
        },
        after: 'São alturas em terreno plano, do pé até a ponta. Os morros escondem uma parte, e a névoa esconde mais. A imagem mostra o aerogerador a 5 quilômetros, com uma parte ampliada.',
      },
      {
        h: 'A luz vermelha à noite',
        p: ['No teto há duas luzes vermelhas que alertam os aviões. No arquivo elas são objetos como quaisquer outros, e a vista noturna do visualizador as acende.'],
      },
      {
        h: 'Faça com o seu próprio aerogerador',
        p: ['Funciona do mesmo jeito com o modelo de um fabricante ou com o seu:'],
        steps: [
          { title: 'Exporte em IFC', body: 'O IFC 4.3 é a melhor opção se você quer incluir obras de infraestrutura e terraplenagem. Versões mais antigas também abrem.' },
          { title: 'Dê a ele o seu lugar', body: 'Se o arquivo traz coordenadas, ele já cai na serra certa, na altura do terreno.' },
          { title: 'Olhe de onde as pessoas moram', body: 'Vá até o povoado mais próximo no mapa e vire-se para ele.' },
        ],
        after: ['Se ele cair no lugar errado, ', 'confira primeiro as coordenadas', '.'],
      },
    ],
    shots: [
      { alt: 'A mesma serra com um aerogerador novo, muito mais alto que a fileira de antigos ao fundo', caption: 'Arraste a borda: a serra hoje e com um aerogerador do tamanho atual.', before: { alt: 'A Sierra del Perdón com sua fileira de aerogeradores antigos', labels: ['Hoje', 'Com um novo'] } },
      { alt: 'Vista frontal de um aerogerador novo e alto ao lado de um antigo e pequeno, com um detalhe ampliado de uma pessoa ao pé dele', caption: 'O novo e o antigo, lado a lado. No quadro, ampliada: uma pessoa ao pé da torre.' },
      { alt: 'Sala de máquinas do aerogerador aberta em corte, com eixo, multiplicadora, gerador e transformador', caption: 'A sala de máquinas, em corte. As medidas e a disposição são supostas.' },
      { alt: 'Pé da torre aberto em corte, com armários elétricos, a cabine amarela do elevador, uma escada e cabos', caption: 'A entrada: armários, elevador e escada.' },
      { alt: 'O terreno cortado sob a torre, com a sapata larga e redonda em marrom-escuro', caption: 'O que fica sob a grama. A superfície do corte do concreto está desenhada em marrom-escuro.' },
      { alt: 'Uma pessoa de jaqueta amarela ao lado da escada de entrada e da torre branca', caption: 'Uma pessoa de 1,75 metro na porta.' },
      { alt: 'Paisagem vista a cinco quilômetros, com a serra ampliada em um quadro no qual o aerogerador novo se destaca acima dos antigos', caption: 'A 5 quilômetros. O quadro amplia três vezes o centro da imagem.' },
      { alt: 'O topo do aerogerador à noite, com duas luzes vermelhas acesas e os aerogeradores antigos ao fundo', caption: 'As luzes vermelhas à noite.' },
    ],
    honest: { title: 'Inventado e não calculado', text: 'O aerogerador novo não é um projeto e não copia nenhum fabricante. Não verificamos vento, cargas, solo nem rede elétrica. O mapa desenha os aerogeradores antigos que ficam perto do modelo, não os 40, e com um tamanho estimado, porque o OpenStreetMap só informa a potência deles.' },
    limitsH: 'O que ele não faz',
    limits: [
      'As pás ficam paradas. Um arquivo IFC não guarda movimento, e a cena não tem dados de vento.',
      'Não diz nada sobre ruído nem sobre a cintilação das sombras.',
      'Não é uma fotomontagem verificada. O órgão licenciador vai pedir uma.',
    ],
    toolWhy: 'Abra o IFC do seu aerogerador ou do seu edifício e coloque-o no morro dele. Grátis, e nada é enviado.',
  },
}

export const WIND_TURBINE_POST_PT = buildWindTurbinePost(PT)
