import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE leve para pequenos gabinetes BIM — ficheiros e funções",
  desc: "Modelos, desenhos, fotos de obra e tarefas de um gabinete BIM pequeno num só lugar. Todos sabem qual é o ficheiro certo, quem o tem e para quando.",
  nav: "CDE leve para pequenos gabinetes",
  kicker: "Modelos · Desenhos · Fotos · Tarefas · Uma só pesquisa",
  h1: ["CDE leve", "para pequenos gabinetes BIM"],
  lead: "Os modelos, os desenhos, as fotos da obra e as tarefas num só lugar. Acabou-se procurar a última versão no e-mail ou perguntar quem tem o desenho certo: escreve uma palavra e aparece.",
  cta: "Quero para o meu gabinete",
  cta2: "ou abra o modelo de exemplo",
  note: "Faz parte do plano Projeto: pomo-lo a funcionar consigo, gabinete a gabinete. Deixe o seu e-mail e escrevemos-lhe.",
  sections: [
    {
      kind: 'steps', label: "Como funciona", h2: "De pastas soltas e e-mails a um projeto em ordem",
      steps: [
        ["Largue o que tem", "Ficheiros, pastas inteiras ou um ZIP. Chegam nas suas pastas, tal como estavam."],
        ["Diga qual é o certo", "Cada ficheiro diz se é um rascunho, se está partilhado ou se é o definitivo, com os estados da ISO 19650. Fixe os que abre todos os dias."],
        ["Passe-o", "Entrega um ficheiro a um colega com um comentário e uma data. Ele vê-o na sua própria lista, sem mais um e-mail."],
        ["Encontre-o em segundos", "Uma só pesquisa procura no edifício, nos problemas e dentro dos documentos. Com um clique abre o modelo no [visualizador](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Incluído", h2: "O que vem com o espaço de trabalho",
      ps: [
        "Ficheiros que se entendem sem abrir. A capa de cada um vem do que tem dentro: as primeiras linhas da ata, o desenho, o total da guia de remessa. Consulte o [guia de ficheiros](helpFiles).",
        "Cada pessoa vê o que precisa. Escolhe quem pode ver, editar ou aprovar, e o ecrã di-lo com palavras simples. Os clientes e os subempreiteiros não ocupam lugar pago. Consulte o [guia de equipa](helpTeam).",
        "Leva o seu nome. O seu logótipo e a sua cor vão nos relatórios e no que o seu cliente abre. Consulte o [guia da marca](helpBrand) e o [guia de pesquisa](helpSearch).",
        "Ninguém precisa de um curso. Cada parte tem uma visita curta, e há guias de [fluxos de trabalho](helpWorkflows), [checklists](helpChecklists), [entregas](helpDelivery) e [integrações](helpIntegrations).",
      ],
    },
    {
      kind: 'cols', label: "O que faz", h2: "O que faz, e o que não faz",
      cols: [
        { h: "Faz", items: [
          "Guarda os ficheiros de cada projeto em pastas que uma pequena equipa percebe sem formação.",
          "Dá funções em linguagem simples: modelos para BIM manager, coordenador, modelador, revisor, cliente e subempreiteiro, ou a sua própria função feita com interruptores de ver, editar e aprovar por área.",
          "Muda a função de uma pessoa só num projeto, muda ou remove várias pessoas de uma vez, e mantém sempre um proprietário.",
          "Conta os lugares que cada função ocupa: revisores, clientes e subempreiteiros são lugares gratuitos.",
        ] },
        { h: "Não faz", items: [
          "Substituir um grande CDE empresarial com transmittals e fluxos de aprovação entre empresas. Foi feito para os ficheiros de um gabinete.",
          "Guardar já os ficheiros online para toda a equipa: essa parte está a caminho. Hoje cada pessoa guarda os seus no próprio navegador.",
          "Enviar nada para ler os seus ficheiros: capas, vista rápida e descompactação de ZIP correm no seu navegador.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preço", h2: "Quanto custa",
      ps: [
        "O espaço de trabalho desta página faz parte do plano Projeto: um preço para a sua empresa, com todos os seus projetos. Começa com um e-mail e pomo-lo a funcionar consigo. Se trabalha por conta própria, o Pro já se compra online. Os dois estão na [página de preços](pricing).",
        "O visualizador, o validador e o [controlo de entregas](delivery) continuam gratuitos e a funcionar no seu navegador.",
      ],
    },
  ],
  faq: [
    ["O que é um CDE leve?", "Um ambiente comum de dados mantido simples: um só lugar para os ficheiros de um projeto, com pastas, estados, responsáveis e quem pode fazer o quê, sem a configuração e a formação de uma plataforma empresarial. Destina-se a gabinetes e pequenas empresas que hoje usam uma unidade partilhada."],
    ["Posso enviar um ZIP com o projeto inteiro?", "Sim. Largue o ZIP e ele é descompactado no navegador numa pasta com o mesmo nome e as suas subpastas. Os ZIP aninhados ficam como ficheiros e podem ser descompactados a partir da vista rápida."],
    ["Como funcionam as funções?", "Cada pessoa tem uma função. Uma função é um conjunto de interruptores por área (projetos, ficheiros, qualidade, entregas, equipa, faturação) em três níveis: ver, editar e aprovar. O ecrã diz em palavras simples o que a pessoa poderá e não poderá fazer, e se a função ocupa um lugar pago."],
    ["Já está disponível?", "Os planos pagos já estão abertos. O Pro e o relatório avulso compram-se online. Este espaço de trabalho faz parte do Projeto, que pomos a funcionar com cada gabinete: deixe o seu e-mail na [página de preços](pricing) e escrevemos-lhe. Guardar os ficheiros online para toda a equipa está a caminho."],
    ["Os meus ficheiros são enviados para algum lado?", "Não. Os ficheiros ficam neste navegador e as capas são desenhadas no seu computador. Quando puderem ser guardados online para a equipa, estarão em servidores na UE."],
  ],
  bottom: ["Ponha em ordem os ficheiros do seu gabinete", "Conte-nos como trabalha hoje e pomo-lo a funcionar consigo."],
}
