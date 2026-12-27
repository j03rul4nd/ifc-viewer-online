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
  ],
}

export const BUILT_MODEL_POSTS_PT: BlogPost[] = buildBuiltModelPosts(PT)
