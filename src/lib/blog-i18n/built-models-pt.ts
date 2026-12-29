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
    {
      title: 'Corte e aterro em IFC: uma casa em um terreno íngreme',
      seoTitle: 'Casa em terreno inclinado: corte e aterro em IFC',
      seoDescription: 'Uma casa em uma encosta íngreme com escavação, muros de arrimo e aterros, em IFC 4.3. Veja cada corte em 3D sobre o relevo real e baixe os arquivos.',
      excerpt: 'Três níveis, um muro que segura o morro, dez cortes e oito aterros. Uma casa inventada acima de Barcelona para ver como a terraplenagem se escreve em IFC e para onde vai a terra.',
      heroAlt: 'Casa escalonada com telhados de telha que desce uma encosta íngreme, com a cidade de Barcelona e o mar ao fundo',
      keywords: ['corte e aterro', 'terraplenagem bim', 'casa em terreno inclinado', 'casa em declive corte', 'muro de arrimo ifc', 'ifc terreno', 'IfcEarthworksCut', 'volume de escavação', 'escavação revit'],
      faqs: [
        { q: 'Como modelar uma escavação em IFC?', a: 'Com IfcEarthworksCut, no IFC 4.3. O corte fica ligado ao terreno de onde sai, em geral um IfcGeotechnicalStratum.' },
        { q: 'Por que o meu volume de escavação sai grande demais?', a: 'Muitas vezes porque o corte é uma caixa simples que também contém ar acima da encosta. Conte só a parte que estava dentro do terreno.' },
        { q: 'A terra ocupa mais espaço depois de escavada?', a: 'Sim. A terra comum cresce cerca de um quarto: 100 metros cúbicos no terreno são 125 no caminhão. Argila e rocha crescem mais.' },
        { q: 'Posso usar estes muros na minha casa?', a: 'Não. Eles têm medidas usuais e ninguém os calculou. Uma encosta real precisa de um estudo do solo e de um engenheiro.' },
      ],
      refNotes: ['O que é um corte, de onde pode ser tirado e o que pode preenchê-lo.', 'Tabela 1-1: quanto a terra cresce ao ser escavada e quanto encolhe ao ser compactada.', 'O relevo da encosta, do instituto cartográfico da Catalunha (CC BY 4.0).', 'Rua, prédios e nomes em volta da casa, dos seus colaboradores (ODbL).'],
      intro: ['No IFC 4.3, a terra que sai é um IfcEarthworksCut e a terra que volta é um IfcEarthworksFill. Cada corte pertence ao terreno de onde é tirado.', 'Esta casa mostra como eles se encaixam. Ela fica em uma encosta íngreme acima de Barcelona, sobre o relevo do mapa. A casa é inventada, e ninguém a planeja ali.'],
      open: ['Você pode ', 'abrir a casa na sua encosta', ' no navegador e baixar os arquivos, sem conta.'],
      takeaways: ['Um corte é um vazio com volume, ligado ao terreno de onde sai.', 'A mesma terra tem três volumes: no terreno, no caminhão e compactada.', 'Três degraus pequenos pedem menos escavação em um só ponto do que uma grande plataforma.', 'Deixe a escavação no seu próprio arquivo, e nada será contado duas vezes.'],
      parts: [
        {
          h: 'A encosta decide a casa',
          p: ['Em um terreno plano, você escolhe um nível e desenha o resto. Em uma encosta, cada nível custa terra. Se a casa fica alta, o lado de baixo fica no ar. Se fica baixa, o lado de cima fica enterrado.', 'Aqui o terreno desce cerca de sete metros sob uma casa de doze metros de profundidade. Por isso a casa desce com ele: três níveis, cada um meio andar abaixo do anterior. Chega-se de carro por cima, e a sala fica embaixo, com a varanda e a vista.'],
        },
        {
          h: 'Escavar: dez cortes',
          p: [['O padrão diz o que é um corte: ', 'o vazio que fica em um pedaço de terreno', ', que depois pode ser preenchido por uma fundação ou por terra. No nosso arquivo são dez, cada um com o seu tipo e o seu volume:']],
          table: {
            headers: ['Corte', 'Tipo em IFC', 'No terreno'],
            rows: [
              ['Terra vegetal', 'TOPSOILREMOVAL', '139 m³'],
              ['Atrás do muro de cima', 'BASE_EXCAVATION', '297 m³'],
              ['Três degraus para os níveis', 'STEPEXCAVATION', '115 m³'],
              ['Pátio de chegada e escada ao lado da casa', 'CUT', '50 m³'],
              ['Valas dos muros e piscina', 'TRENCH, EXCAVATION', '13 m³'],
              ['Total', '', '614 m³'],
            ],
          },
          after: 'Quase metade está atrás do muro de cima. Esse vazio é mais largo que o próprio muro, porque ali precisa trabalhar gente sem que a terra caia em cima. A planta da casa pronta não mostra isso.',
        },
        {
          h: 'Segurar: um muro, um dreno e um vão',
          p: ['O morro não se apoia na casa. Ele se apoia em um muro de arrimo. Atrás do muro há brita, uma manta filtrante e um tubo furado que leva a água embora. Entre o muro e a casa corre um vão ventilado, e assim os quartos de trás ficam secos e têm janela.', 'Em um corte do modelo você vê tudo de uma vez. Cada peça é um objeto, e dá para perguntar a qualquer uma o que ela é.'],
        },
        {
          h: 'Aterrar: o que volta e o que vai embora',
          p: [['A terra muda de volume quando é movida. Usamos ', 'os fatores médios de um manual do exército dos Estados Unidos', ' para terra comum: 1 metro cúbico no terreno vira 1,25 no caminhão e 0,9 depois de compactado.']],
          table: {
            headers: ['Terra', 'No caminhão'],
            rows: [
              ['Tudo o que é escavado', '767 m³'],
              ['O que volta: atrás dos muros, sob o pátio e a varanda, terra vegetal', '622 m³'],
              ['O que vai embora de vez', '145 m³'],
              ['Brita comprada', '77 m³'],
            ],
          },
          after: 'Os caminhões levam 145 metros cúbicos, não 614. E os 614 precisam esperar em algum lugar da encosta enquanto os muros são feitos. É uma pergunta para a primeira reunião, e o modelo é um bom lugar para fazê-la.',
        },
        {
          h: 'Dois arquivos, e por quê',
          p: ['A casa é um IFC e a escavação é outro. Se os cortes estivessem no mesmo arquivo do terreno pronto, um programa que soma volumes poderia contar a mesma terra duas vezes.', ['Separados, os arquivos também contam a história em ordem: a encosta, os cortes, a casa. ', 'Abra só a escavação', ' e retire os cortes, passo a passo.']],
        },
        {
          h: 'Confira o seu próprio arquivo',
          p: [['Se você só precisa do número, ', 'há um jeito de calcular uma escavação a partir do modelo', ' sem desenhar os cortes. Se você os tem, olhe isto:']],
          steps: [
            { title: 'Cada corte tem o seu terreno?', body: 'Um corte solto não é válido. Ele precisa estar ligado a uma camada de solo ou a um aterro.' },
            { title: 'Há ar no corte?', body: 'Olhe de lado. Se ele passa acima da encosta, o volume está grande demais.' },
            { title: 'Qual volume é?', body: 'No terreno, solto ou compactado. O IFC tem uma quantidade diferente para cada um.' },
            { title: 'Os muros têm dreno?', body: 'Um muro de arrimo sem saída para a água é uma pergunta a fazer.' },
            { title: 'O aterro chega até o muro?', body: 'Um vazio entre o aterro e o muro quer dizer que falta alguma coisa.' },
          ],
        },
      ],
      shots: [
        { alt: 'A casa pronta vista da encosta, com os telhados, a piscina e a varanda', caption: 'Arraste a borda: a encosta antes e a casa no seu lugar.', before: { alt: 'A mesma encosta sem a casa, com grama e árvores', labels: ['Antes', 'Depois'] } },
        { alt: 'A mesma encosta já escavada: três degraus para os andares e uma cava larga atrás do muro de cima', caption: 'Arraste a borda: o que se escava, uma cor para cada tipo de corte, e o que fica.', before: { alt: 'A encosta antes da casa, cada corte na sua cor: vermelho atrás do muro, laranja nos andares, amarelo no pátio', labels: ['A escavar', 'Escavado'] } },
        { alt: 'Corte da encosta e da casa: três níveis que descem em degraus, cada um sobre a sua escavação', caption: 'Corte: três níveis, com meio andar entre um e outro.' },
        { alt: 'Corte atrás do muro de cima: brita, dreno, muro de arrimo e vão ventilado ao lado do quarto', caption: 'O muro segura o morro. A casa fica ao lado.' },
      ],
      honest: { title: 'Uma casa inventada em uma encosta real', text: 'O relevo, a rua e os vizinhos vêm do mapa. A casa, o jardim e a escavação são inventados. As camadas do solo são supostas, porque ninguém fez uma sondagem. Os muros e os taludes da obra não foram calculados.' },
      limitsH: 'O que ela não faz',
      limits: ['Não é um conselho para uma encosta real. Quem manda é o terreno, e alguém precisa estudá-lo.', 'Não mostra a ordem da obra nem a rampa das máquinas.', 'O relevo tem um ponto a cada poucos metros. Uma obra real precisa de um levantamento do lote.'],
      toolWhy: 'Abra a sua própria casa e coloque-a na sua encosta. Grátis, sem enviar nada.',
    },
    {
      title: 'De IFC para o Google Earth: KMZ ou GLB, no lugar certo',
      seoTitle: 'IFC no Google Earth: exportar para KMZ ou GLB',
      seoDescription: 'O Google Earth não abre IFC. Exporte o modelo em KMZ para o Earth Pro ou em GLB para a web, grátis no navegador, no lugar certo e voltado para o norte.',
      excerpt: 'O Google Earth não abre nenhum IFC. Um arquivo serve para o Earth Pro e outro para a web. Como criar os dois no navegador, e os três erros que deixam um prédio no ar.',
      heroAlt: 'Modelo IFC de uma casa em degraus na sua encosta, com ruas e prédios de Barcelona ao redor',
      keywords: ['ifc no google earth', 'importar ifc no google earth', 'ifc para kmz', 'ifc para kml', 'converter ifc para kml', 'revit para google earth', 'archicad google earth', 'importar glb google earth', 'modelo 3d kmz'],
      faqs: [
        { q: 'O Google Earth abre um arquivo IFC?', a: 'Não. O Google Earth Pro lê um KMZ com um modelo COLLADA dentro. O Google Earth na web lê um GLB. Antes é preciso converter o IFC.' },
        { q: 'Por que meu modelo flutua ou fica enterrado?', a: 'Uma altura acima do mar foi lida como altura acima do terreno, ou o contrário. Exporte primeiro sobre o terreno e mude só se precisar da cota exata.' },
        { q: 'Por que meu modelo aparece preto no Google Earth Pro?', a: 'No nosso teste, o Earth Pro em espanhol leu uma cor como 0.7098 como zero, porque em espanhol os decimais usam vírgula, como em português. O nosso KMZ escreve as cores sem ponto decimal.' },
        { q: 'As propriedades do IFC são mantidas?', a: 'Não. KMZ e GLB levam formas e cores. Guarde o IFC como original.' },
      ],
      refNotes: ['Que arquivos 3D o Google Earth na web aceita, e os limites. Lido em 28 de dezembro de 2026.', 'Como um KML coloca um modelo: posição, altura e giro.', 'Ruas, prédios e nomes ao redor da casa, dos seus colaboradores (ODbL).'],
      intro: ['O Google Earth não abre arquivos IFC. Para o Google Earth Pro, o programa de computador, você precisa de um KMZ. Para o Google Earth na web, de um GLB.', 'Dá para criar os dois no navegador, de graça e sem enviar o modelo. O difícil não é o formato. É o lugar: posição, altura e norte.'],
      open: ['Para praticar, ', 'abra esta casa em uma encosta', ' e exporte. Em uma encosta, todos os erros aparecem de uma vez.'],
      takeaways: ['O Earth Pro lê KMZ. O Earth na web lê GLB.', 'Ative o mapa antes de exportar: ele diz ao arquivo onde está o modelo.', 'Comece com a altura “Sobre o terreno”.', 'Formas e cores viajam. Classes e propriedades, não.'],
      parts: [
        {
          h: 'Que arquivo para qual Google Earth',
          p: ['Existem dois programas com o mesmo nome, e eles não leem os mesmos arquivos.'],
          table: {
            headers: ['', 'Google Earth Pro', 'Google Earth na web'],
            rows: [
              ['Arquivo', 'KMZ, com um modelo COLLADA', 'GLB'],
              ['Lugar', 'Escrito no arquivo', 'Você coloca à mão'],
              ['Norte', 'Escrito no arquivo', 'Já girado no nosso GLB'],
              ['Para enviar', 'Um arquivo por e-mail', 'Você compartilha o projeto'],
            ],
          },
          after: ['Na web, os modelos 3D ainda são um recurso experimental. ', 'A página de ajuda do Google', ' diz que GLB é o único formato aceito, que texturas vinculadas e animações não são compatíveis e que metais podem aparecer errados. Um projeto com modelos 3D também não pode ser exportado como KML ou KMZ.'],
        },
        {
          h: 'De IFC para KMZ ou GLB, passo a passo',
          p: ['Os passos são os mesmos para um modelo do Revit, Archicad, Tekla ou de qualquer programa que salve IFC:'],
          steps: [
            { title: 'Abra o IFC e ative o mapa', body: 'Se o arquivo tem coordenadas, o modelo vai para o seu lugar. Se não tem, busque o endereço e coloque o modelo ali.' },
            { title: 'Compare com o que está ao redor', body: 'Ruas e vizinhos devem combinar com o modelo. É mais fácil corrigir aqui do que depois.' },
            { title: 'Abra Exportar e procure Google Earth', body: 'Escolha “Earth Pro (KMZ)” ou “Earth web (GLB)”. Todos os modelos visíveis vão em um só arquivo, então oculte o que não quer enviar.' },
            { title: 'Para o Earth Pro, abra o KMZ', body: 'Basta um clique duplo. O programa voa até o modelo.' },
            { title: 'Para a web, importe o GLB', body: 'Em um projeto, escolha Arquivo e depois Importar arquivo. Em seguida, coloque o modelo com as coordenadas que a nossa janela mostra. Há um botão para copiá-las.' },
          ],
        },
        {
          h: 'Primeiro erro: a altura',
          p: [['Um KML pode contar a altura de duas maneiras: ', 'a partir do terreno ou a partir do mar', '. Se o seu térreo está a 120 metros acima do mar e o programa conta a partir do terreno, o prédio fica pendurado a 120 metros. Ao contrário, fica enterrado.'], 'Por isso colocamos os modelos sobre o terreno por padrão. A opção “Acima do nível do mar” serve para uma cota medida. Mesmo assim, o relevo do Google Earth pode diferir do seu em alguns metros, e um modelo correto pode parecer um pouco alto ou um pouco baixo.'],
        },
        {
          h: 'Segundo erro: o norte',
          p: ['Muitos modelos são desenhados retos na folha, e não voltados para o norte. Se o giro se perde, o prédio acaba atravessado na rua.', 'Há uma versão menor do mesmo erro. As grades dos mapas não apontam exatamente para o norte: a diferença pode ser de um ou dois graus. Em um prédio de 100 metros, dois graus deslocam a ponta em três metros e meio. A nossa exportação mede o giro no mapa, então inclui os dois.'],
        },
        {
          h: 'Terceiro erro: tamanho e peso',
          p: ['Se o modelo sai mil vezes menor, algum programa leu milímetros como metros. Os nossos arquivos estão em metros. O Google sugere um teste para um modelo que você não vê: aumentar a escala para 1000%.', 'O peso também conta. Um hospital com todos os tubos é demais para um globo. Paramos em um milhão de triângulos e deixamos de fora primeiro as peças menores. A janela diz quantas. Para decidir você mesmo, oculte tubos e móveis antes de exportar.'],
        },
        {
          h: 'O que se perde, e quando o globo não basta',
          p: ['No Google Earth, uma parede é uma forma com uma cor. Ela não sabe mais que é uma parede, em que andar está nem quanto resiste ao fogo. Para mostrar onde fica um projeto, basta. Para trabalhar nele, não.', ['Para isso, guarde o IFC e ', 'veja o modelo em um mapa 3D', ' que ainda lê os seus dados. Você pode clicar em uma parede, cortar o terreno ou mover o sol.']],
        },
      ],
      shots: [
        { alt: 'A casa da encosta no seu lugar no mapa 3D, ao lado da rua', caption: 'O modelo no seu lugar, antes de exportar. A casa é inventada; a encosta é real.' },
        { alt: 'A mesma casa apoiada na encosta, na altura certa', caption: 'Arraste a borda: a mesma casa com a altura errada e com a certa.', before: { alt: 'A casa pendurada no ar acima da encosta por causa de uma altura errada', labels: ['Altura errada', 'Sobre o terreno'] } },
        { alt: 'A casa vista de cima, voltada para o norte e alinhada com a rua', caption: 'Arraste a borda: com o giro perdido e com o giro certo.', before: { alt: 'A casa vista de cima, girada e atravessada na encosta', labels: ['Giro perdido', 'Norte certo'] } },
        { alt: 'Corte da casa no mapa, com os cômodos, as paredes e o terreno atrás', caption: 'Com o IFC você ainda pode cortar a casa e perguntar a cada peça o que ela é.' },
      ],
      honest: { title: 'O que testamos', text: 'Abrimos o nosso KMZ no Google Earth Pro 7.3, e o modelo apareceu no lugar certo, com as suas cores. Não verificamos passo a passo a importação do GLB na web: o Google a descreve como experimental, e ela pode mudar. As imagens são do nosso mapa, não do Google Earth. Não temos relação com o Google.' },
      limitsH: 'O que a exportação não faz',
      limits: ['Não leva texturas: cada peça tem a sua cor lisa.', 'Deixa de fora o terreno salvo como IfcSite, porque o Google Earth já tem o dele.', 'Não cria um KML só com o contorno do prédio.'],
      toolWhy: 'Abra o seu IFC, ative o mapa e salve o KMZ. Grátis, sem enviar nada.',
    },
  ],
}

export const BUILT_MODEL_POSTS_PT: BlogPost[] = buildBuiltModelPosts(PT)
