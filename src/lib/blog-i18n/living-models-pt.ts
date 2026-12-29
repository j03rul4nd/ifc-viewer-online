import type { BlogPost } from '../blog-posts'
import { buildLivingModelPosts, type LivingModelsText } from '../blog-living-models-en'

const PT: LivingModelsText = {
  lang: 'pt',
  category: 'Gêmeos digitais',
  posts: [
    {
      title: 'Modelo BIM de um túnel: ventiladores, luzes e sensores em ação',
      seoTitle: 'Túnel em BIM: ventilação, luz e sensores',
      seoDescription: 'Seis arquivos IFC de um túnel que trabalham juntos: os sensores notam o ar ruim e os ventiladores ligam. Abra direto no navegador.',
      excerpt: 'Um túnel rodoviário é uma máquina. Dividimos um em seis arquivos IFC, ligamos os sensores aos ventiladores e deixamos passar um dia simulado, do engarrafamento da manhã à fumaça no recuo.',
      heroAlt: 'Interior de um túnel rodoviário em IFC, com ventiladores azuis em funcionamento sob a abóbada, luminárias, placas e um sensor com a sua leitura',
      keywords: ['túnel BIM', 'modelo BIM de túnel', 'ventilação de túneis', 'ventilação longitudinal túnel', 'jato ventilador túnel', 'gêmeo digital túnel', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: 'Um arquivo IFC pode guardar leituras de sensores?', a: 'Pode guardar o histórico delas. As leituras ao vivo ficam melhor fora, ligadas ao sensor pelo GlobalId. O arquivo diz qual é o sensor e onde está; a fonte diz o que ele marca agora.' },
        { q: 'Qual é a classe IFC de um ventilador de túnel?', a: 'IfcFan. No nosso arquivo ele é do tipo TUBEAXIAL, e o conjunto de propriedades Pset_FanTypeCommon guarda a vazão, a rotação e a potência.' },
        { q: 'Um arquivo para o túnel inteiro ou um por disciplina?', a: 'Um por disciplina, todos com a mesma conversão cartográfica. Cada equipe responde pelo seu arquivo, e tudo se encaixa ao abrir.' },
        { q: 'Os valores são de um túnel real?', a: 'Não. O túnel, o tráfego, os limites e as cargas são inventados. O traçado da estrada e a montanha são reais.' },
      ],
      refNotes: ['A relação que une duas portas: aqui, um sensor ao seu controlador e o controlador a um ventilador.', 'A classe para o registro de como algo funcionou ao longo do tempo, medido ou simulado.', 'O traçado da estrada e o entorno, dos seus colaboradores (ODbL).'],
      intro: [
        'Um túnel rodoviário é uma máquina. Quando o ar piora, os sensores avisam um controlador, o controlador liga os ventiladores e os ventiladores empurram o ar para fora. A maioria dos modelos de túnel mostra só as paredes.',
        'Este mostra a máquina. Estrutura, pista, elétrica, ventilação, segurança e drenagem são seis arquivos IFC, e um dia simulado passa por eles em quatro minutos.',
      ],
      open: ['Você pode ', 'abrir o túnel em ação', ' no navegador, sem conta. O dia é simulado e o túnel é inventado; a montanha em volta é real.'],
      takeaways: [
        'Cada valor pertence a um objeto: a leitura ao sensor, a marcha ao ventilador, a carga ao transformador.',
        'O IFC diz o que está ligado a quê. O valor ao vivo fica fora e se une pelo GlobalId.',
        'As 136 luminárias do túnel juntas gastam menos da metade de um único ventilador.',
        'Você pode colocar as suas leituras no seu modelo do mesmo jeito.',
      ],
      parts: [
        {
          h: 'Seis arquivos, um túnel',
          p: ['Ninguém entrega um túnel em uma peça só. Cada disciplina entrega o seu arquivo, e a máquina só funciona quando eles combinam. Os nossos são 340 metros do mesmo tubo, com a mesma conversão cartográfica.'],
          table: {
            headers: ['Arquivo', 'O que contém', 'Elementos'],
            rows: [
              ['Estrutura', 'Revestimento, muro de testa, portas, guarda-corpos e parafusos dos painéis', '91'],
              ['Pista', 'Pavimento, meios-fios, pintura e placas', '94'],
              ['Elétrica', '184 luminárias, 9 quadros, um transformador, eletrocalhas e eletrodutos', '471'],
              ['Ventilação', '10 ventiladores, 16 sensores, 4 comportas de fumaça, um duto e um controlador', '52'],
              ['Segurança', 'Rede de incêndio, hidrantes, sinais de faixa, câmeras e pontos de emergência', '128'],
              ['Drenagem', 'Grelhas, poços de visita e tubos', '71'],
            ],
          },
        },
        {
          h: 'O ar: quem percebe e quem age',
          p: [
            'Na parede há quatro grupos de sensores. Cada grupo mede monóxido de carbono, dióxido de nitrogênio, visibilidade e velocidade do ar. O tráfego piora o ar à medida que entra, então o último grupo marca mais que o primeiro.',
            ['No arquivo eles não são caixas soltas. Cada sensor tem uma porta ', 'unida a uma porta do controlador', ', e o controlador está unido aos dez ventiladores e às quatro comportas. Trinta sinais ao todo. Se você selecionar um ventilador, pode saber quem manda nele.'],
          ],
        },
        {
          h: 'Engarrafamento às oito da manhã',
          p: ['Esta é a parte para assistir. O relógio começa à meia-noite e cada hora dura dez segundos.'],
          steps: [
            { title: 'O tráfego fica lento', body: 'Pouco antes das oito os carros se arrastam. Os sinais de faixa ficam âmbar. Um carro lento passa mais tempo no tubo e suja mais o ar.' },
            { title: 'Os sensores sobem, um depois do outro', body: 'O da entrada continua verde. Mais para dentro ficam âmbar, e o mais fundo, vermelho. A leitura flutua ao lado de cada um.' },
            { title: 'Os ventiladores respondem em degraus', body: 'Primeiro quatro, depois seis, e os dez quando não basta. Ligados ficam azuis, e a velocidade do ar sobe com eles.' },
            { title: 'O controlador espera', body: 'Quando o ar melhora, os ventiladores não param na hora. Se parassem, passariam a manhã ligando e desligando.' },
          ],
        },
        {
          h: 'Para onde vai a energia',
          p: [
            'O transformador carrega a soma de todo o resto, e você pode conferir. No arquivo, uma luminária do túnel gasta 60 watts e há 136: 8,2 quilowatts com todas no máximo. Um ventilador gasta 22 quilowatts e há dez: 220.',
            'Então não são as luminárias que definem o tamanho deste transformador. São os ventiladores, nos poucos momentos do dia em que todos funcionam. Uma lista de equipamentos diria o mesmo, mas aqui você vê acontecer.',
            'As luminárias têm o seu próprio dia. Perto da entrada seguem a luz de fora, para a vista se acostumar ao escuro. Mais para dentro não é preciso.',
          ],
        },
        {
          h: 'Duas e meia: fumaça no recuo',
          p: ['Uma van para com fumaça no motor. Agora quatro arquivos precisam combinar no mesmo instante.'],
          list: [
            'Ventilação: os dez ventiladores funcionam e as comportas sobre o recuo se abrem.',
            'Segurança: as faixas fecham e as placas dos pontos de emergência acendem em verde.',
            'Elétrica: todas as luminárias vão ao máximo, seja qual for a hora.',
            'Estrutura: as portas estão onde as placas dizem. Vale conferir antes que alguém construa.',
          ],
          after: 'É um esquema da ideia, não um estudo de incêndio. Mostra quais objetos precisam reagir, não se a fumaça sairia.',
        },
        {
          h: 'Qual objeto guarda qual valor',
          p: ['Os conjuntos de propriedades são os do padrão, então outro programa também consegue ler.'],
          table: {
            headers: ['Objeto', 'Classe', 'Fixo, no arquivo', 'Muda durante o dia'],
            rows: [
              ['Ventilador', 'IfcFan', 'Vazão, rotação e potência', 'Ligado ou parado'],
              ['Sensores de ar', 'IfcSensor', 'O que mede e onde está', 'A leitura'],
              ['Controlador', 'IfcController', 'Seus três limites, inventados', 'Nível de 0 a 3'],
              ['Comporta de fumaça', 'IfcDamper', 'Quando abre', 'Aberta ou fechada'],
              ['Luminária', 'IfcLightFixture', 'Watts', 'Parte da luz máxima'],
              ['Transformador', 'IfcTransformer', 'Tensões e potência, 400 kVA', 'Carga'],
            ],
          },
          after: ['O padrão também tem uma classe para ', 'o registro de um funcionamento ao longo do tempo', '. Nosso visualizador ainda não a lê, então os valores que mudam vêm de fora do arquivo.'],
        },
        {
          h: 'Faça com os seus sensores',
          p: ['É preciso uma fonte, uma regra e um elemento. Para isso o visualizador não envia o seu modelo a lugar nenhum.'],
          steps: [
            { title: 'Abra o seu IFC', body: 'Seus sensores deveriam ter classe e nome. Se todos forem IfcBuildingElementProxy, você ainda pode escolhê-los à mão.' },
            { title: 'Adicione a fonte', body: 'Um endereço que responda com as suas leituras em JSON ou CSV, ou um servidor MQTT. Diga de quanto em quanto tempo perguntar.' },
            { title: 'Una uma leitura a um elemento', body: 'Escolha o dispositivo na fonte e o elemento no modelo.' },
            { title: 'Escreva a regra', body: 'Por exemplo: acima deste valor, âmbar. A partir daí a cor muda sozinha, e a leitura pode flutuar ao lado do elemento.' },
          ],
        },
      ],
      shots: [
        { alt: 'Interior do túnel IFC à noite, com luminárias na abóbada e sensores verdes', caption: 'Meia-noite no túnel. Pouco tráfego, ar bom, luz baixa. Valores simulados.' },
        { alt: 'Sensores na parede do túnel com a leitura ao lado: 14 ppm em verde perto da entrada e 26 ppm em âmbar mais para dentro', caption: 'Os sensores durante o engarrafamento, cada um com a sua leitura. Valores simulados em equipamentos inventados.' },
        { alt: 'Ventiladores azuis sob a abóbada do túnel IFC enquanto os sinais de faixa âmbar indicam trânsito lento', caption: 'Os ventiladores ligados ficam azuis. Valores simulados.' },
        { alt: 'Transformador e quadros do túnel IFC na sala ao lado do tubo, com a carga flutuando acima', caption: 'A sala do transformador. A carga é a soma de luminárias, ventiladores e o resto. Valores simulados.' },
        { alt: 'Recuo do túnel IFC com comportas de fumaça abertas em âmbar e placas de emergência acesas em verde', caption: 'Fumaça no recuo: comportas abertas, faixas fechadas, placas acesas. Um esquema da ideia, não um estudo de incêndio.' },
      ],
      honest: { title: 'Um túnel inventado e um dia inventado', text: 'Existe um túnel sob este passo, e não é este. Desenhamos o nosso com medidas usuais e inventamos o tráfego, os limites e as cargas. Não use nenhum destes números em um projeto.' },
      limitsH: 'O que ele não faz',
      limits: [
        'Não é um estudo de ventilação. O ar é uma soma simples para quatro trechos do tubo.',
        'Os ventiladores mudam de cor, mas não giram.',
        'O visualizador mostra leituras. Não envia ordens a nenhum equipamento.',
      ],
      toolWhy: 'Abra o seu túnel, ou um dos arquivos dele. Grátis e sem enviar nada.',
    },
    {
      title: 'Trens ao vivo em uma estação IFC: Tóquio sob a rua',
      seoTitle: 'Estação em BIM com trens de Tóquio ao vivo',
      seoDescription: 'Uma estação IFC sob uma rua de Tóquio, com trens que seguem os reais. Veja o que é ao vivo, o que é calculado e como as plataformas reagem.',
      excerpt: 'Abrimos uma rua de Shinjuku e colocamos uma estação IFC embaixo. Os trens nas plataformas seguem os reais, com dados abertos, e o piso e os painéis reagem quando um deles chega.',
      heroAlt: 'Rua de Shinjuku aberta mostrando o modelo IFC de uma estação, com um trem na plataforma e torres acima',
      keywords: ['BIM ferroviário', 'modelo BIM estação', 'gêmeo digital ferrovia', 'mapa metrô Tóquio 3D', 'trens Tóquio tempo real', 'mapa de trens ao vivo', 'estação IFC', 'ODPT'],
      faqs: [
        { q: 'Os trens estão exatamente onde os vejo?', a: 'Não ao metro. A fonte diz em que estação um trem está, ou entre quais duas. O visualizador calcula o movimento no meio, com o trem acelerando e freando como os trens fazem.' },
        { q: 'Por que a estação está vazia?', a: 'Pode ser noite em Tóquio, quando o metrô fecha. Aperte o botão que reproduz a manhã gravada. O rótulo então diz que é uma gravação, e de que dia.' },
        { q: 'Preciso de uma chave para os dados?', a: 'Para esta fonte da Toei, não. Outras operadoras do Japão pedem cadastro antes.' },
        { q: 'É a estação real?', a: 'O lugar, os trilhos e as plataformas vêm do mapa. As salas e as profundidades são valores típicos, desenhados por nós. Não é um levantamento.' },
      ],
      refNotes: ['Em que estação está cada trem, ou entre quais duas. CC BY 4.0.', 'Ruas, trilhos, plataformas e edifícios, dos seus colaboradores (ODbL).'],
      intro: [
        'Os trens desta estação seguem os reais. A Toei publica onde está cada trem do seu metrô, e o visualizador o move ao longo da plataforma do nosso modelo IFC.',
        'Em cima há uma rua de Shinjuku, aos pés das torres do Governo Metropolitano. Nós a abrimos para você olhar dentro.',
      ],
      open: ['Você pode ', 'abrir a estação e esperar um trem', '. Funciona no navegador, sem conta.'],
      takeaways: [
        'Uma linha de dados abertos basta para mover um trem por dentro de um edifício.',
        'A fonte dá uma estação ou um trecho. O movimento no meio é calculado, e nós dizemos isso.',
        'O piso e os painéis são objetos IFC, então uma regra pode fazê-los reagir a um trem.',
        'Quando Tóquio dorme, você pode reproduzir uma manhã gravada, com a data na tela.',
      ],
      parts: [
        {
          h: 'Uma estação é um edifício sob uma rua',
          p: [
            'Na maioria dos mapas, uma estação de metrô é um ponto com um nome. Aqui ela tem quatro níveis: a rua, os corredores, o saguão e as plataformas. O modelo tem cerca de 1.300 objetos, das catracas aos elevadores.',
            'O chão se abre só onde está a estação, então você nunca perde a rua de vista. É a parte útil para quem projeta no subsolo: você vê o que tem em cima.',
          ],
        },
        {
          h: 'O que é ao vivo e o que é calculado',
          p: [['A cada 30 segundos o visualizador consulta ', 'a fonte aberta da Toei', '. Na tela se juntam informações de tipos diferentes, e nem todas são igualmente seguras.']],
          table: {
            headers: ['O que você vê', 'De onde vem'],
            rows: [
              ['Quais trens circulam, em que linha e em que sentido', 'Ao vivo, da fonte'],
              ['Quanto atraso um trem tem', 'Ao vivo, da fonte'],
              ['Em que estação está, ou entre quais duas', 'Ao vivo, da fonte'],
              ['O seu ponto no trilho entre duas estações', 'Calculado pelo visualizador'],
              ['A plataforma que usa', 'Deduzida do sentido e dos trilhos do mapa'],
              ['A profundidade dos trilhos e a forma das salas', 'Valor de demonstração, típico'],
            ],
          },
        },
        {
          h: 'A estação responde',
          p: ['Ver um trem passar é agradável. Torna-se útil quando o edifício sabe disso. Por isso ligamos o piso tátil e os painéis de partidas de cada plataforma ao trilho ao lado.'],
          list: [
            'Laranja: um trem está vindo para esta plataforma.',
            'Verde: há um trem parado aqui.',
            'Sem cor: o trilho está livre.',
          ],
          after: 'Em um projeto seu, poderia ser o elevador que atende essa plataforma, a ventilação do saguão ou o turno da limpeza. A regra é a mesma.',
        },
        {
          h: 'Quando Tóquio dorme',
          p: ['O metrô fecha à noite, e uma estação vazia não explica nada. Então gravamos uma manhã, a de segunda-feira, 28 de dezembro de 2026, e você pode reproduzi-la quando quiser. Ela mantém a sua hora e a sua data, e o rótulo diz Gravado. Nunca se passa por ao vivo.'],
        },
        {
          h: 'Faça com a sua estação',
          p: [['Este artigo não explica a fonte em si. Para isso, leia ', 'como conectamos os dados de transporte de Tóquio', '. Com o seu próprio modelo são quatro passos:']],
          steps: [
            { title: 'Coloque a estação no lugar', body: 'Com a conversão cartográfica, ou à mão. Os trilhos do mapa deveriam passar ao longo das suas plataformas.' },
            { title: 'Ligue os trens', body: 'Escolha uma fonte ao vivo, se houver para a sua cidade. Se não houver, trens simulados circulam nos trilhos do mapa, e o rótulo diz isso.' },
            { title: 'Dê aos trilhos a sua altura', body: 'Um mapa não sabe a que profundidade está um trilho. O seu modelo sabe.' },
            { title: 'Una uma plataforma ao seu trilho', body: 'Escolha os elementos que devem reagir e a cor de cada estado.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku visto do alto, com o chão aberto sobre uma estação IFC e as torres em volta', caption: 'A estação sob a sua rua. Lugar e contornos do mapa; salas e profundidades são valores típicos.' },
        { alt: 'Plataforma da estação IFC com um trem do metrô parado ao lado', caption: 'Na plataforma. O trem segue um real; a estação é o nosso modelo.' },
        { alt: 'Piso tátil e painéis de partidas da plataforma IFC em laranja enquanto um trem se aproxima', caption: 'Laranja: um trem está vindo para esta plataforma.' },
        { alt: 'A mesma plataforma com piso e painéis em verde e um trem parado', caption: 'Verde: o trem está aqui.' },
        { alt: 'A mesma estação durante a manhã gravada, com o rótulo que diz isso', caption: 'A manhã gravada de 28 de dezembro de 2026, com o seu rótulo.' },
      ],
      honest: { title: 'Dados abertos, modelo nosso', text: 'A Toei e a ODPT publicam os dados dos trens e não têm nada a ver com esta página. A estação é uma demonstração desenhada sobre os trilhos do mapa. Não a use para se orientar nem para pegar um trem.' },
      limitsH: 'O que ele não faz',
      limits: [
        'Não é um horário. Para a sua viagem, use o serviço da operadora.',
        'Mostra só os trens que a Toei publica. Outras empresas também circulam em Shinjuku.',
        'Não diz quantas pessoas há em cada trem. A fonte que usamos não informa.',
      ],
      toolWhy: 'Abra o IFC da sua estação ou do seu edifício. Grátis e sem enviar nada.',
    },
  ],
}

export const LIVING_MODEL_POSTS_PT: BlogPost[] = buildLivingModelPosts(PT)
