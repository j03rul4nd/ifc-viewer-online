import type { LangPack } from './types'

// Português. Escrito para quem lê em português, não traduzido palavra a palavra.
const pt: LangPack = {
  frame: {
    reply: 'É só responder. Chega a mim, e eu respondo.',
    sign: 'Joel',
    place: 'Escrito à noite, como quase todo este produto.',
    why: 'Recebe isto porque deixou o seu email em ifcvieweronline.eu. Não há newsletter: só volto a escrever quando o que pediu estiver pronto.',
    whyAccount: 'Recebe isto porque tem conta em ifcvieweronline.eu. Escrevo pouco, e só sobre o que usa.',
    unsub: 'Cancelar subscrição',
  },
  copy: {
    delivery_control: {
      subject: 'O modelo que chega errado à sexta',
      pre: 'Um link que o evita, grátis, hoje.',
      open: [
        'Conhece o momento.',
        'Sexta à tarde chega o modelo do subempreiteiro, e a primeira coisa que abre está mal: nome de ficheiro errado, sem classificação, metade das propriedades vazias.',
        'Agora o problema é seu, e a semana foi-se.',
        'Construí o controlo de entregas exatamente por isso. E a parte que resolve já é grátis.',
      ],
      stepsTitle: 'O que eu faria hoje:',
      steps: [
        { lead: 'Escreva o pacote uma vez.', text: 'O seu IDS, se tiver, um Health Score mínimo e o nome de ficheiro ISO 19650.', link: { label: 'Preparar', path: '/delivery' } },
        { lead: 'Envie um link.', text: 'Copie o link para subempreiteiros e envie-o com a próxima entrega. Só um, para experimentar.' },
        { lead: 'Que verifiquem primeiro.', text: 'Testam o IFC no próprio navegador e enviam-lhe o relatório antes de o modelo chegar.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Relatório de entrega verificado contra um pacote de requisitos', caption: 'O que o subempreiteiro lhe devolve. Captura real, não uma maquete.' },
      close: [
        'A verificação corre no computador deles e não carrega o modelo, por isso não há conversa com a informática.',
        'O que ainda não existe é a parte alojada: um link de receção para todas as entregas, histórico por projeto e aviso quando chega uma versão nova. Está em acesso antecipado e não está à venda. Escrevo uma vez quando abrir.',
      ],
      ps: 'P.S. Que entregas continuam a chegar mal, e de quem? Estou a decidir o que construir a seguir com as respostas.',
    },
    clash: {
      subject: 'Comece pelo piso que mais dói',
      pre: 'Como leio um relatório de colisões, e o teste grátis.',
      open: [
        'Da primeira vez que corri colisões num modelo real de hotel, apareceram centenas.',
        'Centenas parece um desastre. Quase nunca é.',
        'A maioria é o mesmo erro, repetido num piso entre as mesmas duas especialidades. Corrige-se uma vez e desaparece um bloco inteiro.',
        'Perguntou pela deteção de colisões. A verificação já corre no seu navegador, com os seus modelos.',
      ],
      stepsTitle: 'Experimente assim:',
      steps: [
        { lead: 'Carregue duas especialidades.', text: 'Estrutura e instalações é o par clássico.', link: { label: 'Abrir o visualizador', path: '/' } },
        { lead: 'Sem complicar.', text: 'Abra Colisões, deixe Rígida com a tolerância padrão e agrupe por piso.' },
        { lead: 'Vá onde dói.', text: 'Comece pelo piso com mais colisões e, dentro dele, pelo par de especialidades que se repete.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Colisões agrupadas por piso', caption: 'Colisões agrupadas por piso num modelo de hotel. É a vista de onde parto.' },
      close: [
        'A versão grátis mostra 20 colisões completas e o total real do resto, para saber o tamanho do problema antes de o ver todo. Nada é carregado.',
        'A lista completa, as execuções guardadas e a exportação BCF são Pro. O Pro está em acesso antecipado e não está à venda. Escrevo uma vez quando abrir.',
      ],
      ps: 'P.S. O que está a federar, e de que programas vêm os modelos? Revit e Tekla comportam-se de forma muito diferente aqui.',
    },
    streaming: {
      subject: 'O seu modelo pesava demais. Culpa minha.',
      pre: 'Três coisas que o abrem hoje, e o que estou a construir.',
      open: [
        'O seu ficheiro não abriu, e a culpa é minha, não sua.',
        'Um separador do navegador tem memória fixa. Um IFC de 400 MB pede mais do que muitos portáteis dão.',
        'Estou a construir o streaming para que isso deixe de importar. Não está pronto, por isso conto-lhe o que abre hoje a maioria dos modelos pesados.',
      ],
      stepsTitle: 'Três ajustes, dois minutos:',
      steps: [
        { lead: 'Desempenho, não Qualidade.', text: 'A oclusão ambiente e as arestas gastam memória de que o modelo precisa.', link: { label: 'Abrir o visualizador', path: '/' } },
        { lead: 'Esconda o que não usa.', text: 'Espaços, mobiliário, anotações. Ou exporte dividido por especialidade ou piso.' },
        { lead: 'Salte o 3D.', text: 'Se precisa dos dados, «Validar sem 3D» dá-lhe o Health Score e todos os problemas sem carregar geometria.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validar um IFC no navegador sem o carregar', caption: 'Tudo corre no seu computador. É essa a razão, e o limite.' },
      close: [
        'A maioria das cargas que falham são ficheiros com mais de 300 MB. Para esses, feche outros separadores e use um navegador de secretária.',
        'O streaming converte o modelo uma vez e envia-o por partes, para que um ficheiro de várias centenas de MB abra num portátil normal. Está em acesso antecipado e não está à venda. Escrevo uma vez quando abrir.',
      ],
      ps: 'P.S. Quanto pesa o ficheiro, e de que programa sai? Se me disser, testo esse caso primeiro.',
    },
    report_19: {
      subject: 'Uma pontuação não é uma nota',
      pre: 'Como ler o Health Score, e as três correções a fazer primeiro.',
      open: [
        'As pessoas abrem o primeiro relatório, veem 62 em 100 e sentem-se julgadas.',
        'Não se sinta. O número é um resumo. O útil está por baixo: que regras falham, e em quantos elementos.',
        'Perguntou pelo relatório de conformidade. O que mais ajuda já é grátis.',
      ],
      stepsTitle: 'Faça isto uma vez, hoje:',
      steps: [
        { lead: 'Corra-o.', text: 'Abra o seu IFC e deixe o validador terminar.', link: { label: 'Validar um modelo', path: '/' } },
        { lead: 'Ordene por elementos afetados.', text: 'Não por gravidade. A regra que toca 800 elementos importa mais do que a que toca 3.' },
        { lead: 'Corrija as três primeiras.', text: 'No programa de origem; cada regra explica como. Nomes vazios ou duplicados corrigem-se de uma vez com «Corrigir». Exporte e volte a correr.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score com um problema destacado no modelo', caption: 'Clique num problema e ele acende-se no modelo. Captura real.' },
      close: [
        'A pontuação vem de 45 regras que correm no seu navegador. A verificação não carrega o ficheiro.',
        'O relatório pago acrescenta um documento assinado para o cliente, a verificação contra os seus próprios requisitos e um histórico por entrega. Está em acesso antecipado e não está à venda. Escrevo uma vez quando abrir.',
      ],
      ps: 'P.S. Para quem verifica modelos: um cliente, um BEP, o seu próprio controlo de qualidade? Muda as regras que importam.',
    },
    project_plan: {
      subject: 'Como corre uma entrega, do início ao fim',
      pre: 'Três passos para experimentar hoje, e os números do plano.',
      open: [
        'Perguntou pelo plano Projeto, por isso salto o discurso e mostro-lhe o fluxo.',
        'Três passos. Os três funcionam hoje, grátis. Julgue antes de abrir.',
      ],
      stepsTitle: 'O fluxo:',
      steps: [
        { lead: 'Um pacote por entrega.', text: 'IDS, Health Score mínimo e regra de nome de ficheiro.', link: { label: 'Abrir a demo', path: '/delivery' } },
        { lead: 'Um link por subempreiteiro.', text: 'Verificam o IFC no navegador antes de o enviar.' },
        { lead: 'Decide você.', text: 'O relatório chega com o modelo e, em cada problema, aceita, devolve ou dispensa.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tabela-resumo com quatro arquivos IFC, o seu Health Score, os resultados do IDS e do nome de arquivo e botões de aceitar ou rejeitar', caption: 'Quatro envios contra um pacote: um cumpre, dois falham no IDS e um falha no nome do arquivo.' },
      close: [
        'O plano acrescenta o projeto alojado: link partilhado, histórico de versões e 5 lugares, por {{price.project.monthly}} por mês ({{price.project.perMonthYearly}} por mês no anual). Os 10 primeiros clientes têm 30 % de desconto durante 12 meses.',
        'Está em acesso antecipado e não está à venda. Escrevo uma vez quando abrir, com essas condições.',
      ],
      ps: 'P.S. Quantos subempreiteiros lhe enviam modelos num projeto normal? Esse número decide se compensa.',
    },
    pro: {
      subject: 'Antes de me pagar seja o que for',
      pre: 'O que já funciona grátis, e o que o Pro acrescenta.',
      open: [
        'Perguntou pelo Pro. Os pagamentos ainda não estão abertos e, sinceramente, por agora prefiro assim.',
        'Prefiro que use a parte grátis até lhe fazer falta alguma coisa. Aí o Pro faz sentido.',
      ],
      stepsTitle: 'O que pode fazer hoje, grátis:',
      steps: [
        { lead: 'Abra e federe.', text: 'Meça, corte e carregue vários modelos ao mesmo tempo.', link: { label: 'Abrir o visualizador', path: '/' } },
        { lead: 'Verifique.', text: 'Health Score e as suas próprias regras IDS.' },
        { lead: 'Entregue.', text: 'Exporte o relatório de entrega, ou os problemas em BCF para a sua ferramenta de coordenação.' },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Relatório de coordenação exportado do visualizador', caption: 'Um relatório de coordenação, exportado num clique.' },
      close: [
        'Tudo corre no seu navegador. Os seus ficheiros não são carregados, a não ser que o escolha.',
        'O Pro está em acesso antecipado e não está à venda. Escrevo uma vez quando abrir, com as condições de fundador.',
      ],
      ps: 'P.S. O que o faria pagar por isto amanhã? Uma frase chega.',
    },
    welcome: {
      subject: 'Já está dentro. Isto é o que guarda.',
      pre: 'O que a sua conta faz hoje, sem rodeios, e por onde começar.',
      open: [
        'Obrigado por entrar e reservar o Pro. É dos primeiros, e digo-o literalmente.',
        'Deixe-me ser claro sobre o que a conta faz hoje, porque quase nenhum email destes o é.',
        'Guarda o que escolher guardar: perfis de regras e certificados. E agora cada projeto tem o seu histórico de Health Score na sua conta, que o acompanha em qualquer dispositivo. O histórico guarda só as pontuações; os seus ficheiros não são carregados, a não ser que o escolha.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Quioto, janeiro de 2025. Há subidas que se fazem melhor devagar.' },
      stepsTitle: 'Por onde eu começaria:',
      steps: [
        { lead: 'Tire o seu ponto de partida.', text: 'Abra um modelo, deixe o validador terminar e anote o Health Score.', link: { label: 'Validar um modelo', path: '/' } },
        { lead: 'Escreva as suas regras uma vez.', text: 'Um pacote (IDS, pontuação mínima, nome de ficheiro) para a próxima entrega.', link: { label: 'Definir o pacote', path: '/delivery' } },
        { lead: 'Ou vemos juntos.', text: '15 minutos, o seu modelo real, o meu ecrã.', link: { label: 'Marcar uma chamada', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'Um IFC aberto no visualizador com o seu Health Score', caption: 'A primeira pontuação não é boa nem má. É a linha a partir da qual melhora.' },
      close: [
        'Tudo isto corre no seu navegador. Os seus ficheiros não são carregados, a não ser que o escolha.',
        'O Pro fica reservado para si; os pagamentos não estão abertos. Escrevo uma vez quando estiverem, com as condições de fundador. Mais nada até lá.',
      ],
      ps: 'P.S. Para que verifica modelos? Responda com uma linha e digo-lhe o que configuraria primeiro.',
    },
    other: {
      subject: 'Recebido. Uma coisa para experimentar.',
      pre: 'Enquanto o que pediu não está pronto.',
      open: [
        'Recebido, obrigado por deixar o seu email.',
        'O que pediu ainda não está pronto. Em vez de o deixar à espera sem nada, conto-lhe o que já funciona, grátis.',
      ],
      stepsTitle: 'Dois minutos:',
      steps: [
        { lead: 'Abra o seu IFC.', text: 'O tamanho que o seu portátil aguentar.', link: { label: 'Abrir o visualizador', path: '/' } },
        { lead: 'Leia a lista, não o número.', text: 'Que regras falham, e em quantos elementos.' },
        { lead: 'Leve consigo.', text: 'Exporte o relatório, ou os problemas em BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'Lista de problemas de um IFC com a correção de cada um', caption: 'Cada problema vem com a forma de o corrigir no seu programa.' },
      close: [
        'Tudo corre no seu navegador. Os seus ficheiros não são carregados, a não ser que o escolha.',
        'Escrevo uma vez quando o que pediu estiver pronto.',
      ],
      ps: 'P.S. O que queria fazer com o seu modelo? A resposta sincera ajuda-me mais do que imagina.',
    },
    signin_welcome: {
      subject: 'A sua conta, e o que ela guarda',
      pre: 'O que fica guardado hoje, sem rodeios, e três primeiros passos.',
      open: [
        'Obrigado por entrar. Sou o Joel, quem constrói isto.',
        'Deixe-me ser claro sobre o que a conta faz hoje.',
        'Guarda o histórico de Health Score de cada projeto, e esse histórico acompanha-o em qualquer dispositivo. Também perfis de regras e certificados.',
        'O histórico guarda só as pontuações; os seus ficheiros não são carregados, a não ser que o escolha. Os modelos continuam a abrir no seu navegador.',
      ],
      stepsTitle: 'Por onde eu começaria:',
      steps: [
        { lead: 'Tire o seu ponto de partida.', text: 'Abra um modelo, deixe o validador terminar e anote o Health Score.', link: { label: 'Validar um modelo', path: '/' } },
        { lead: 'Guarde um perfil de regras.', text: 'Fique com as regras que importam ao seu cliente, para a próxima verificação começar daí.' },
        { lead: 'Verifique uma entrega antes de chegar.', text: 'Um pacote (IDS, pontuação mínima, nome de ficheiro) para a próxima entrega.', link: { label: 'Definir o pacote', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'Relatório de qualidade verificável de um modelo IFC', caption: 'O certificado de uma verificação. Uma das coisas que a sua conta guarda.' },
      close: [
        'Tudo isto é grátis e corre no seu navegador.',
        'Abra o mesmo projeto noutro computador e as pontuações anteriores estão lá. Nada para configurar.',
      ],
      ps: 'P.S. O que o fez entrar hoje? Uma linha chega, e diz-me o que construir a seguir.',
    },
    first_upload: {
      subject: 'A sua primeira pontuação, e o que fazer',
      pre: 'Como ler o Health Score em dois minutos, e as três correções a fazer primeiro.',
      open: [
        'Acabou de validar o seu primeiro modelo aqui. Obrigado por experimentar com um ficheiro real.',
        'O número no topo é um resumo, não uma nota. Vem de 45 regras que correram sobre o seu modelo, no seu navegador.',
        'O útil está por baixo: que regras falham, e em quantos elementos.',
      ],
      stepsTitle: 'Dois minutos, hoje:',
      steps: [
        { lead: 'Ordene por elementos afetados.', text: 'Não por gravidade. A regra que toca 800 elementos importa mais do que a que toca 3.' },
        { lead: 'Clique num problema.', text: 'Acende-se no modelo e vê onde o problema está.' },
        { lead: 'Corrija as três primeiras.', text: 'No programa de origem; cada regra explica como. Depois exporte e volte a correr.', link: { label: 'Validar de novo', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score com um problema destacado no modelo', caption: 'Clique num problema e ele acende-se no modelo. Captura real.' },
      close: [
        'Corra de novo depois das correções e compare as duas pontuações. Essa diferença é o que pode mostrar a um cliente.',
        'A verificação não carrega o ficheiro, e na segunda vez também não.',
      ],
      ps: 'P.S. Que regra falhou em mais elementos? Diga-me e explico como a corrigiria no seu programa.',
    },
    performance_tips: {
      subject: 'Modelo pesado? Três ajustes que ajudam',
      pre: 'O que abre hoje a maioria dos IFC grandes no navegador.',
      open: [
        'O seu modelo parecia ter dificuldades. É o navegador a ficar sem memória, não algo que tenha feito mal.',
        'Um separador tem memória fixa, e um IFC grande pede muita.',
        'Isto é o que abre hoje a maioria dos modelos pesados.',
      ],
      stepsTitle: 'Três ajustes, dois minutos:',
      steps: [
        { lead: 'Desempenho, não Qualidade.', text: 'A oclusão ambiente e as arestas gastam memória de que o modelo precisa.', link: { label: 'Abrir o visualizador', path: '/' } },
        { lead: 'Esconda categorias inteiras.', text: 'Espaços, mobiliário, anotações. O que está escondido deixa de custar.' },
        { lead: 'Salte o 3D.', text: 'Se precisa dos dados, «Validar sem 3D» dá-lhe o Health Score e todos os problemas sem carregar geometria.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validar um IFC no navegador sem o carregar', caption: 'Tudo corre no seu computador. É essa a razão, e o limite.' },
      close: [
        'A maioria das cargas que falham são ficheiros com mais de 300 MB. Para esses, feche outros separadores, use um navegador de secretária ou exporte o modelo dividido por especialidade ou piso.',
        'Estou a construir uma forma de abrir ficheiros de várias centenas de MB num portátil normal. Não está pronta, e não a vendo antes de estar.',
      ],
      ps: 'P.S. Quanto pesava o ficheiro, e que programa o exportou? Testo primeiro os casos reais.',
    },
    error_tips: {
      subject: 'Muitos erros? Comece pelo maior',
      pre: 'Ordene por elementos afetados, siga o guia do seu programa e corrija os nomes de uma vez.',
      open: [
        'A sua última verificação mostrou uma lista longa de problemas. Parece pior do que é.',
        'Uma lista longa costuma ser um punhado de regras repetidas em muitos elementos. Corrige a regra uma vez no programa de origem e desaparecem centenas de linhas.',
      ],
      stepsTitle: 'Por esta ordem:',
      steps: [
        { lead: 'Ordene por elementos afetados.', text: 'As três primeiras regras são onde o seu tempo rende.', link: { label: 'Abrir o validador', path: '/' } },
        { lead: 'Siga o guia do seu programa.', text: 'Cada regra explica a correção para o programa de onde vem o modelo: Revit, Archicad, Tekla e outros.' },
        { lead: '«Corrigir» para os nomes.', text: 'Nomes vazios ou duplicados corrigem-se num clique, sem tocar no modelo de origem.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'Problema de validação IFC com a correção para cada programa', caption: 'A correção, escrita para o programa de onde vem o modelo.' },
      close: [
        'Depois exporte outra vez e corra a verificação, para ver o que mudou.',
        'Tudo corre no seu navegador. A verificação não carrega o ficheiro.',
      ],
      ps: 'P.S. Que regra tinha mais elementos? Responda com o nome e o seu programa, e eu vejo.',
    },
    checkout_abandoned: {
      subject: 'Parou no pagamento. Não faz mal.',
      pre: 'Sem pressão. O que teria, e uma linha aberta para dúvidas.',
      open: [
        'Começou a pagar e parou. Aqui não há contagem decrescente nem truque de desconto.',
        'Prefiro saber porquê. Talvez o preço, talvez uma dúvida sobre o que inclui, talvez simplesmente hoje não. Todas são boas respostas.',
      ],
      stepsTitle: 'Se ajudar a decidir:',
      steps: [
        { lead: 'Veja o que inclui.', text: 'A página de preços diz o que está pronto e o que ainda está marcado como em breve.', link: { label: 'Ver os planos', path: '@pricing' } },
        { lead: 'Fique com o grátis.', text: 'Visualizador, Health Score, IDS e BCF continuam grátis, com ou sem plano.' },
        { lead: 'Pergunte-me.', text: 'Responda com a dúvida. Sou eu que respondo.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'Relatório de entrega gerado no visualizador', caption: 'Um relatório de entrega da versão que funciona. Os planos pagos partem daqui.' },
      close: [
        'Não foi cobrado nada.',
        'É o único email sobre isto. Não vou andar atrás de si.',
      ],
      ps: 'P.S. O que o travou? Uma palavra chega: preço, dúvida ou momento.',
    },
    purchase_receipt: {
      subject: 'Obrigado. Isto fica desbloqueado.',
      pre: 'O que o seu plano acrescenta, como pedir fatura e como me encontrar.',
      open: [
        'Obrigado. Está a pagar por uma ferramenta feita por uma só pessoa, quase sempre à noite, e não levo isso de ânimo leve.',
        'Conto-lhe o que muda a partir de hoje, e como obter a papelada.',
      ],
      stepsTitle: 'Três coisas a saber:',
      steps: [
        { lead: 'O que fica desbloqueado.', text: 'O seu plano aparece na sua conta. O que está marcado como acesso antecipado já funciona; o que está marcado como em breve chega à medida que é construído.', link: { label: 'Abrir o visualizador', path: '/' } },
        { lead: 'A sua fatura.', text: 'Responda com o nome da empresa, a morada e o NIF, e eu envio-a.' },
        { lead: 'Se algo não funcionar.', text: 'Responda e conte-me. O que pagou é corrigido primeiro.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Formatos de exportação de relatórios no visualizador', caption: 'Relatórios que pode entregar. Captura real.' },
      close: [
        'O grátis continua grátis. O seu plano acrescenta; não tira nada.',
        'Se um dia quiser cancelar, responda a este email. Sem formulários.',
      ],
      ps: 'P.S. O que o fez decidir pagar? A sua resposta decide o que construo a seguir.',
    },
    payments_open: {
      subject: 'Os planos pagos já abriram',
      pre: 'Os preços, as condições de fundador e nada que tenha de fazer.',
      open: [
        'Há algum tempo pediu-me que lhe escrevesse quando os planos pagos abrissem. Já abriram.',
        'Este é o único email que prometi. Não vem nenhuma sequência atrás.',
      ],
      stepsTitle: 'O que há:',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} por mês.', text: 'Para uma pessoa. Ou {{price.pro.yearly}} por ano, que são {{price.pro.perMonthYearly}} por mês.' },
        { lead: 'Projeto, {{price.project.monthly}} por mês.', text: 'Para toda a empresa: todos os projetos e 5 lugares incluídos, subempreiteiros grátis. {{price.project.perMonthYearly}} por mês no anual.' },
        { lead: 'Condições de fundador.', text: 'Os 10 primeiros clientes de Projeto ou Organização têm 30 % de desconto durante 12 meses.', link: { label: 'Ver os planos', path: '@pricing' } },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tabela-resumo com quatro arquivos IFC, o seu Health Score, os resultados do IDS e do nome de arquivo e botões de aceitar ou rejeitar', caption: 'Quatro envios contra um pacote: um cumpre, dois falham no IDS e um falha no nome do arquivo.' },
      close: [
        'O visualizador, o Health Score, IDS e BCF continuam grátis. Nada passa para trás de um muro de pagamento.',
        'Se nada disto lhe servir, ignore este email. Não volto a escrever sobre isto.',
      ],
      ps: 'P.S. Se está indeciso, qual é a única coisa que falta? Responda e diga-me.',
    },
  },
}

export default pt
