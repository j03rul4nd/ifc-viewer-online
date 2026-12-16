import type { HelpCopy } from './types'

export const pt: HelpCopy = {
  ui: {
    hub: 'Ajuda: o espaço de trabalho pago',
    hubIntro: 'Guias breves do espaço de trabalho pago: receção de entregas, arquivos, fluxos de trabalho, a equipa, a pesquisa, a sua marca, o controlo de entregas e as integrações.',
    preview: 'Pré-visualização: estas funcionalidades ainda não estão abertas a registo. Os guias descrevem como funcionam hoje.',
    local: 'Até o backend pago estar em funcionamento, o que criar com estas ferramentas fica neste navegador: nada é enviado para os nossos servidores, e outro navegador ou dispositivo não o verá.',
    all: 'Todos os guias',
    home: 'IFC Viewer Online',
    pricing: 'Planos',
  },
  topics: {
    setup: {
      title: 'Configurar um projeto',
      desc: 'De um espaço de trabalho vazio à primeira entrega verificada, em cinco passos.',
      sections: [
        ['1. Criar o projeto', 'Um projeto é uma obra ou um contrato. Dê-lhe um nome, um código curto (2 a 6 letras maiúsculas, usado no início de cada nome de ficheiro) e a pontuação mínima de que uma entrega precisa. Pode alterar tudo mais tarde.'],
        ['2. Definir os requisitos', 'Escolha um modelo (um perfil EIR) ou carregue o seu próprio IDS. Os fornecedores são verificados face a ele antes de enviar, e novamente no servidor quando o ficheiro chega.'],
        ['3. Convidar os fornecedores', 'Cada fornecedor recebe a sua própria ligação de carregamento; não é preciso conta. A ligação é mostrada uma única vez: copie a mensagem preparada e envie-a a partir do seu próprio e-mail.'],
        ['4. Ligar uma pasta ou um webhook', 'As entregas também podem chegar de uma pasta vigiada do SharePoint ou do Drive, e cada veredicto pode ser enviado às suas ferramentas por webhook. Ambos são opcionais.'],
        ['5. Enviar uma entrega de teste', 'A lista de primeiros passos envia um IFC público pequeno pelas mesmas verificações por que passa o ficheiro de um fornecedor, para que veja um veredicto na caixa de entrada antes de alguém entregar.'],
      ],
    },
    suppliers: {
      title: 'Preparar os seus fornecedores',
      desc: 'O que um fornecedor vê, o que tem de acertar e o que significa cada erro.',
      sections: [
        ['A ligação deles', 'A ligação abre uma página com os requisitos do projeto, a regra de nomes de ficheiro e a próxima data de entrega. Qualquer pessoa com a ligação pode entregar em nome desse fornecedor, por isso não deve ser partilhada. Se for divulgada, crie uma nova a partir da ficha do fornecedor: a antiga deixa de funcionar de imediato.'],
        ['A verificação gratuita', 'Quando um fornecedor escolhe um ficheiro, este é verificado no seu próprio navegador: se é um IFC completo, a regra de nomes e a pontuação. Vê o que corrigir, com um guia gratuito para cada regra, antes de enviar o que quer que seja.'],
        ['O nome do ficheiro', 'Os nomes seguem a ISO 19650: código do projeto, código próprio do fornecedor, volume, piso, tipo, função, número, estado (S0 a S4) e revisão, por exemplo `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. Um nome que viola a regra também é recusado pelo servidor.'],
        ['Quando algo falha', 'Demasiado grande: exporte sem elementos não utilizados ou divida o modelo. Não é um IFC: exporte novamente como IFC, pois um ficheiro nativo renomeado não funciona. Danificado: o ficheiro foi cortado durante a exportação ou a transferência, por isso exporte-o novamente. Demasiadas tentativas: aguarde um minuto; nada se perde.'],
      ],
    },
    verdict: {
      title: 'Ler um veredicto',
      desc: 'O estado do ficheiro, o veredicto automático e a sua revisão são três coisas diferentes.',
      sections: [
        ['O ficheiro', 'Cada entrega recebe primeiro um estado de ficheiro: ok, danificado (cortado ou não fechado, nunca pontuado), não é um IFC, ou não é o ficheiro declarado (o seu SHA-256 é diferente).'],
        ['O veredicto automático', 'Um ficheiro que abre é pontuado de 0 a 100 face aos seus requisitos. Se atingir ou superar o mínimo do projeto é aceite automaticamente; abaixo disso, é rejeitado com o motivo. Este veredicto é do servidor e é conservado.'],
        ['A sua revisão', 'Uma pessoa pode aceitar ou devolver qualquer entrega com um motivo, e essa decisão fica selada no registo com a impressão digital do ficheiro. Uma entrega não pode ser aceite antes de ser validada; devolvê-la antes continua a ser possível.'],
        ['O registo', 'Cada receção e decisão é guardada por ordem, com quem a fez e quando. Exporte-o a qualquer momento a partir do separador do projeto, como ZIP (JSON e CSV) ou JSON.'],
      ],
    },
    api: {
      title: 'API e webhooks',
      desc: 'Entregas, veredictos e eventos para as suas próprias ferramentas.',
      sections: [
        ['Entregas', 'A lista de entregas devolve, para cada uma, o estado do ficheiro, o veredicto automático (`auto`) e a revisão de uma pessoa (`review`) como campos separados. `verdict` continua a ser o valor efetivo para integrações mais antigas. O contrato completo está descrito em OpenAPI.'],
        ['Webhooks', 'Escolha os eventos (recebida, validada, aceite, devolvida) e um endereço https. Cada chamada é assinada com HMAC-SHA256 sobre o carimbo temporal e o corpo; o segredo é mostrado uma única vez. Endereços em redes privadas são recusados.'],
        ['Pastas vigiadas', 'Uma pasta do SharePoint ou do Drive pode entregar em nome de um fornecedor. Vários ficheiros são tratados em simultâneo, e o relatório é escrito junto a cada modelo. Um ficheiro que falhou na rede é tentado novamente na verificação seguinte.'],
        ['Limites', 'As páginas públicas permitem 60 pedidos por minuto por endereço, e a API com sessão iniciada permite 600 por minuto por utilizador. Acima disso, a resposta é um 429 com `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Segurança e os seus dados',
      desc: 'Como os dados de cada empresa são mantidos separados e como retirá-los todos.',
      sections: [
        ['Cada empresa à parte', 'Cada consulta é filtrada por empresa, e a própria base de dados também o impõe (segurança ao nível da linha): uma empresa nunca lê nem altera os dados de outra, nem mesmo pedindo um id conhecido.'],
        ['Funções', 'Proprietários e administradores gerem pessoas, ligações de fornecedores, webhooks e a eliminação de projetos. Os editores revêem entregas, os revisores comentam e os leitores consultam. Um fornecedor só vê as suas próprias entregas.'],
        ['Registo de auditoria', 'Convidar ou revogar um fornecedor, decisões, ligações de cliente, webhooks, automatizações, funções, o logótipo, exportações e eliminações deixam cada um uma linha com quem o fez e quando.'],
        ['Retirar os dados', 'A partir do separador do projeto, exporte tudo (entregas com ambos os veredictos, o registo e as ocorrências) ou elimine o projeto. Eliminar exige escrever o nome do projeto, remove também os ficheiros e deixa apenas uma linha no registo de auditoria.'],
      ],
    },
    files: {
      title: 'Arquivos: os arquivos do projeto num só lugar',
      desc: 'Envie arquivos, pastas e ZIP, organize-os em pastas, fixe o que importa e passe um arquivo a um colega.',
      sections: [
        ['Adicionar arquivos', 'Abra Arquivos e use Enviar arquivos, Enviar pasta, ou arraste arquivos, pastas ou um ZIP para a lista. Um ZIP é descompactado numa pasta com o mesmo nome, neste dispositivo. Um ZIP danificado ou protegido por senha não pode ser descompactado; os outros arquivos são adicionados na mesma. Um ZIP que já está na lista abre-se e descompacta-se com Descompactar aqui.'],
        ['Pastas', 'Nova pasta cria uma onde está; o caminho acima da lista leva-o de volta para cima. Arraste itens para uma pasta ou para uma parte do caminho para os mover, ou selecione-os e use Mover. Cor e ícone dá a uma pasta uma cor e um ícone para a encontrar de relance.'],
        ['Fixar, marcar e status', 'Fixar no topo mantém um arquivo ou uma pasta acima dos restantes. Marcar como importante assinala um arquivo, e o filtro Importante mostra só esses. Selecione arquivos e use Definir status para os marcar como WIP, Compartilhado, Publicado ou Arquivado, como na ISO 19650. A pesquisa, os filtros por tipo e responsável e Ordenar por ajudam a encontrar um arquivo numa lista longa.'],
        ['Passar um arquivo a alguém', 'Atribuir abre um formulário curto: a pessoa, um comentário sobre o que deve fazer e um prazo opcional. A pessoa vê-o em Atribuídos a mim, com o seu comentário, e fecha-o com Marcar como feito. Selecione vários arquivos para os atribuir de uma vez.'],
      ],
    },
    workflows: {
      title: 'Fluxos guiados e modelos de cliente',
      desc: 'Trabalhos típicos passo a passo, e um modelo por cliente criado a partir do seu IDS, do seu EIR em PDF ou da sua lista Excel.',
      sections: [
        ['Iniciar um fluxo', 'Abra Fluxos de trabalho. Em Iniciar um fluxo, escolha um trabalho típico, como receber a entrega de um subempreiteiro ou preparar um registo de requisitos de um concurso, e carregue em Iniciar. A barra mostra quantos passos estão feitos, e Próximo abre a ferramenta certa para o passo seguinte.'],
        ['Passos que se marcam sozinhos', 'Os passos com Marca-se sozinho ficam marcados quando faz o trabalho nas ferramentas gratuitas deste navegador, por exemplo ao guardar um controle de qualidade ou registar uma decisão. Qualquer passo também pode ser marcado à mão. Guardar como meu modelo mantém os mesmos passos com o seu nome; Parar este fluxo remove-o.'],
        ['Um modelo por cliente', 'No separador Modelos de cliente, escolha Novo modelo de cliente, escreva o cliente e um nome, e junte o que o cliente lhe deu: um IDS, um EIR em PDF ou uma lista de requisitos em Excel ou CSV. Também pode partir de um modelo anterior. Propor lê os arquivos neste navegador e sugere os requisitos, as verificações do controle de qualidade, uma lista e os passos do fluxo; reveja-os e carregue em Guardar modelo.'],
        ['Iniciar um projeto a partir dele', 'Iniciar um projeto carrega os requisitos e as verificações no registo de /delivery/, inicia o fluxo e cria a lista do projeto. Se já houver um registo neste navegador, é substituído: exporte-o antes se precisar dele.'],
        ['Copiar entre clientes', 'Duplicar para outro cliente copia tudo com um novo nome de cliente. Copiar põe o modelo na área de transferência como texto; noutro navegador ou espaço de trabalho, Colar um modelo adiciona-o. Comparar e colar mostra o que só existe num modelo ou é diferente, e permite acrescentar o que falta ou substituir partes inteiras.'],
      ],
    },
    checklists: {
      title: 'Listas e metas',
      desc: 'Listas de tarefas e metas mensuráveis, para si, a equipa ou um projeto.',
      sections: [
        ['Criar uma lista', 'Abra Fluxos de trabalho, depois o separador Listas e metas, e escolha Nova lista. Dê-lhe um nome e escolha com quem é partilhada: Só eu, A equipa ou Um projeto. Adicione itens com responsável e prazo, e marque-os quando estiverem feitos.'],
        ['Definir uma meta', 'Nova meta pede um nome, um valor alvo, uma unidade (por exemplo modelos ou requisitos), com quem é partilhada e um prazo opcional. Atualize o valor atual à medida que avança; a barra mostra quanto falta para o alvo.'],
        ['A sua lista na visão geral', 'A minha lista, na visão geral, reúne os itens abertos que são seus: as suas listas pessoais e os itens partilhados atribuídos a si. Os atrasados aparecem primeiro, e pode marcá-los ali mesmo.'],
        ['Filtrar', 'Mostrar limita o separador a uma só lista, para que uma lista de projeto não se perca entre as pessoais.'],
      ],
    },
    team: {
      title: 'Funções e permissões da equipa',
      desc: 'Quem está no espaço de trabalho, o que cada função pode fazer e exceções para um projeto.',
      sections: [
        ['Convidar pessoas', 'Abra Team e carregue em Convidar pessoas. Cole um ou mais endereços de e-mail, separados por vírgulas ou mudanças de linha, e escolha uma função. Uma função ocupa um lugar pago só se envia, publica, muda o padrão ou gere pessoas; revisores, clientes e subempreiteiros são gratuitos.'],
        ['Funções em palavras simples', 'O separador Funções lista modelos prontos: proprietário, BIM manager, coordenador BIM, modelador, revisor, cliente e subempreiteiro, cada um com uma frase sobre para que serve. Os modelos não mudam; use Duplicar para alterar um, ou Criar uma função a partir de um modelo. Para cada área (projetos, arquivos, qualidade, entregas, equipa, faturação) escolha se a função pode ver, editar ou aprovar, e leia o resumo do que a pessoa poderá e não poderá fazer.'],
        ['Exceções para um projeto', 'No separador Pessoas, a coluna Projetos abre os projetos dessa pessoa. Dê-lhe outra função num projeto, ou oculte-lhe um projeto. Quem pode fazer o quê mostra, para um projeto, a função de cada pessoa ali, com as exceções aplicadas.'],
        ['Alterações em bloco', 'Selecione várias pessoas para mudar a função de todas de uma vez, ou para as remover. O espaço de trabalho mantém sempre pelo menos um proprietário, e uma alteração que precise de mais lugares pagos do que tem é recusada.'],
      ],
    },
    search: {
      title: 'Pesquisa, favoritos e recentes',
      desc: 'Encontre qualquer secção, projeto, arquivo ou pessoa com um atalho, e tenha à mão o que mais usa.',
      sections: [
        ['Abrir a pesquisa', 'Prima `Ctrl+K` (ou `Cmd+K` num Mac) em qualquer ponto do espaço de trabalho, ou use o botão de pesquisa do cabeçalho. Escreva parte de um nome: secções, projetos, arquivos, pessoas, funcionalidades e visitas guiadas são pesquisados em conjunto.'],
        ['Com o teclado', 'As setas para cima e para baixo percorrem os resultados, Enter abre o destacado e Esc fecha a caixa. Sem nada escrito, a caixa mostra os seus favoritos e as páginas recentes.'],
        ['Favoritos', 'Marque com a estrela uma secção, um projeto ou um arquivo para o fixar. Os favoritos aparecem na barra lateral num computador e na visão geral; carregar outra vez na estrela remove-o.'],
        ['Recentes e mais usados', 'As páginas que abre aparecem em Recentes, e o que abre mais aparece em Mais usados depois de algum tempo de uso. Ambos ficam guardados neste navegador.'],
      ],
    },
    brand: {
      title: 'A sua marca nos relatórios',
      desc: 'O seu logótipo, nome da empresa, cor e rodapé nos relatórios e ligações que partilha.',
      sections: [
        ['Onde se configura', 'Abra Configurações e procure A sua marca no visualizador e no relatório. Escreva o nome da empresa, envie um logótipo (PNG, SVG ou JPG, até 512 KB), escolha uma cor de destaque e escreva uma linha de rodapé, como a morada ou um aviso. A pré-visualização ao lado mostra o resultado; carregue em Salvar.'],
        ['Onde aparece', 'Configura-se uma vez: o relatório de validação e o certificado, o relatório do controle de qualidade, a matriz de conformidade, os tópicos BCF e as ligações partilhadas do visualizador levam-na. As ligações partilhadas mostram uma barra "Partilhado por" com o seu nome e cor.'],
        ['Cores legíveis', 'Se o texto sobre a sua cor ficar difícil de ler, o ecrã avisa; escolha uma mais escura ou mais clara. Sem cor volta à predefinida.'],
        ['Planos', 'A marca faz parte do plano Projeto. Nos outros planos os relatórios são impressos sem marca. Remover marca retira-a de todo o lado.'],
      ],
    },
    delivery: {
      title: 'Entregas e QA e o registo de requisitos do concurso',
      desc: 'Verifique os modelos antes de lhe chegarem, e guarde cada requisito do concurso com a sua origem e evidência.',
      sections: [
        ['A visão geral', 'Entregas e QA, no espaço de trabalho, mostra para este navegador quantos requisitos tem o registo, quantos são cumpridos e quantos não, quantos propostos aguardam revisão e quantas políticas de controlo estão guardadas. Daí abre o controlo de entregas, o registo, a demonstração do controle de qualidade ou a comparação de revisões.'],
        ['Criar o registo', 'Em /delivery/, em Registo de requisitos, escolha Criar um registo. Adicione requisitos à mão, ou importe-os: Ler PDF do concurso transforma as frases que obrigam (deverá, deve) em requisitos propostos com página e citação; Importar Excel/CSV lê a coluna com o título Requisito ou Descrição; Importar IDS transforma cada especificação num requisito verificado por essa regra. Tudo é lido neste navegador.'],
        ['Rever o que foi proposto', 'Os requisitos importados chegam como propostos. Aceite, edite ou descarte cada um, ou carregue em Aceitar todos. Só contam os aceites. Cada um mantém o documento de origem, a página, a cláusula, o responsável, o prazo e a forma de verificação.'],
        ['Usá-lo e reportar', 'Usar no pacote transforma os requisitos verificáveis no IDS, na pontuação mínima e no controle de qualidade do pacote. Os estados vêm só da evidência: as verificações feitas sobre os arquivos indicados. Exporte a matriz de conformidade para Excel ou imprima-a em PDF, e envie ao fornecedor um tópico BCF por cada requisito não cumprido. Exportar registo guarda todo o registo num arquivo.'],
      ],
    },
    integrations: {
      title: 'Registro de auditoria e webhooks',
      desc: 'Quem fez o quê e quando, e eventos enviados para o seu chat ou para as suas automações.',
      sections: [
        ['O registro de auditoria', 'Abra Controle de qualidade e desça até Registro de auditoria. Cada linha diz o que aconteceu, quem o fez e quando. Filtre por evento e use Exportar CSV para o abrir numa folha de cálculo.'],
        ['Adicionar um webhook', 'Abra Integrações e procure Adicionar um webhook. Cole o endereço de um webhook de entrada do Slack ou do Teams para receber mensagens no chat, ou qualquer outro endereço https (por exemplo n8n, Zapier, Make ou Power Automate) para receber JSON assinado. Marque os eventos e carregue em Adicionar webhook. Só são aceites endereços https públicos.'],
        ['Os eventos', 'Pode escolher `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` e `automation.fired`. A lista Eventos de webhook indica quando cada um é enviado.'],
        ['Verificar a assinatura', 'O segredo de assinatura é mostrado uma só vez, ao adicionar o webhook: guarde-o junto do recetor. Cada pedido é assinado com HMAC-SHA256 no cabeçalho `X-Signature`, e uma chamada falhada é repetida durante cerca de dois dias. Remover para um webhook de imediato.'],
      ],
    },
  },
}
