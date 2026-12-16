import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE leve para pequenos gabinetes BIM — ficheiros e funções",
  desc: "Ficheiros, pastas, fixados e atribuições para uma pequena equipa BIM, com funções em linguagem simples e pesquisa Ctrl+K. Plano pago em acesso antecipado.",
  nav: "CDE leve para pequenos gabinetes",
  kicker: "Ficheiros · ZIP · Estado ISO 19650 · Funções · Pesquisa Ctrl+K · Acesso antecipado",
  h1: ["CDE leve", "para pequenos gabinetes BIM"],
  lead: "Um só lugar para os ficheiros de projeto de um pequeno gabinete: largue um ZIP e ele é descompactado em pastas, fixe o que importa, assinale o que é urgente e passe um ficheiro a um colega com um comentário e uma data. As funções dizem em palavras simples quem pode ver, editar ou aprovar, e Ctrl+K encontra qualquer ficheiro, pessoa ou ecrã.",
  cta: "Aderir ao acesso antecipado",
  cta2: '',
  note: "Faz parte dos planos pagos, em acesso antecipado. A faturação começa em janeiro de 2027; até lá a pré-visualização guarda os seus ficheiros neste dispositivo e nada é cobrado.",
  shots: [
    { alt: "Secção Ficheiros do espaço de trabalho: a pasta 02 Shared de um projeto hospitalar, um modelo IFC assinalado como importante e atribuído a Marta Soler com o comentário “Clashes with structure on level 2 — please review before Friday” e uma data-limite, e uma folha de cálculo, ambos com estado ISO 19650 Partilhado", cap: "Uma pasta partilhada de um projeto: o modelo MEP está assinalado, atribuído com um comentário e uma data-limite, e os dois ficheiros têm o seu estado ISO 19650." },
    { alt: "Diálogo para criar uma função: áreas Projetos, Ficheiros, Qualidade, Entregas, Equipa e Faturação com interruptores de ver, editar e aprovar, um resumo do que a pessoa poderá e não poderá fazer, o lugar pago que ocupa e um aviso sobre a eliminação", cap: "Uma função feita com interruptores. O resumo diz em palavras simples o que a pessoa pode e não pode fazer, e que lugar ocupa." },
  ],
  sections: [
    {
      kind: 'steps', label: "Como funciona", h2: "De um ZIP a um projeto organizado, em quatro passos",
      steps: [
        ["Largue os ficheiros", "Ficheiros, pastas inteiras ou ZIP. Um ZIP torna-se uma pasta com a sua árvore lá dentro, descompactado no navegador; ficheiros de sistema e caminhos que tentam sair da pasta são ignorados."],
        ["Ponha-os em ordem", "Pastas com cor e ícone, ficheiros com estado ISO 19650 (em curso, partilhado, publicado, arquivado), fixados para o que abre todos os dias e uma marca de importante. Arraste para mover e selecione vários para agir sobre todos."],
        ["Passe-os a alguém", "Atribua um ficheiro a um colega com um comentário e uma data-limite. Cada pessoa tem uma vista «Atribuído a mim» com o que está à sua espera."],
        ["Encontre e abra", "Cada ficheiro tem uma capa tirada do seu próprio conteúdo e uma vista rápida: páginas de PDF, linhas de folha de cálculo, o conteúdo de um ZIP ou os dados principais de um IFC. Abrir leva o IFC ao [visualizador](viewer). Ctrl+K (Cmd+K num Mac) pesquisa ficheiros, projetos, pessoas e ecrãs, com favoritos e recentes."],
      ],
    },
    {
      kind: 'text', label: "Incluído", h2: "O que vem com o espaço de trabalho",
      ps: [
        "Arquivos: ZIP descompactados no navegador, pastas com cor e ícone, fixados, marca de importante, um arquivo atribuído com comentário e prazo, e uma visualização rápida que também funciona no celular. Veja o [guia de arquivos](helpFiles).",
        "Equipe: funções em palavras simples, um criador de funções com chaves de ver, editar e aprovar por área, e uma função diferente para uma pessoa em um único projeto. Veja o [guia da equipe](helpTeam).",
        "Busca e marca: Ctrl+K (Cmd+K no Mac) encontra arquivos, projetos, pessoas, telas e guias, com favoritos e recentes. No plano Projeto, seu logo, nome e cor aparecem nos relatórios, no certificado, no relatório de etapa, na matriz de conformidade, nas issues BCF e nos links compartilhados do visualizador. Veja o [guia de busca](helpSearch) e o [guia de marca](helpBrand).",
        "Cada seção tem um tour guiado curto, e a central de ajuda tem guias de [fluxos de trabalho](helpWorkflows), [checklists](helpChecklists), [entregas](helpDelivery) e [integrações](helpIntegrations), com o registro de auditoria, a exportação em CSV e webhooks assinados com HMAC-SHA256. No acesso antecipado, tudo fica neste navegador.",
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
          "Partilhar ficheiros com a equipa, por enquanto. No acesso antecipado tudo fica neste dispositivo; o armazenamento partilhado chega com o servidor pago.",
          "Enviar nada para ler os seus ficheiros: capas, vista rápida e descompactação de ZIP correm no seu navegador.",
          "Cobrar nada antes de janeiro de 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preço", h2: "Quanto custa",
      ps: [
        "Ficheiros e pesquisa fazem parte dos planos pagos; as funções para uma equipa fazem parte do plano Projeto. A faturação começa em janeiro de 2027 e os preços estão na [página de preços](pricing). Adira lá ao acesso antecipado e escrevemos-lhe quando abrir.",
        "O visualizador, o validador e o [controlo de entregas](delivery) continuam gratuitos e a funcionar no seu navegador.",
      ],
    },
  ],
  faq: [
    ["O que é um CDE leve?", "Um ambiente comum de dados mantido simples: um só lugar para os ficheiros de um projeto, com pastas, estados, responsáveis e quem pode fazer o quê, sem a configuração e a formação de uma plataforma empresarial. Destina-se a gabinetes e pequenas empresas que hoje usam uma unidade partilhada."],
    ["Posso enviar um ZIP com o projeto inteiro?", "Sim. Largue o ZIP e ele é descompactado no navegador numa pasta com o mesmo nome e as suas subpastas. Os ZIP aninhados ficam como ficheiros e podem ser descompactados a partir da vista rápida."],
    ["Como funcionam as funções?", "Cada pessoa tem uma função. Uma função é um conjunto de interruptores por área (projetos, ficheiros, qualidade, entregas, equipa, faturação) em três níveis: ver, editar e aprovar. O ecrã diz em palavras simples o que a pessoa poderá e não poderá fazer, e se a função ocupa um lugar pago."],
    ["Já está disponível?", "Está em acesso antecipado: pode experimentá-lo na pré-visualização do espaço de trabalho, onde os ficheiros ficam neste dispositivo. A faturação começa em janeiro de 2027 e a partilha com a equipa chega com o servidor pago."],
    ["Os meus ficheiros são enviados para algum lado?", "Não no acesso antecipado. Os ficheiros ficam no armazenamento deste navegador e as capas são desenhadas localmente. Quando o armazenamento partilhado abrir, os planos pagos guardam os projetos em servidores na UE."],
  ],
  bottom: ["Ponha em ordem os ficheiros do seu gabinete", "Plano pago em acesso antecipado. A faturação começa em janeiro de 2027."],
}
