import type { PageCopy } from '../types'

export const las: PageCopy = {
  title: 'Visualizador LAS, LAZ e COPC online — grátis no navegador',
  desc: 'Abra nuvens de pontos LAS, LAZ e COPC no navegador: cor por classe, altura ou intensidade, coordenadas e modelo IFC. O levantamento não é carregado.',
  nav: 'Visualizador LAS e LAZ',
  kicker: 'LAS 1.0 a 1.4 · LAZ · COPC · Sem conta · Grátis',
  h1: ['Visualizador LAS e LAZ', 'no navegador, com o seu IFC ao lado do levantamento'],
  lead: 'Sim, pode abrir um ficheiro LAS, LAZ ou COPC sem instalar nada: adicione-o ao visualizador e pinte-o por classe, altura ou intensidade. Clique num ponto para ler as coordenadas e adicione depois o modelo IFC para comparar os dois. O levantamento é lido no separador do seu navegador e não é carregado para um servidor.',
  cta: 'Abrir o visualizador',
  cta2: 'ou abra um levantamento de exemplo com o seu IFC',
  note: 'Sem conta. O IFC que adicionar ao lado do levantamento pode ter até 1,5 GB.',
  shots: [
    { alt: 'Nuvem de pontos COPC de Notre-Dame e das ruas à volta no visualizador do navegador, pintada por classificação: edifícios em salmão, vegetação em verde e solo em castanho, com o painel da nuvem de pontos e os botões de cor à direita', cap: 'Um ficheiro COPC sobre Notre-Dame, em Paris, pintado por classificação. O ficheiro tem 1.498.742 pontos; o painel conta os que já foram carregados. Fonte do levantamento:' },
    { alt: 'Levantamento LAS de um lote com árvores e fachadas vizinhas, com o modelo IFC de estrutura no seu lugar; o separador Posição indica a georreferenciação em EPSG:25831', cap: 'O nosso levantamento de exemplo (sintético, 150.000 pontos) e o IFC de estrutura do mesmo lote. Os dois declaram EPSG:25831, por isso o levantamento assenta sozinho no modelo.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Como abrir', h2: 'Do ficheiro ao levantamento com o seu IFC, em quatro passos',
      steps: [
        ['Adicione o levantamento', '[Abra o visualizador](viewer), clique em «Abrir um ficheiro IFC» e depois em «Adicionar dados», e escolha o ficheiro LAS, LAZ ou COPC. Já dentro do visualizador, também pode largar ficheiros sobre a vista 3D.'],
        ['Pinte-o', 'No separador Aparência escolha Cor do levantamento, Intensidade, Altura ou Classificação. Um modo para o qual o ficheiro não tem dados aparece a cinzento.'],
        ['Leia um ponto', 'No separador Analisar clique em «Clicar num ponto» para ver as coordenadas tal como estão no ficheiro, com a classe e a intensidade se existirem. Também pode deixar só uma faixa de altura.'],
        ['Adicione o IFC', 'Largue o modelo sobre a vista. Se o levantamento já lá estava, clique em «Recalcular o alinhamento» no separador Posição. Com um IFC carregado, distâncias, áreas e ângulos ajustam-se aos pontos do levantamento.'],
      ],
    },
    {
      kind: 'table', label: 'Formatos', h2: 'O que o visualizador lê de cada formato',
      head: ['Formato', 'O que esperar'],
      rows: [
        ['LAS', 'Versões 1.0 a 1.4, formatos de ponto 0 a 10.'],
        ['LAZ', 'Descomprimido no navegador. O ficheiro inteiro tem de caber na memória, por isso o limite é de 600 MB.'],
        ['COPC', 'Lido por partes, primeiro os pontos mais espaçados, com mais detalhe quando se aproxima. É a melhor escolha para um levantamento grande.'],
        ['Mais de 20 milhões de pontos', 'De um LAS ou LAZ o visualizador guarda os primeiros 20 milhões de pontos do ficheiro, e o painel diz quantos do total são mostrados.'],
      ],
    },
    { kind: 'shot', label: 'Com o modelo', h2: 'O levantamento e o IFC no mesmo sítio', sub: 'Quando os dois ficheiros declaram o mesmo sistema de coordenadas, o visualizador coloca o levantamento sobre o modelo. Pode [abrir esta cena](scanScene) ou [descarregar o LAS de exemplo](scanFile) (3,9 MB) e repetir os passos.' },
    {
      kind: 'cols', label: 'Limites', h2: 'O que faz e o que não faz',
      cols: [
        { h: 'Faz', items: [
          'Mostra vários levantamentos ao mesmo tempo, cada um com a sua visibilidade.',
          'Coloca o levantamento pelo seu sistema de coordenadas, ou deixa-o mover, rodar e escalar à mão no separador Posição.',
          'Oculta classes, por exemplo a vegetação, se o ficheiro estiver classificado.',
          'Desenha curvas de nível e limita o levantamento a uma faixa de altura.',
        ] },
        { h: 'Não faz', items: [
          'Editar, classificar ou exportar a nuvem de pontos.',
          'Medir uma distância, uma área ou um ângulo enquanto não houver um IFC na cena. Ler as coordenadas de um ponto funciona sem ele.',
          'Saber onde fica um levantamento sem sistema de coordenadas: é centrado no modelo, com um aviso.',
          'Abrir projetos RCP, RCS ou FARO. Exporte-os antes para [E57](e57), LAS ou LAZ.',
        ] },
      ],
    },
  ],
  faq: [
    ['O meu levantamento é carregado para um servidor?', 'Não. Os ficheiros LAS, LAZ e COPC são lidos no separador do seu navegador. O IFC que adicionar ao lado não é carregado, a não ser que escolha enviá-lo ou convertê-lo.'],
    ['Posso abrir um LAZ sem o converter para LAS?', 'Sim, até 600 MB. Acima disso, guarde-o como COPC, que é lido por partes. Alguns LAZ antigos usam uma compressão que o visualizador não consegue ler; ele avisa, e guardá-los de novo como LAS ou COPC resolve.'],
    ['Posso abrir um levantamento sem um IFC?', 'Sim. O levantamento é colocado sozinho, e pode pintá-lo, cortá-lo em altura e ler coordenadas. Para medir distâncias é preciso um IFC na cena.'],
    ['Porque mostra o painel menos pontos do que o meu ficheiro?', 'Um COPC carrega mais pontos quando se aproxima. Um LAS ou LAZ com mais de 20 milhões de pontos é lido até esse número.'],
    ['É grátis?', 'Sim. Abrir, pintar e alinhar levantamentos é grátis e não pede conta.'],
  ],
  bottom: ['Abra o seu ficheiro LAS ou LAZ', 'No navegador, sem conta.'],
}
