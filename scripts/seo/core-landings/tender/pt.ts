import type { PageCopy } from '../types'

export const tender: PageCopy = {
  title: "Registo de requisitos de concurso BIM — do EIR à evidência",
  desc: "Transforme o caderno de encargos ou o EIR num registo de requisitos com cláusula e forma de verificação, preenchido pelos modelos IFC que verifica. Grátis.",
  nav: "Registo de requisitos de concurso",
  kicker: "EIR · Peças do concurso · IDS · ISO 19650 · Grátis, no navegador",
  h1: ["Registo de requisitos de concurso", "com a evidência dos modelos"],
  lead: "Cada cláusula escrita pelo dono de obra passa a ser uma linha: de onde vem, quem responde, quando vence e como se verifica. Verifique um IFC e as linhas que ele cobre são preenchidas com o resultado. A qualquer momento sabe o que está cumprido, o que não está, e pode prová-lo.",
  cta: "Abrir o registo",
  cta2: '',
  note: "Sem conta. O registo fica no seu navegador e exporta-se como ficheiro; nem as peças do concurso nem os modelos são enviados.",
  shots: [
    { alt: "Registo de requisitos de um EIR hospitalar: oito cláusulas com número de secção, forma de verificação (regra IDS, nome de ficheiro, aprovação manual, documento) e estado: cumprido, não cumprido, aberto ou não aplicável", cap: "Um registo criado a partir de um EIR. Cada linha guarda a cláusula, a verificação e um estado que vem da evidência, não de uma caixa assinalada." },
    { alt: "Um requisito aberto: a citação da página 12 do EIR, a regra IDS IfcWall Pset_WallCommon FireRating e a evidência do IFC verificado: falhou, 9 de 57 paredes", cap: "O requisito não cumprido, aberto: a frase do documento, a regra IDS que o verifica e o resultado no último modelo verificado, com as paredes que falham." },
  ],
  sections: [
    {
      kind: 'steps', label: "Como funciona", h2: "Do caderno de encargos à evidência, em quatro passos",
      steps: [
        ["Traga os requisitos", "Leia o PDF do concurso: as frases que obrigam (deve, deverá, shall, must…) são propostas como requisitos, com cláusula e página. Ou importe a lista Excel ou CSV do cliente, ou um IDS. Nada conta até uma pessoa o aceitar."],
        ["Diga como cada um se verifica", "Uma regra IDS no modelo, o nome de ficheiro ISO 19650, uma verificação do controlo de qualidade, uma aprovação manual ou um documento entregue. Os três primeiros verificam-se sozinhos."],
        ["Verifique os modelos", "Use o registo como requisitos de um [controlo de entregas](delivery): cada IFC verificado acrescenta evidência às linhas que cobre, com o ficheiro, a data e os elementos que falham."],
        ["Reporte", "Exporte a matriz de conformidade para Excel ou imprima-a, e envie um tópico BCF por cada requisito não cumprido, com os elementos que falham selecionados, para a ferramenta BIM do autor."],
      ],
    },
    {
      kind: 'cols', label: "O que faz", h2: "O que o registo faz, e o que não faz",
      cols: [
        { h: "Faz", items: [
          "Guarda a origem de cada requisito: documento, página, cláusula e a frase citada.",
          "Deduz o estado da evidência: cumprido, não cumprido, aberto. Uma pessoa pode dispensar um requisito ou marcá-lo como não aplicável, sempre com motivo e nome.",
          "Dá prioridade às revisões novas do mesmo modelo, para que uma falha antiga não esconda uma correção.",
          "Exporta o registo como ficheiro para partilhar, importar e guardar com o projeto.",
          "Coloca seu logo, nome e cor na matriz de conformidade, no plano Projeto.",
        ] },
        { h: "Não faz", items: [
          "Ler o concurso com IA. As propostas saem de regras sobre as frases e cada uma espera que uma pessoa a aceite.",
          "Enviar o concurso ou os modelos. Tudo funciona no navegador; o registo fica neste navegador até o exportar.",
          "Decidir o que é aceitável para si: os requisitos e a evidência são seus, e uma dispensa fica registada como decisão, não como aprovação.",
          "Partilhar o registo com uma equipa em tempo real. Está previsto para os planos pagos.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preço", h2: "Quanto custa",
      ps: [
        "Nada. O registo, a matriz, a exportação BCF e o controlo de entregas funcionam no seu navegador, por isso não nos custam nada e continuam grátis. Os planos pagos com um servidor partilhado estão na [página de preços](pricing).",
      ],
    },
  ],
  faq: [
    ["O que é um registo de requisitos de concurso?", "Uma lista de cada requisito do concurso ou do EIR, com origem, responsável, prazo, forma de verificação e a evidência de que está cumprido. É o que mostra ao dono de obra quando pergunta se a entrega cumpre."],
    ["Consegue ler os requisitos do PDF do concurso?", "Propõe-nos: as frases com uma obrigação (deve, shall, must, deberá, muss…) em dez línguas tornam-se requisitos propostos com cláusula e página. Cada proposta tem de ser aceite por uma pessoa antes de contar. Não se usa IA e o PDF não é enviado."],
    ["Como é que um requisito passa a cumprido?", "Com evidência. Um requisito verificado por uma regra IDS, um nome de ficheiro ou uma verificação do controlo fica cumprido quando o último modelo verificado o passa. Os manuais são aprovados por uma pessoa com o seu nome. Ninguém assinala caixas."],
    ["Posso enviar os requisitos não cumpridos ao autor do modelo?", "Sim. A exportação BCF escreve um tópico por requisito não cumprido, com a cláusula, o responsável, o prazo e os elementos que falham selecionados, e abre no Revit, Archicad ou qualquer outra ferramenta BCF."],
    ["Onde fica guardado o registo?", "No seu navegador. Exporte-o como ficheiro para o guardar com o projeto ou enviá-lo, e importe-o noutro computador."],
  ],
  bottom: ["Transforme o concurso num registo", "Grátis, no navegador, sem enviar nada."],
}
