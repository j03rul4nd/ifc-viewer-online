import type { PageCopy } from '../types'

export const e57: PageCopy = {
  title: 'Visualizador E57 online — grátis, com o seu IFC',
  desc: 'Abra levantamentos laser E57 no navegador: todos na sua posição e a cores. Leia coordenadas e adicione o modelo IFC. O E57 não é carregado. Grátis.',
  nav: 'Visualizador E57',
  kicker: 'E57 (ASTM E2807) · Todos os levantamentos do ficheiro · Sem conta · Grátis',
  h1: ['Visualizador E57', 'no navegador, com o seu IFC ao lado do levantamento'],
  lead: 'Sim, pode abrir um E57 sem instalar nada: adicione-o ao visualizador e vê todos os levantamentos do ficheiro na sua posição e com a sua cor. Clique num ponto para ler as coordenadas, meça distâncias sobre o levantamento e adicione depois o modelo IFC. O E57 é lido no separador do seu navegador e não é carregado para um servidor.',
  cta: 'Abrir o visualizador',
  cta2: 'ou abra um levantamento de exemplo (LAS) com o seu IFC',
  note: 'Sem conta. O IFC que adicionar ao lado do levantamento pode ter até 1,5 GB.',
  shots: [
    { alt: 'Levantamento laser E57 de uma sala de ensaios industrial no visualizador do navegador: braços robóticos, mesas, ecrãs e cadeiras na sua cor real, com o painel da nuvem de pontos a indicar 4,9 milhões de pontos, E57 e os botões de cor', cap: 'Um E57 de 73,8 MB de uma Leica BLK360 com 4.896.310 pontos. Intensidade e Classificação aparecem a cinzento porque este ficheiro não as traz. Fonte do levantamento:' },
    { alt: 'Vista próxima de uma bancada com robô num levantamento E57, com o separador Analisar aberto à direita: posição na cena, coordenadas do ficheiro e distância à câmara de um ponto clicado', cap: 'Um ponto da bancada do robô: a sua posição na cena, as suas coordenadas no ficheiro e a sua distância à câmara. Fonte do levantamento:' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Como abrir', h2: 'Do E57 ao levantamento com o seu IFC, em quatro passos',
      steps: [
        ['Adicione o levantamento', 'Largue o ficheiro E57 na [página inicial](viewer), ou clique aí em «Abrir um ficheiro IFC» e escolha-o. O visualizador abre com o levantamento.'],
        ['Pinte-o', 'No separador Aparência escolha Cor do levantamento, Intensidade, Altura ou Classificação. Um modo para o qual o ficheiro não tem dados aparece a cinzento.'],
        ['Leia e meça', 'No separador Analisar clique em «Clicar num ponto» para ver as suas coordenadas. No mesmo separador pode deixar só uma faixa de altura, por exemplo para ver a planta da sala. Distância, área e ângulo ajustam-se aos pontos do levantamento.'],
        ['Adicione o IFC', 'Largue o modelo sobre a vista. Se o levantamento já lá estava, clique em «Recalcular o alinhamento» no separador Posição.'],
      ],
    },
    {
      kind: 'cols', label: 'O que é lido', h2: 'O que o visualizador lê de um E57 e o que deixa de fora',
      cols: [
        { h: 'Lê', items: [
          'Todos os levantamentos do ficheiro, cada um com a sua posição e rotação.',
          'Pontos em coordenadas cartesianas ou esféricas.',
          'Cor, intensidade e classificação, se o ficheiro as tiver. Os pontos sem cor são desenhados a cinzento.',
          'O sistema de coordenadas, se o ficheiro o declarar. A unidade é o metro e Z aponta para cima, como fixa a norma.',
        ] },
        { h: 'Deixa de fora', items: [
          'As fotografias guardadas no E57. Só se mostram os pontos.',
          'Os pontos que o scanner marcou como inválidos.',
          'Parte dos pontos acima de 20 milhões: são reduzidos por igual em todos os levantamentos, e o painel diz quantos são mostrados.',
          'Ficheiros danificados: o visualizador verifica o ficheiro enquanto o lê e avisa se está danificado ou incompleto.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Coordenadas', h2: 'Leia as coordenadas de qualquer ponto', sub: 'Funciona só com o levantamento, sem nenhum modelo carregado. Pode copiar as coordenadas ou cortar o levantamento a essa altura.' },
    {
      kind: 'text', label: 'Com o modelo', h2: 'Junte o IFC e o E57',
      ps: [
        'Se o E57 declarar o mesmo sistema de coordenadas que o IFC, o levantamento assenta no modelo. Muitos E57 não declaram nenhum: nesse caso o levantamento é centrado no modelo com um aviso, e pode movê-lo e rodá-lo no separador Posição.',
        'Pode medir distâncias, áreas e ângulos sobre o levantamento, com ou sem IFC. A ferramenta usa o ponto mais próximo do cursor, por isso aproxime-se antes de clicar: de longe pode apanhar um ponto atrás do que queria.',
        'Se o seu ficheiro é LAS, LAZ ou COPC, veja o [visualizador LAS e LAZ](las).',
      ],
    },
  ],
  faq: [
    ['O meu E57 é carregado para um servidor?', 'Não. É lido no separador do seu navegador. O IFC que adicionar ao lado não é carregado, a não ser que escolha enviá-lo ou convertê-lo.'],
    ['Que tamanho pode ter o E57?', 'O visualizador guarda até 20 milhões de pontos e reduz o resto por igual. Testámo-lo com um E57 de 73,8 MB e 4.896.310 pontos. Um ficheiro muito grande depende da memória do seu computador.'],
    ['Mostra as fotografias panorâmicas?', 'Não. Lê os pontos e a sua cor, e ignora as imagens guardadas no ficheiro.'],
    ['Posso abrir um projeto ReCap ou FARO?', 'Não diretamente. Exporte-o para E57, LAS ou LAZ a partir do ReCap ou do FARO SCENE e abra esse ficheiro.'],
    ['É grátis?', 'Sim. Abrir, pintar e alinhar levantamentos é grátis e não pede conta.'],
  ],
  bottom: ['Abra o seu ficheiro E57', 'No navegador, sem conta.'],
}
