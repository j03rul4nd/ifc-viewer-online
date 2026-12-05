// Os seis artigos do gémeo de estância de esqui (Grandvalira) em português.
// Estrutura em buildSkiPosts() de blog-ski-twin-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildSkiPosts, type SkiText } from '../blog-ski-twin-en'

const T: SkiText = {
  lang: 'pt',
  category: 'Gêmeos digitais',
  previewTitle: 'Disponível já',
  preview: ['As camadas de esqui gratuitas — pistas e teleféricos sobre o terreno, o voo, o visualizador de capturas 3D, os pinos 360 e o identificador de picos — estão abertas no visualizador: ', 'abrir Grandvalira em 3D', '. As funções de servidor (feed de estado dos teleféricos, meteorologia por setor, vídeo para 3D) são pagas e estão disponíveis a pedido. Os vídeos são gravados em Grandvalira depois da viagem de captura; até lá, cada um mostra um quadro provisório.'],
  pending: 'Vídeo em produção.',
  tiersH: 'O que é gratuito e o que é pago',
  tiersHeaders: ['Função', 'Gratuito, no seu navegador', 'Pago, processado nos nossos servidores'],
  tiersRows: [
    ['Pistas e teleféricos em 3D', 'Sim: dados do OpenSkiMap sobre o terreno', '—'],
    ['Sombreamento por declive', 'Sim: calculado a partir do modelo de elevação', '—'],
    ['Identificar picos numa foto', 'Sim: o horizonte é calculado no seu dispositivo', '—'],
    ['Ver capturas 3D e fotos 360 publicadas', 'Sim', '—'],
    ['De vídeo para 3D (gaussian splats, nuvens de pontos)', '—', 'Processamento por GPU dos seus vídeos e fotos'],
    ['Georreferenciar capturas com GPS e terreno', 'Colocação manual com três pontos, para ver', 'Alinhamento automático e ajuste ao terreno'],
    ['Estado dos teleféricos e pistas', '—', 'Conector ao feed próprio da estância'],
    ['Meteorologia e neve por setor', 'Link para previsões públicas', 'Previsão licenciada ou estações da própria estância'],
    ['Cobertura de neve por satélite', '—', 'Processamento do Sentinel-2 por data'],
  ],
  tiersCaption: 'As funções gratuitas correm no navegador do leitor e não enviam nada. As pagas precisam de processamento na nossa infraestrutura e estão disponíveis a pedido.',
  creditsTitle: 'Dados e créditos',
  credits: 'Pistas, teleféricos, postes e picos: © colaboradores do OpenStreetMap, disponível sob a Open Database Licence (ODbL), via OpenSkiMap. Terreno: Copernicus DEM GLO-30, © DLR e.V. e © Airbus Defence and Space GmbH, fornecido no âmbito do COPERNICUS pela União Europeia e pela ESA. Cobertura de neve: contém dados modificados do Copernicus Sentinel-2. Meteorologia: Open-Meteo, CC BY 4.0. Grandvalira apenas nomeia o lugar; este trabalho não é afiliado nem apoiado pela estância.',
  cta: ['Gere uma estância de esqui, uma operadora de montanha ou uma engenharia de teleféricos? ', 'Junte-se à lista de espera', ' e abrimos-lhe primeiro as camadas pagas, no seu próprio domínio.'],
  articles: {
    day: {
      title: 'De um dia de esqui a um gémeo 3D: Grandvalira com uma câmara 360',
      seoTitle: 'De um dia de esqui a um gémeo 3D com câmara 360',
      seoDescription: 'Como um dia de vídeo 360 em Grandvalira se torna uma captura 3D georreferenciada sobre o terreno real: fotogramas, structure from motion, gaussian splats.',
      excerpt: 'Um dia nas pistas com uma Insta360 X4, um iPhone e uma Osmo Pocket 3, transformado em gaussian splats colocados sobre o terreno real de Grandvalira, junto às pistas e teleféricos.',
      keywords: ['modelo 3D estância de esqui', 'gaussian splatting câmara 360', 'reconstrução 3D Insta360 X4', 'gémeo digital estância de esqui', 'gaussian splat terreno'],
      faqs: [
        { q: 'Que câmaras usaram?', a: 'Uma Insta360 X4 para vídeo 360 com GPS, um iPhone para fotos com GPS no ficheiro e uma DJI Osmo Pocket 3 para vídeo estabilizado sem GPS.' },
        { q: 'Posso ver o resultado no telemóvel?', a: 'Sim. As capturas publicadas ficam por volta de um milhão de splats para abrirem num iPhone recente. As maiores são para computador.' },
        { q: 'Converter vídeo em 3D é gratuito?', a: 'Não. Ver uma captura publicada é gratuito. Converter vídeo em 3D precisa de processamento por GPU nos nossos servidores e faz parte dos planos pagos, disponíveis a pedido.' },
      ],
      intro: 'Uma estância de esqui são algumas centenas de hectares de terreno, uma rede de pistas e dezenas de teleféricos. Quase todas as suas vistas 3D são desenhadas à mão para um mapa de pistas. Quisemos ver até onde chega um único dia de gravação: o que um esquiador com três câmaras de consumo consegue captar e como fica depois de colocado sobre o terreno real.',
      takeaways: [
        'Três câmaras, um dia: vídeo 360 com GPS, fotos de telemóvel com GPS e vídeo de gimbal sem GPS.',
        'Os fotogramas são escolhidos pela distância percorrida e pela nitidez, e reconstruídos com structure from motion.',
        'O resultado é um gaussian splat colocado sobre o modelo do terreno, junto às pistas e teleféricos do OpenStreetMap.',
        'Ver é gratuito no navegador; converter vídeo em 3D é um trabalho pago no servidor.',
      ],
      sections: [
        { h: 'O que captámos', p: ['A câmara 360 foi num bastão por pistas de Grau Roig e Pas de la Casa, a gravar vídeo equirretangular 8K com GPS. O iPhone tirou fotos de miradouros e estações de teleférico. A Osmo Pocket 3 filmou passagens suaves ao longo das linhas dos teleféricos. Um telemóvel registou ainda o track GPX do dia inteiro.'] },
        { h: 'Do vídeo a fotogramas nítidos', p: ['Uma reconstrução precisa de imagens nítidas que se sobreponham, não de 30 fotogramas por segundo. Escolhemos fotogramas pela distância percorrida, usando a velocidade do GPS, e descartamos os desfocados com um teste de nitidez. Cada fotograma 360 é dividido em oito vistas normais, e o esquiador e o bastão são mascarados.'] },
        { h: 'Structure from motion', p: ['O COLMAP encontra pontos coincidentes entre fotogramas e o GLOMAP resolve as posições das câmaras e uma nuvem de pontos esparsa da encosta. A neve dificulta: grandes zonas brancas têm poucos detalhes. Rochas, árvores, vedações, postes e balizas sustentam a reconstrução.'] },
        { h: 'Gaussian splats sobre o terreno real', p: ['A nuvem esparsa e as posições das câmaras treinam um gaussian splat: milhões de pequenos elipsoides coloridos que mostram a cena tal como era. Depois de limpo, é comprimido e colocado sobre o modelo do terreno com a transformação calculada a partir do GPS, para coincidir com as pistas e teleféricos do OpenStreetMap.'] },
        { h: 'Quão perto fica da realidade', p: ['Ao longo do percurso da câmara, um splat parece-se muito com o vídeo. Longe dele, o detalhe cai depressa e os campos de neve sem detalhes ficam suaves. Para vistas de marketing e contexto as-built de teleféricos e estações funciona; para medir, a referência continua a ser um levantamento topográfico.'] },
      ],
      shots: [
        { title: 'Vídeo 360 em bruto', caption: 'Oito segundos do vídeo equirretangular da Insta360 X4, tal como gravado.' },
        { title: 'Escolher os fotogramas', caption: 'Fotogramas mantidos por distância e nitidez; os desfocados aparecem a cinzento.' },
        { title: 'A reconstrução esparsa', caption: 'Posições das câmaras e pontos surgem à medida que os fotogramas são registados.' },
        { title: 'Voo em Grau Roig', caption: 'O splat sobre o modelo do terreno, com pistas e teleféricos do OpenStreetMap.' },
        { title: 'Vídeo e splat lado a lado', caption: 'O vídeo original e o mesmo percurso pela reconstrução.' },
      ],
    },
    peaks: {
      title: 'Que pico é aquele? Identificar cumes dos Pirenéus numa foto do telemóvel com dados de elevação abertos',
      seoTitle: 'Identificar picos numa foto com dados abertos',
      seoDescription: 'Dê nome aos cumes dos Pirenéus numa foto do telemóvel: GPS da foto, horizonte calculado com um modelo de elevação aberto e ajuste da silhueta.',
      excerpt: 'Tire uma foto do Pic Blanc e o visualizador dá nome aos cumes do horizonte. GPS da foto, um horizonte calculado com dados de elevação abertos e um ajuste da silhueta. Gratuito, no navegador.',
      keywords: ['identificar montanhas numa foto', 'identificador de picos Pirenéus', 'silhueta do horizonte MDT', 'horizonte de montanhas com dados de elevação', 'nome das montanhas numa foto'],
      faqs: [
        { q: 'A minha foto sai do meu dispositivo?', a: 'Não. O horizonte é calculado no seu navegador a partir de mosaicos de elevação, e o ajuste também. A foto nunca é enviada.' },
        { q: 'E se a foto não tiver GPS?', a: 'Coloca o ponto de vista no mapa. Tudo o resto funciona da mesma forma.' },
        { q: 'Que precisão têm as etiquetas?', a: 'Uma fração de grau quando a silhueta está limpa. Nuvens baixas, árvores em primeiro plano ou uma foto através de um vidro podem fazer falhar o ajuste; o visualizador avisa quando não tem a certeza em vez de adivinhar.' },
      ],
      intro: 'Do alto de um teleférico em Andorra veem-se dezenas de cumes, e ninguém no grupo concorda nos nomes. A resposta está no terreno: a partir de uma posição conhecida, um modelo de elevação diz exatamente como deve ser o horizonte. Ajuste-o à foto e cada pico ganha nome.',
      takeaways: [
        'A foto dá a posição (GPS no ficheiro); a direção e o campo de visão resolvem-se ajustando a silhueta.',
        'O horizonte esperado é calculado com um modelo de elevação aberto, numa thread em segundo plano do navegador.',
        'Nomes e altitudes dos picos do OpenStreetMap, confirmados com a Wikidata.',
        'Gratuito: nada é enviado.',
      ],
      sections: [
        { h: 'A posição pela foto, o horizonte pelo terreno', p: ['Um iPhone escreve a sua posição GPS em cada foto. A partir desse ponto, o visualizador lança raios pelo modelo de elevação em todas as direções e regista o ângulo mais alto que cada um atinge. O resultado é o horizonte de 360 graus que veria dali, montanha a montanha.'] },
        { h: 'Ajustar a silhueta', p: ['Na foto, a silhueta é a linha entre céu e terra. A primeira versão encontra-a com limiares de brilho e de contornos, sem modelos treinados. Depois o visualizador desloca e escala o horizonte calculado até encaixar nessa linha, o que dá o rumo, a inclinação e o campo de visão da foto. Quando encaixa, os cumes do OpenStreetMap são etiquetados onde caem.'] },
        { h: 'Onde falha', p: ['Uma crista a 200 metros pode esconder o pico que está atrás, e o modelo sabe-o, por isso um cume escondido não é etiquetado. Nuvens na silhueta, árvores em primeiro plano e objetivas muito grande-angulares dificultam o ajuste. O modelo de elevação também conta: a 30 metros, as pequenas agulhas rochosas desaparecem.'] },
      ],
      shots: [
        { title: 'O horizonte encaixa', caption: 'Uma foto do Pic Blanc com a linha do horizonte calculado a deslizar sobre a silhueta.' },
        { title: 'Picos etiquetados', caption: 'Nomes e altitudes do OpenStreetMap sobre a foto ajustada.' },
        { title: 'O horizonte completo de 360 graus', caption: 'Tudo o que se vê da posição da foto, calculado com o modelo de elevação.' },
      ],
    },
    pistes: {
      title: 'Todas as pistas e teleféricos de Grandvalira em 3D com dados abertos',
      seoTitle: 'Pistas e teleféricos de esqui em 3D com dados abertos',
      seoDescription: 'Todas as pistas e teleféricos de Grandvalira sobre o terreno real com dados do OpenSkiMap: pistas por dificuldade, linhas com postes, sombreamento por declive.',
      excerpt: 'Pistas coloridas por dificuldade, linhas de teleférico com postes e cabos, declives por classes: todo o domínio de Grandvalira em 3D com o OpenSkiMap e um modelo de elevação aberto.',
      keywords: ['mapa de pistas 3D', 'OpenSkiMap 3D', 'modelo 3D de telecadeira', 'mapa de declives esqui', 'estância de esqui 3D dados abertos'],
      faqs: [
        { q: 'De onde vêm as pistas?', a: 'Do OpenSkiMap, que publica as pistas e teleféricos cartografados no OpenStreetMap. Guardamos um instantâneo do domínio e creditamo-lo sob a ODbL.' },
        { q: 'O sombreamento por declive é um mapa de avalanches?', a: 'Não. Mostra a inclinação do terreno segundo o modelo de elevação. Não substitui o boletim de avalanches nem uma avaliação profissional.' },
        { q: 'Uma estância pode corrigir os dados?', a: 'Sim, editando o OpenStreetMap, o que beneficia todos; ou, num plano pago, sobrepondo os seus próprios dados de teleféricos e pistas.' },
      ],
      intro: 'Todo o mapa de pistas é uma pintura: bonito, legível e fora de escala. Os dados por baixo são abertos. Voluntários cartografaram as pistas e teleféricos da maioria das estâncias no OpenStreetMap, e o OpenSkiMap agrupa-os por estância. Sobre um modelo de elevação, tornam-se um mapa 3D que se pode medir.',
      takeaways: [
        'As pistas assentam sobre o terreno e são coloridas por dificuldade.',
        'Os teleféricos são desenhados como cabos entre os postes, com catenária entre apoios.',
        'Os declives são sombreados em classes de 30, 35, 40 e 45 graus.',
        'Gratuito, com dados abertos, no navegador.',
      ],
      sections: [
        { h: 'O domínio com dados abertos', p: ['O instantâneo de Grandvalira contém as pistas, os teleféricos e o contorno do domínio do OpenSkiMap, descarregados uma vez e filtrados. As pistas tornam-se fitas que seguem o terreno, a verde, azul, vermelho ou preto. Os teleféricos tornam-se linhas entre estações com o seu tipo: telecadeira, telecabine, teleski.'] },
        { h: 'Ângulos de declive', p: ['O modelo de elevação dá a inclinação de cada célula. Sombreá-la em classes de 30, 35, 40 e 45 graus mostra num relance onde o terreno é íngreme o suficiente para pesar na preparação de pistas, na neve artificial e no planeamento de avalanches. É uma leitura do terreno, não um mapa de perigo.'] },
        { h: 'Postes e cabos', p: ['Os postes dos teleféricos costumam estar cartografados como pontos soltos. Onde estão, o visualizador traça a linha por eles e deixa o cabo descair entre apoios, para que um teleférico se leia como tal. Comparar essa linha com vídeo do teleférico real é a forma mais rápida de verificar os dados.'] },
      ],
      shots: [
        { title: 'Todo o domínio', caption: 'Pistas por dificuldade e linhas de teleférico sobre o terreno.' },
        { title: 'Classes de declive', caption: 'Classes de 30, 35, 40 e 45 graus calculadas com o modelo de elevação.' },
        { title: 'Uma linha de telecadeira, cartografada e filmada', caption: 'A linha de postes do OpenStreetMap e depois o mesmo teleférico em vídeo.' },
      ],
    },
    ops: {
      title: 'Neve, vento e isotérmica zero por setor: uma vista de operações para estâncias de esqui',
      seoTitle: 'Neve, vento e isotérmica zero por setor da estância',
      seoDescription: 'Vista de operações para estâncias de esqui: altura de neve, vento e isotérmica zero por setor, estado dos teleféricos pelo feed da estância e neve por satélite.',
      excerpt: 'Altura de neve, vento à altura dos teleféricos e isotérmica zero por setor, estado dos teleféricos pelo feed próprio da estância e cobertura de neve por satélite, tudo sobre o terreno 3D.',
      keywords: ['painel de operações estância de esqui', 'mapa do estado dos teleféricos', 'isotérmica zero estância de esqui', 'cobertura de neve satélite', 'gémeo digital estância de esqui operações'],
      faqs: [
        { q: 'O estado dos teleféricos no vídeo é em direto?', a: 'Não. É um instantâneo gravado uma vez para a demonstração e assinalado como tal. Num cliente, o estado vem do feed próprio da estância.' },
        { q: 'Que fonte meteorológica usam?', a: 'Os vídeos mostram valores de previsão gravados uma vez do Open-Meteo, creditados sob CC BY 4.0. Uma implementação em direto usa uma previsão licenciada ou as estações da própria estância.' },
        { q: 'Com que frequência se atualiza a cobertura de neve?', a: 'Sempre que o Sentinel-2 passa com céu limpo, de poucos em poucos dias no melhor caso. É uma vista de planeamento, não em direto.' },
      ],
      intro: 'Uma estância funciona com poucos números por setor: quanta neve há, quanto vento no topo de cada teleférico, onde está a isotérmica zero e que teleféricos estão abertos. Costumam viver em ferramentas separadas. Aqui estão sobre o terreno, setor a setor.',
      takeaways: [
        'Altura de neve, neve nova, vento a 80 metros e isotérmica zero por altitude de setor.',
        'Estado dos teleféricos e pistas a partir do feed próprio da estância, com um conector documentado.',
        'Cobertura de neve do Sentinel-2, nuvens mascaradas, sobre o terreno.',
        'As três são funções pagas: precisam de processamento ou de dados licenciados do nosso lado.',
      ],
      sections: [
        { h: 'Meteorologia por setor', p: ['Cada setor, de Encamp a Grau Roig, tem um cartão à sua própria altitude: altura de neve, neve nova, vento à altura dos teleféricos e isotérmica zero. Nos vídeos, os valores foram gravados uma vez do Open-Meteo. Uma implementação substitui-os por uma previsão licenciada ou pelas estações da estância, com a mesma interface.'] },
        { h: 'A isotérmica zero como um plano', p: ['Um número como 2150 m diz mais quando se vê: um plano translúcido que corta o terreno mostra que pistas ficam acima e quais recebem chuva. Movê-lo ao longo do dia mostra quando as pistas baixas vão amolecer.'] },
        { h: 'Estado dos teleféricos pelo feed da estância', p: ['O conector lê um feed simples controlado pela estância: uma entrada por teleférico e pista com o seu estado (aberto, fechado, em espera, programado) e a hora da atualização. Teleféricos e pistas são coloridos conforme. O vídeo usa um instantâneo gravado uma vez para a demonstração; em produção não fazemos scraping de estâncias.'], li: ['Formatos: JSON ou CSV, por URL ou webhook.', 'Correspondência pelo nome do teleférico ou referência do OpenStreetMap.', 'Alertas quando um feed deixa de atualizar.'] },
        { h: 'Cobertura de neve por satélite', p: ['O Sentinel-2 vê a neve com clareza em duas bandas, o verde e o infravermelho de onda curta. A sua diferença normalizada, o NDSI, marca neve acima de 0,4. Processada nos nossos servidores com as nuvens mascaradas, torna-se uma camada por data: útil para comparar temporadas e ver onde a neve artificial sustenta o domínio.'] },
      ],
      shots: [
        { title: 'Cartões por setor', caption: 'Neve, vento e isotérmica zero por setor, valores gravados.' },
        { title: 'A isotérmica zero ao longo de um dia', caption: 'Um plano à altura da isotérmica zero a percorrer horas gravadas.' },
        { title: 'Teleféricos por estado', caption: 'Cores de um instantâneo de demonstração gravado uma vez, não de um feed em direto.' },
        { title: 'Cobertura de neve em duas datas', caption: 'Cobertura de neve NDSI do Sentinel-2, nuvens mascaradas, sobre o terreno.' },
      ],
    },
    georef: {
      title: 'Georreferenciar vídeo 360 e de gimbal sem equipamento topográfico',
      seoTitle: 'Georreferenciar vídeo 360 sem equipamento topográfico',
      seoDescription: 'Coloque no mapa reconstruções 3D de vídeo 360 e de gimbal sem GNSS topográfico: GPS da câmara, alinhamento do modelo, ajuste ao terreno e pontos de controlo.',
      excerpt: 'Sem estação total, sem RTK, sem pontos de apoio: como o GPS da câmara, um passo de alinhamento e um ajuste ao modelo de elevação colocam no sítio certo uma reconstrução feita com vídeo de esqui.',
      keywords: ['georreferenciar vídeo 360', 'georreferenciar gaussian splat', 'COLMAP model_aligner GPS', 'alinhar nuvem de pontos com MDT', 'alinhamento ICP terreno'],
      faqs: [
        { q: 'Que precisão tem?', a: 'O GPS de telemóvel e câmara acerta a poucos metros na horizontal e pior na vertical. O ajuste ao terreno corrige quase todo o erro vertical. Conte com uma colocação métrica, não de precisão topográfica.' },
        { q: 'Que sistema de coordenadas usam?', a: 'ETRS89 / UTM fuso 31N (EPSG:25831) para Andorra, guardado com a captura como uma origem e uma transformação 4×4.' },
        { q: 'Posso colocar uma captura sozinho?', a: 'Sim. A colocação com três pontos é gratuita para ver e ajustar no navegador. O alinhamento automático corre nos nossos servidores e é pago.' },
      ],
      intro: 'Uma reconstrução sai do structure from motion no seu próprio referencial: forma correta, escala, posição e orientação desconhecidas. Para a pôr no mapa junto às pistas e teleféricos precisa de uma transformação. Numa pista de esqui não há equipa de topografia, por isso a transformação tem de vir do que as câmaras gravaram.',
      takeaways: [
        'A Insta360 X4 e o iPhone gravam GPS; a Osmo Pocket 3 não.',
        'Um alinhamento de sete parâmetros com o GPS da câmara dá escala, rotação e posição.',
        'Ajustar os pontos do solo ao modelo de elevação corrige a altura.',
        'Para vídeo sem GPS bastam três pontos de controlo marcados no terreno.',
      ],
      sections: [
        { h: 'O GPS das câmaras', p: ['A câmara 360 guarda o GPS nos seus ficheiros de vídeo; o iPhone escreve-o em cada foto; um telemóvel regista o track GPX do dia. Cada fotograma recebe uma posição interpolada entre os pontos mais próximos, convertida para UTM fuso 31N.'] },
        { h: 'Alinhar a reconstrução', p: ['O model aligner do COLMAP pega nas posições de câmara reconstruídas e nas suas posições GPS e resolve a transformação de semelhança entre elas: escala, rotação e translação. Um limiar robusto de poucos metros descarta os pontos maus que qualquer telemóvel dá debaixo do telhado de uma estação de teleférico.'] },
        { h: 'Ajustar ao terreno', p: ['A altitude GPS é o dado mais fraco. Os pontos do solo da reconstrução são ajustados ao modelo de elevação com ICP, e o deslocamento vertical é indicado. Uma captura que flutua dois metros acima da neve é detetada aqui.'] },
        { h: 'Vídeo sem GPS', p: ['A Osmo Pocket 3 não grava posição. A sua reconstrução é colocada com três ou mais pontos marcados em detalhes reconhecíveis, o pé de um poste, um canto de estação, uma rocha, emparelhados no terreno. Também pode ser corregistada com uma reconstrução com GPS da mesma zona.'] },
      ],
      shots: [
        { title: 'O track do dia', caption: 'O track GPX no mapa, com as posições das câmaras como pontos.' },
        { title: 'Antes e depois de alinhar', caption: 'A reconstrução no seu próprio referencial e depois no mapa.' },
        { title: 'Ajuste ao terreno', caption: 'Os pontos do solo a encaixar no modelo de elevação; o deslocamento vertical em metros.' },
        { title: 'Três pontos para um clip de gimbal', caption: 'Colocar uma reconstrução da Osmo Pocket 3 com três pontos de controlo.' },
      ],
    },
    b2b: {
      title: 'Gémeos digitais para estâncias de esqui e engenharia de teleféricos',
      seoTitle: 'Gémeos digitais para estâncias de esqui e teleféricos',
      seoDescription: 'Um gémeo digital no navegador para estâncias de esqui e engenharias de teleféricos: pistas e teleféricos em 3D, capturas as-built, meteorologia por setor.',
      excerpt: 'Terreno, pistas e teleféricos com dados abertos, capturas de teleféricos e estações tal como construídos, meteorologia e estado por setor: um gémeo de uma estância que abre no navegador.',
      keywords: ['gémeo digital estância de esqui', 'teleférico as-built', 'engenharia de teleféricos 3D', 'software de operações de montanha', 'SIG 3D estância de esqui'],
      faqs: [
        { q: 'Para quem é?', a: 'Para equipas de operações e marketing de estâncias, operadoras de montanha com várias estâncias e engenharias que projetam, instalam ou inspecionam teleféricos.' },
        { q: 'É preciso instalar alguma coisa?', a: 'Não. Abre no navegador, no computador ou no telemóvel. As capturas são processadas nos nossos servidores; as camadas gratuitas correm no dispositivo do visitante.' },
        { q: 'Podemos usar os nossos dados?', a: 'Sim: o vosso feed de estado de teleféricos e pistas, as vossas estações meteorológicas, o vosso levantamento ou CAD de teleféricos e estações. Os planos pagos ligam-nos; nada vosso é partilhado.' },
      ],
      intro: 'Uma estância de esqui é infraestrutura espalhada por uma montanha: teleféricos com dezenas de postes, estações, redes de neve artificial, pistas que mudam todos os invernos. Quem a explora e constrói trabalha com mapas de pistas, desenhos CAD e folhas de cálculo. Uma vista 3D partilhada do terreno real ajuda todos.',
      takeaways: [
        'Operações: meteorologia, neve e estado de teleféricos e pistas por setor, sobre o terreno.',
        'Engenharia de teleféricos: capturas as-built de postes e estações, colocadas no mapa.',
        'Marketing: voos 3D e fotos 360 fixadas onde foram tiradas.',
        'Camadas gratuitas no navegador; processamento de capturas e feeds em direto nos planos pagos.',
      ],
      sections: [
        { h: 'Uma vista para toda a montanha', p: ['Terreno de um modelo de elevação aberto, pistas e teleféricos do OpenStreetMap via OpenSkiMap, cumes com nome e classes de declive sombreadas. Por cima, as capturas de um dia de gravação, georreferenciadas. A meteorologia por setor, a cobertura de neve e o estado dos teleféricos pelo feed da estância completam-na. Tudo abre no navegador, sem instalar nada.'] },
        { h: 'Teleféricos as-built', p: ['Para uma engenharia de teleféricos, o interessante é a própria linha: posição e altura dos postes, folgas sobre o terreno, implantação das estações. Uma captura com vídeo não substitui um levantamento, mas dá a todas as partes a mesma imagem do que existe, colocada sobre o terreno, antes de alguém subir à montanha.'], li: ['Linha de postes comparada com a linha cartografada e o perfil do terreno.', 'Estações e postes capturados em 3D com câmaras de consumo.', 'Os modelos de projeto (IFC) podem ficar junto à captura no mesmo visualizador.'] },
      ],
      shots: [
        { title: 'Cinco camadas, uma montanha', caption: 'Capturas, pistas, cumes, meteorologia e cobertura de neve numa só vista.' },
        { title: 'Um teleférico as-built', caption: 'Postes e estação superior capturados em vídeo, colocados sobre o terreno.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_PT: BlogPost[] = buildSkiPosts(T)
