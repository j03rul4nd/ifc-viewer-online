import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "Fluxos e modelos BIM por cliente — a partir de IDS ou EIR",
  desc: "Guarde o que cada cliente pede como modelo: requisitos, regras IDS, porta de qualidade, checklist e fluxo, propostos a partir do IDS, EIR em PDF ou Excel.",
  nav: "Fluxos e modelos BIM por cliente",
  kicker: "IDS · EIR em PDF · Excel · Porta de qualidade · Checklists",
  h1: ["Fluxos BIM por cliente", "e modelos que reutiliza"],
  lead: "Cada cliente pede as mesmas coisas à sua maneira. Traga uma vez o IDS, o EIR em PDF ou a lista em Excel e obtenha um modelo com os requisitos, as verificações da porta de qualidade, uma checklist e o fluxo, propostos para os rever. O próximo projeto desse cliente parte dele, e um fluxo guiado mostra o passo seguinte como um botão.",
  cta: "Quero para o meu gabinete",
  cta2: "ou abra o modelo de exemplo",
  note: "Faz parte do plano Projeto: pomo-lo a funcionar consigo, gabinete a gabinete. Deixe o seu e-mail e escrevemos-lhe.",
  sections: [
    {
      kind: 'steps', label: "Como funciona", h2: "Dos documentos do cliente a um projeto que avança sozinho, em quatro passos",
      steps: [
        ["Traga o que o cliente lhe deu", "O IDS, o EIR em PDF, uma lista de requisitos em Excel ou CSV, ou um modelo anterior. São lidos no seu navegador: as frases que obrigam tornam-se requisitos propostos, com a cláusula e a página, e as regras IDS entram como verificações."],
        ["Reveja o modelo", "O registo, as verificações da porta de qualidade, uma checklist e os passos do fluxo são mostrados antes de se guardar o que quer que seja. Mantenha, edite ou descarte cada parte."],
        ["Comece um projeto a partir dele", "O registo é carregado no [controlo de entregas](delivery), as verificações ficam prontas para serem as regras do pacote, o fluxo arranca e a checklist do projeto é criada."],
        ["Reutilize-o", "Duplique um modelo para um cliente semelhante, copie-o como texto e cole-o noutro navegador, ou compare dois modelos parte a parte e cole só o que precisa."],
      ],
    },
    {
      kind: 'cols', label: "O que faz", h2: "O que faz, e o que não faz",
      cols: [
        { h: "Faz", items: [
          "Traz quatro fluxos para os trabalhos habituais: receber uma entrega de um subempreiteiro, preparar um registo de requisitos de concurso, emitir um modelo para o cliente e a ronda semanal de coordenação.",
          "Assinala passos sozinho a partir do que as ferramentas de entrega gratuitas registam neste navegador, como um registo guardado ou uma entrega decidida.",
          "Guarda qualquer fluxo que tenha executado como modelo seu.",
          "Mantém checklists para si, para a equipa ou para um projeto, com responsável e data-limite, e objetivos com meta e progresso.",
          "Permite que um revisor veja e aprove sem editar, com uma função descrita em palavras simples, e Ctrl+K leva a qualquer seção, projeto ou arquivo.",
        ] },
        { h: "Não faz", items: [
          "Ler os documentos do cliente com IA. As propostas vêm de regras sobre as frases e do próprio IDS, e uma pessoa revê-as.",
          "Enviar os documentos. Tudo é lido no seu navegador.",
          "Partilhar já automaticamente os modelos com a equipa. Hoje copiam-se e colam-se; partilhá-los online está a caminho.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preço", h2: "Quanto custa",
      ps: [
        "Os fluxos, os modelos de cliente, as checklists e os objetivos fazem parte do plano Projeto: um preço para a sua empresa, com todos os seus projetos. Começa com um e-mail e pomo-lo a funcionar consigo. Os preços estão na [página de preços](pricing).",
        "O registo de concurso, a porta de qualidade e o [controlo de entregas](delivery) que estes fluxos movimentam continuam gratuitos.",
      ],
    },
  ],
  faq: [
    ["O que é um modelo de cliente?", "O que acordou com um cliente, reunido: o registo de requisitos com as regras IDS, as verificações da porta de qualidade, uma checklist e o fluxo. O próximo projeto desse cliente parte dele em vez de uma página em branco."],
    ["Consegue criar o modelo a partir do EIR do cliente?", "Propõe um. As frases com uma obrigação (deverá, shall, must, is required to…) do EIR em PDF tornam-se requisitos com a cláusula e a página, uma lista em Excel ou CSV é lida linha a linha e um IDS entra como regras. Revê tudo antes de guardar. Não é usada IA."],
    ["Posso copiar um modelo de um cliente para outro?", "Sim. Duplique-o, copie-o como texto e cole-o noutro lado, ou compare dois modelos parte a parte (requisitos, porta, checklist, passos) e cole acrescentando o que falta ou substituindo."],
    ["Como sabe um fluxo que um passo está feito?", "Alguns passos ficam assinalados sozinhos a partir do que as ferramentas de entrega deixam neste navegador: um registo guardado ou revisto, uma política de porta guardada, uma decisão de entrega registada. Os restantes assinala-os o utilizador."],
    ["Já está disponível?", "Os planos pagos já estão abertos. O Pro e o relatório avulso compram-se online. Este espaço de trabalho faz parte do Projeto, que pomos a funcionar com cada gabinete: deixe o seu e-mail na [página de preços](pricing) e escrevemos-lhe. Hoje os seus modelos e fluxos ficam no seu navegador."],
  ],
  bottom: ["Comece o próximo projeto de cada cliente a partir de um modelo", "Conte-nos como trabalha hoje e pomo-lo a funcionar consigo."],
}
