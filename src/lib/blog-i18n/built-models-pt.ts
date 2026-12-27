import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const PT: BuiltModelsText = {
  lang: 'pt',
  category: 'Ferramentas e comparativos',
  posts: [
    {
      title: 'Modelo BIM de uma ponte: uma passarela em Kyoto para abrir e desmontar',
      seoTitle: 'Modelo BIM de ponte em IFC para baixar',
      seoDescription: 'Uma passarela completa em IFC 4.3: estacas, aparelhos de apoio, vigas, tabuleiro e guarda-corpos. Abra sobre o rio Kamo no seu navegador.',
      excerpt: 'Kyoto anunciou uma passarela aqui e depois disse não. Desenhamos outra, inventada, para ver duas coisas: como uma ponte se organiza em IFC e o que uma ponte faz com uma vista.',
      heroAlt: 'Modelo IFC de uma passarela esbelta de aço sobre o rio Kamo em Kyoto, com as colinas atrás e telhados de telha na frente',
      keywords: ['modelo bim ponte', 'pontes bim', 'ponte ifc', 'ifc 4.3 ponte', 'arquivo ifc exemplo', 'IfcBridge', 'IfcBridgePart', 'passarela 3d', 'bim infraestrutura'],
      faqs: [
        { q: 'De qual versão do IFC preciso para uma ponte?', a: 'IFC 4.3. Ela tem IfcBridge e as suas partes. Arquivos em IFC2x3 ou IFC4 costumam guardar a ponte como edifício ou como objetos genéricos.' },
        { q: 'Qual a diferença entre IfcBridge e IfcBridgePart?', a: 'IfcBridge é a obra inteira. IfcBridgePart a divide: fundações, encontros, pilares, superestrutura e tabuleiro. Vigas, lajes e guarda-corpos pertencem a uma parte.' },
        { q: 'Onde baixo uma ponte IFC de exemplo?', a: 'Aqui: abra a cena e baixe o arquivo, de cerca de 4 MB. A buildingSMART também publica pontes de exemplo no GitHub.' },
        { q: 'É a ponte planejada em Kyoto nos anos 1990?', a: 'Não. É uma ponte inventada em um lugar público e não copia aquele projeto.' },
      ],
      refNotes: ['Como a cidade anunciou aqui uma passarela em 1996 e a retirou em 1998.', 'Os nomes que uma parte de ponte pode ter: encontro, tabuleiro, fundação, pilar, superestrutura e outros.', 'Rio, caminhos, ruas e edifícios, dos seus colaboradores (ODbL).'],
      intro: [
        'Um modelo de ponte em IFC é um IfcBridge dividido em partes: fundações, encontros, pilares, superestrutura e tabuleiro. Cada parte guarda as suas vigas, apoios, lajes e guarda-corpos.',
        'Aqui está um completo, sobre o rio Kamo em Kyoto. É inventado. O rio, as ruas e as casas em volta vêm do mapa.',
      ],
      open: ['Você pode ', 'abrir a passarela sobre o rio', ' no navegador, sem conta, e baixar o arquivo.'],
      takeaways: [
        'Uma ponte não tem andares. A sua árvore vai por partes, das fundações ao tabuleiro.',
        'Mais da metade do concreto está nas fundações, onde ninguém vai ver.',
        'O arquivo responde às perguntas de quantidade. O mapa responde às do lugar.',
        'O que ninguém calculou também está escrito no arquivo.',
      ],
      parts: [
        {
          h: 'A ponte a que Kyoto disse não',
          p: [
            ['Em 1996 o prefeito de Kyoto anunciou uma passarela neste lugar, inspirada na Pont des Arts de Paris. Muita gente foi contra: contra a cópia, contra perder a vista das colinas, contra mais gente nas vielas. O plano ', 'foi retirado em 1998', '.'],
            'Não tomamos partido, e a nossa ponte não é aquele projeto. Mas a pergunta é boa. O que uma ponte faria com esta vista? Um desenho em papel branco não responde. Um modelo no lugar certo pelo menos mostra, e é para isso a imagem acima: mova a borda.',
          ],
        },
        {
          h: 'Como uma ponte se organiza em IFC',
          p: [['Um edifício vai por andares. Uma ponte vai por partes, e o IFC 4.3 ', 'tem uma lista de nomes para elas', '. A nossa usa cinco tipos em sete partes:']],
          table: {
            headers: ['Parte', 'O que contém', 'Elementos'],
            rows: [
              ['Fundações', '20 estacas escavadas, 4 blocos e as suas armaduras', '64'],
              ['Dois encontros', 'Muros de pedra, escadas, rampas dobradas, guarda-corpos e 2 apoios cada', '44'],
              ['Dois pilares', 'Fuste, travessa e 2 apoios cada', '8'],
              ['Superestrutura', 'Duas vigas de aço em segmentos, transversinas, mísulas e ligações parafusadas', '157'],
              ['Tabuleiro', 'Tábuas, guarda-corpos, luzes, bancos e juntas de dilatação', '150'],
            ],
          },
          after: 'São 423 elementos. Clique em qualquer um e a árvore se abre na parte dele, então você sempre sabe onde está.',
        },
        {
          h: 'Da estaca ao corrimão',
          p: [
            'Siga o peso de uma pessoa para baixo. Tábuas, uma transversina de aço, uma viga, um apoio de borracha, o pilar, o bloco, as estacas, o solo. Cada passo é um objeto com a sua própria classe, e você pode clicar em todos.',
            'Duas coisas merecem atenção. A viga fica mais alta sobre os pilares, de 0,65 a 1,15 metro, porque é ali que ela mais trabalha. E ela nunca toca a pedra: descansa em oito apoios, quatro filas de dois, para o aço poder crescer no verão.',
          ],
        },
        {
          h: 'O que as quantidades contam',
          p: ['O arquivo traz as suas próprias quantidades, então ninguém precisa medir o modelo à mão:'],
          table: {
            headers: ['Pergunta', 'Resposta no arquivo'],
            rows: [
              ['Comprimento e divisão', '68 m: 18 + 32 + 18'],
              ['Aço da estrutura', '61,3 toneladas'],
              ['Concreto', '582,5 m³'],
              ['Estacas, todas juntas', '252 m'],
              ['Área do tabuleiro', '265 m²'],
              ['Inclinação do tabuleiro e das rampas', '1:20 e 1:12'],
            ],
          },
          after: 'Olhe o concreto. Em uma ponte que parece tão leve, 332 desses metros cúbicos são estacas e blocos, debaixo da terra, onde nenhuma imagem de projeto mostra.',
        },
        {
          h: 'O que só o mapa conta',
          p: ['Nada disto está no arquivo IFC. Aparece quando a ponte está no lugar:'],
          list: [
            'A ponta oeste chega a um pequeno parque, a poucos passos de Pontochō. Essa viela é estreita, e mais gente passaria por ela.',
            'A ponta leste chega ao lado de uma rua com um trem e um canal embaixo. O mapa sabe por onde passam, não a que profundidade. As nossas estacas ficam do lado do rio.',
            'O caminho do rio continua por baixo da ponte, então alguém vai olhar para ela de baixo. O lado inferior também é uma fachada.',
          ],
        },
        {
          h: 'Confira o arquivo da sua ponte',
          p: [['Se a sua ponte vem de outro programa, olhe primeiro estas seis coisas. O que mudou no padrão está no ', 'nosso guia do IFC 4.3', '.']],
          steps: [
            { title: 'A versão', body: 'IFC4X3 no cabeçalho. Em versões anteriores não existe IfcBridge.' },
            { title: 'As partes', body: 'IfcBridgePart com o seu tipo: PIER, DECK e assim por diante. Uma única parte chamada “Ponte” com tudo dentro não ajuda ninguém.' },
            { title: 'Classes de verdade', body: 'Apoios como IfcBearing, estacas como IfcPile. Se tudo for IfcBuildingElementProxy, não dá para pedir nenhuma quantidade por classe.' },
            { title: 'Quantidades', body: 'Comprimentos, volumes e pesos no arquivo, não só em uma planilha à parte.' },
            { title: 'O lugar', body: 'Uma conversão cartográfica com o código certo. Para Kyoto é EPSG:6674. Abra o arquivo no mapa e olhe as duas pontas.' },
            { title: 'O que falta', body: 'Diga o que não foi calculado nem levantado. O nosso tem um conjunto de propriedades só para isso.' },
          ],
        },
      ],
      shots: [
        { alt: 'O rio Kamo com a passarela de aço inventada de margem a margem', caption: 'Arraste a borda: o rio como é hoje e com a nossa ponte inventada.', before: { alt: 'O rio Kamo entre Sanjō e Shijō, sem ponte', labels: ['Hoje', 'Com a ponte'] } },
        { alt: 'Passarela IFC com uma cor por parte: estacas em marrom, encontros em amarelo, pilares em verde, vigas em vermelho e tabuleiro em azul, sobre um bloco de terreno', caption: 'O mesmo arquivo, uma cor para cada tipo de parte. Em marrom, as fundações, debaixo da terra.' },
        { alt: 'Corte do terreno em um pilar da passarela: estacas, bloco, fuste, apoio, viga, tabuleiro e guarda-corpo', caption: 'Corte no pilar oeste. Os níveis do terreno vêm do relevo; o comprimento das estacas é suposto.' },
        { alt: 'A passarela IFC sozinha, de perfil, com estacas, pilares, encontros e postes de luz', caption: 'A ponte inteira de perfil, sem nada em volta.' },
        { alt: 'A passarela vista do caminho junto ao rio Kamo, na altura dos olhos, com árvores na margem', caption: 'Do caminho do rio, na altura de uma pessoa. Foi esta a vista que se discutiu.' },
      ],
      honest: { title: 'Um modelo para olhar, não um projeto', text: 'Ninguém calculou cargas, vibrações, cheias nem erosão, e não houve estudo do solo. Também não verificamos as normas japonesas. O arquivo diz isso no seu próprio conjunto de propriedades. Não construa com ele.' },
      limitsH: 'O que ele não faz',
      limits: [
        'Não tem alinhamento. Nosso visualizador lista IfcAlignment, mas não desenha, então as formas são sólidos comuns.',
        'Não diz se a ponte seria uma boa ideia. Só mostra o que se veria.',
        'A profundidade do trem e do canal não está no mapa, então o modelo não consegue verificar a distância.',
      ],
      toolWhy: 'Abra a sua própria ponte, em IFC 4.3 ou anterior. Grátis e sem enviar nada.',
    },
    {
      title: 'Reforma em IFC: existente, demolido e novo em 3D',
      seoTitle: 'Planta de demolição e construção em IFC',
      seoDescription: 'Um só arquivo IFC com o que fica, o que sai e o que é novo. Veja em 3D a reforma de um apartamento em Barcelona, dentro do seu prédio, e baixe o arquivo.',
      excerpt: 'Um apartamento no centro antigo de Barcelona antes, durante e depois da reforma, em um só arquivo IFC. E um prédio onde os depósitos viram elevador.',
      heroAlt: 'Apartamento no centro antigo de Barcelona visto de cima depois da reforma, com ladrilhos hidráulicos, andares superiores retirados e prédios vizinhos em volta',
      keywords: ['planta de demolição', 'demolir e construir', 'reforma ifc', 'reforma de apartamento 3d', 'bim reforma', 'fases revit demolição', 'elevador em prédio existente', 'ifc existente novo demolir'],
      faqs: [
        { q: 'Como o IFC marca uma parede que será demolida?', a: 'Com a propriedade Status, no conjunto comum do elemento: Pset_WallCommon nas paredes. O valor é DEMOLISH. Os outros são EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN e UNSET.' },
        { q: 'Um só arquivo IFC pode ter o antes e o depois?', a: 'Sim. Tudo está no arquivo, cada elemento com o seu estado, e o visualizador mostra ou esconde o que pertence a cada momento.' },
        { q: 'Que cores uso para demolir e construir?', a: 'Depende do país. Amarelo para o que sai e vermelho para o que é novo é comum na Itália, na Alemanha e na Áustria. Consulte a regra do lugar onde vai apresentar a planta.' },
        { q: 'Os cômodos também têm estado?', a: 'Não no conjunto padrão. Desenhamos os cômodos antigos e os novos como espaços separados e os marcamos em um conjunto de propriedades nosso.' },
      ],
      refNotes: ['Os valores que um elemento pode ter segundo o padrão: demolir, existente, novo, temporário e outros.', 'O Revit exporta uma fase do projeto, a última se nada for indicado.', 'Ruas e prédios em volta do apartamento e do prédio, dos seus colaboradores (ODbL).'],
      intro: ['Um arquivo IFC pode dizer de cada parede se ela fica, sai ou é nova. A propriedade se chama Status e os seus valores são EXISTING, DEMOLISH e NEW.', 'Aqui está um apartamento no centro antigo de Barcelona com tudo isso em um só arquivo, dentro do seu prédio e com os andares de cima retirados. O apartamento é inventado. A rua e os vizinhos vêm do mapa.'],
      open: ['Você pode ', 'abrir a obra do apartamento', ' no navegador e baixar o arquivo, sem conta.'],
      takeaways: ['Uma propriedade, Status, separa o existente, o demolido, o novo e o temporário.', 'O arquivo guarda as paredes que saem, então dá para medir a demolição.', 'As escoras também são objetos: chegam e vão embora.', 'Se faltam as paredes demolidas, olhe primeiro a exportação.'],
      parts: [
        {
          h: 'Quatro estados, um arquivo',
          p: [['O padrão tem ', 'uma lista curta de valores', ' para o que acontece com um elemento. No nosso apartamento, todo objeto com um papel na obra leva um:']],
          table: {
            headers: ['Status', 'O que é aqui', 'Objetos'],
            rows: [
              ['EXISTING', 'Paredes estruturais, vigas, sacadas, porta de entrada', '55'],
              ['DEMOLISH', '7 divisórias, 2 aberturas na parede estrutural, 7 portas, 5 janelas, pisos, cozinha e banheiro', '43'],
              ['NEW', '5 divisórias, uma abertura fechada, uma viga de aço, 4 portas, 5 janelas, pisos, luminárias, banheiro', '42'],
              ['TEMPORARY', '6 escoras de aço e 4 pranchas, enquanto se abre a parede estrutural', '10'],
            ],
          },
          after: 'Na imagem, o amarelo sai, o vermelho é novo, o azul é temporário e o cinza fica. Essas cores são nossas. As regras das plantas mudam de um país para outro; os valores do arquivo, não.',
        },
        {
          h: 'Para que serve a reforma',
          p: ['Antes, o apartamento tem nove cômodos, e três não têm janela: uma alcova, a sala de jantar e um quarto. Juntos somam 30 metros quadrados onde a luz do dia nunca entra.', 'Depois tem sete. Sala e cozinha são um só espaço de 32 metros quadrados que chega às sacadas. O que era escuro agora faz parte da sala ou de um quarto, ou virou closet e passagem. Dá para ler isso em uma tabela, mas ficar no meio da sala nova é mais rápido.'],
        },
        {
          h: 'O que o arquivo permite medir',
          p: ['Os elementos que saem continuam no arquivo, com as suas quantidades. Assim, as primeiras perguntas de quem faz a obra têm resposta:'],
          table: {
            headers: ['Pergunta', 'Resposta no arquivo'],
            rows: [
              ['Paredes a demolir', '76,5 m², 8,4 m³ antes de quebrar'],
              ['Revestimentos antigos a retirar', '81,7 m²'],
              ['Paredes novas', '48,2 m²'],
              ['Viga sobre a nova abertura', 'HEB 200, sobre dois apoios de concreto'],
              ['Escoras a alugar', '6'],
            ],
          },
          after: 'As escoras são a parte que quase toda planta esquece. Uma parede estrutural se abre em uma ordem: primeiro as escoras, depois a viga e por fim o vão. Se elas estão no modelo, alguém pensou nisso.',
        },
        {
          h: 'Um elevador onde não havia',
          p: [['O segundo arquivo é um prédio do Eixample. Ao lado de cada patamar havia um depósito, um em cima do outro. ', 'Nesta cena eles viram um elevador', '.'], 'O que sai é pouco e muito exato: sete portas, sete pedaços de parede e oito pedaços de laje, 24,5 metros quadrados no total. O que chega é uma caixa de elevador, sete portas de andar e uma cabine que sobe 19,65 metros. Os 546 objetos marcados como existentes ficam onde estão.'],
        },
        {
          h: 'Por que as suas paredes demolidas somem',
          p: [['Uma surpresa comum: o projeto tem as paredes antigas e o IFC não. Muitos programas exportam um só momento do projeto. No Revit você escolhe ', 'a fase a exportar', ', e se não disser nada é a última. A essa altura, as paredes antigas já não estão lá.'], 'Há duas saídas. Exportar dois arquivos, um por fase, e abri-los juntos. Ou escrever o estado em cada elemento e exportar de uma vista onde tudo aparece, se o seu programa permitir.'],
        },
        {
          h: 'Confira o seu próprio arquivo',
          p: [['Antes de enviar uma reforma, abra o arquivo e olhe estas cinco coisas. Se você tem dois arquivos em vez de um, ', 'compare as duas versões', '.']],
          steps: [
            { title: 'Existe Status?', body: 'Clique em uma parede e olhe em Pset_WallCommon. Se estiver só em uma propriedade do seu programa, os outros não vão encontrar.' },
            { title: 'Há algo em DEMOLISH?', body: 'Procure o valor. Zero resultados em uma reforma quer dizer que as paredes antigas não foram exportadas.' },
            { title: 'Tudo é NEW?', body: 'Algumas exportações marcam o prédio inteiro como novo. Olhe uma parede que você sabe que é antiga.' },
            { title: 'O antigo e o novo se sobrepõem?', body: 'Uma parede nova no lugar de uma antiga é normal. Duas novas no mesmo lugar, não.' },
            { title: 'As quantidades estão lá?', body: 'Sem áreas e volumes, o entulho precisa ser medido à mão.' },
          ],
        },
      ],
      shots: [
        { alt: 'O apartamento depois da reforma, visto de cima: sala grande com ladrilhos hidráulicos, dois quartos e um banheiro', caption: 'Arraste a borda: o apartamento antes e depois, do mesmo lugar.', before: { alt: 'O apartamento antes da reforma, visto de cima, dividido em nove cômodos pequenos', labels: ['Antes', 'Depois'] } },
        { alt: 'A obra vista de cima: divisórias a demolir em amarelo, paredes novas em vermelho, escoras em azul e o resto em cinza', caption: 'A obra. O amarelo sai, o vermelho é novo, o azul é temporário e o cinza fica.' },
        { alt: 'Sala nova com vigas de madeira, ladrilhos hidráulicos, ilha de cozinha e duas portas para as sacadas', caption: 'A sala nova, em direção às sacadas.' },
        { alt: 'Detalhe da obra: escoras e uma viga em azul sob uma parede estrutural cinza, entre divisórias amarelas e paredes novas vermelhas', caption: 'As escoras azuis seguram a parede estrutural enquanto ela é aberta.' },
        { alt: 'Corte de um prédio do Eixample com a escada e uma nova caixa de elevador em vermelho, do térreo ao último andar', caption: 'A nova caixa do elevador, onde ficavam os depósitos.' },
      ],
      honest: { title: 'Um apartamento inventado, não um projeto', text: 'Ninguém mora neste apartamento: nós o desenhamos dentro do contorno de um prédio do mapa. A viga e as escoras não foram calculadas, e as medidas do elevador são valores de demonstração, não uma norma. Quem decide o que segura uma parede é um engenheiro.' },
      limitsH: 'O que ele não faz',
      limits: ['Não tem datas nem tarefas. Os estados estão lá, o calendário não.', 'Não conta os resíduos por tipo, nem o espaço que o entulho ocupa depois de quebrado.', 'Não o conferimos com as normas de construção de Barcelona.'],
      toolWhy: 'Abra a sua própria reforma e procure DEMOLISH. Grátis, sem enviar nada.',
    },
  ],
}

export const BUILT_MODEL_POSTS_PT: BlogPost[] = buildBuiltModelPosts(PT)
