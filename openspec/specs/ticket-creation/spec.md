# Spec: ticket-creation

## Purpose
Abertura de chamados pelo Solicitante: dados obrigatórios, dados de referência do formulário, local do problema e título derivado.

## Requirements

### Requirement: Abertura de chamado com dados obrigatórios
O sistema SHALL permitir que qualquer usuário autenticado abra um chamado informando: local do problema (obrigatório, mínimo 2, máximo 60 caracteres), descrição (obrigatória, mínimo 10, máximo 2000 caracteres), Setor (seleção obrigatória entre os setores ativos), Tipo de Problema (seleção obrigatória dependente do Setor escolhido) e, opcionalmente, até 10 arquivos anexos por envio (até 5 MB cada; tipos: JPG, PNG, PDF, DOC, DOCX, XLS, XLSX).

O formulário NÃO DEVE solicitar um título: ele é derivado pelo servidor. Os dados cadastrais de quem abre (nome, e-mail, Unidade) DEVEM ser preenchidos automaticamente com base na sessão autenticada e NÃO DEVEM ser editáveis. O chamado é sempre aberto na Unidade de quem o abre.

A urgência NÃO DEVE ser solicitada ao Solicitante: o chamado aberto por ele nasce "A classificar", e o servidor SHALL desconsiderar uma urgência enviada por um Solicitante. Para os demais perfis, a urgência é opcional na abertura e, quando não informada, o chamado também nasce "A classificar".

#### Scenario: Abertura completa com sucesso
- **WHEN** um Solicitante informa o local, a descrição, seleciona Setor e Tipo de Problema, e confirma a abertura
- **THEN** o chamado é criado com status "Aberto" e urgência "A classificar", associado automaticamente à Unidade do Solicitante e ao Setor escolhido, recebe um número único de identificação, e o Solicitante vê a confirmação com o número do chamado

#### Scenario: Formulário não pede título
- **WHEN** um usuário acessa a tela "Abrir Novo Chamado"
- **THEN** nenhum campo de título é apresentado e o campo "Onde está o problema?" ocupa o seu lugar entre os campos obrigatórios

#### Scenario: Abertura com anexo opcional
- **WHEN** um usuário preenche todos os campos obrigatórios e seleciona até 10 arquivos válidos
- **THEN** o chamado é criado com os arquivos armazenados no Google Cloud Storage e registrados como anexos de abertura do chamado

#### Scenario: Mais de 10 arquivos no envio
- **WHEN** um usuário seleciona 11 arquivos no formulário de abertura
- **THEN** o formulário informa que o limite é de 10 arquivos por envio e não envia o chamado; uma requisição direta com 11 arquivos é recusada pelo servidor com HTTP 400, sem criar o chamado

#### Scenario: Campos obrigatórios não preenchidos
- **WHEN** um usuário tenta abrir um chamado sem informar o local ou a descrição, ou sem selecionar Setor/Tipo de Problema
- **THEN** o sistema destaca os campos obrigatórios com a mensagem "Este campo é obrigatório" e impede a abertura

#### Scenario: Local abaixo do mínimo
- **WHEN** o local informado tem menos de 2 caracteres após a normalização
- **THEN** o sistema retorna erro de validação no campo de local e a abertura é impedida

#### Scenario: Descrição acima do máximo
- **WHEN** a descrição informada tem mais de 2000 caracteres
- **THEN** o sistema retorna erro "O campo Descrição deve ter entre 10 e 2000 caracteres"

#### Scenario: Dados do Solicitante preenchidos automaticamente
- **WHEN** um usuário autenticado acessa a tela de "Abrir Chamado"
- **THEN** os campos nome, e-mail e Unidade aparecem preenchidos com seus dados cadastrais e não são editáveis

#### Scenario: Requisição direta à API sem local é recusada
- **WHEN** uma requisição chega diretamente a `POST /api/tickets` sem o campo de local
- **THEN** o servidor recusa a criação com erro de validação, sem depender da validação do cliente

#### Scenario: Solicitante não escolhe a urgência
- **WHEN** um Solicitante acessa a tela "Abrir Novo Chamado"
- **THEN** nenhum campo de urgência é apresentado

#### Scenario: Urgência enviada por Solicitante é desconsiderada
- **WHEN** uma requisição de um Solicitante chega a `POST /api/tickets` com a urgência "Crítica"
- **THEN** o chamado é criado normalmente, com a urgência "A classificar"

### Requirement: API de criação de chamados desacoplada
O sistema SHALL expor a lógica de criação de chamados através de uma API REST que NÃO depende da interface web. A interface web de "Abrir Chamado" DEVE consumir essa mesma API. O endpoint `POST /api/tickets` DEVE aceitar requisições `multipart/form-data` com campos de texto e o campo opcional de arquivo `anexos`, repetível até 10 vezes (o nome legado `anexo` continua aceito). Isso garante que canais alternativos (como chatbot) possam criar chamados com as mesmas validações, vinculação automática à Unidade do Solicitante, suporte a anexo e retorno do número do chamado.

#### Scenario: UI web consome a API
- **WHEN** o formulário web de abertura de chamado é submetido
- **THEN** a requisição é enviada para `POST /api/tickets` como `multipart/form-data` e a resposta é exibida na interface

#### Scenario: Canal alternativo consome a mesma API
- **WHEN** um cliente externo autenticado envia um payload válido para `POST /api/tickets`
- **THEN** o chamado é criado com as mesmas validações, vinculação à Unidade do usuário autenticado e retorno do número do chamado

### Requirement: Falha ao carregar dados de referência do formulário é visível e recuperável
O formulário de abertura de chamado depende de três conjuntos de dados de referência carregados do
servidor: Tipos de Ocorrência, Tipos de Problema e níveis de urgência.

Quando o carregamento de qualquer um deles falhar, o sistema SHALL exibir no lugar do seletor
correspondente:

- uma mensagem indicando que a lista não pôde ser carregada;
- um **código de ocorrência** curto, que o usuário pode informar à equipe de T.I.;
- uma ação "Tentar novamente", que refaz a busca sem recarregar a página.

O sistema NÃO DEVE, em nenhuma hipótese, apresentar um seletor habilitado e vazio como se não
houvesse opções cadastradas.

Enquanto qualquer um dos conjuntos de referência estiver ausente, o sistema SHALL manter a ação de
envio do chamado desabilitada, informando o motivo.

#### Scenario: Lista de Tipos de Ocorrência falha ao carregar
- **WHEN** a requisição dos Tipos de Ocorrência falha ao abrir a tela "Abrir Novo Chamado"
- **THEN** no lugar do seletor são exibidos a mensagem de falha, o código de ocorrência e a ação "Tentar novamente"
- **AND** a ação "Enviar Chamado" permanece desabilitada

#### Scenario: Recuperação sem recarregar a página
- **WHEN** o Solicitante aciona "Tentar novamente" e o servidor responde com sucesso
- **THEN** o seletor é preenchido com as opções, a mensagem de falha desaparece e o envio é liberado, sem que a página seja recarregada

#### Scenario: Falha isolada identifica qual lista quebrou
- **WHEN** apenas a lista de níveis de urgência falha e as demais carregam
- **THEN** somente o seletor de urgência exibe a mensagem de falha, enquanto Tipo de Ocorrência e Tipo de Problema seguem operáveis

#### Scenario: Instabilidade momentânea é absorvida sem erro
- **WHEN** a primeira requisição de um conjunto de referência falha por indisponibilidade momentânea do servidor e uma repetição subsequente tem sucesso
- **THEN** a lista é preenchida normalmente e nenhuma mensagem de falha chega a ser exibida ao Solicitante

### Requirement: Local do problema com sugestões da própria Unidade
O sistema SHALL apresentar, no campo "Onde está o problema?", as localidades já registradas em chamados da Unidade do Solicitante, sem repetição, e SHALL permitir informar uma localidade que ainda não conste da lista.

O sistema SHALL expor essas localidades através de `GET /api/tickets/locais`, restrito ao escopo de visão do usuário: Solicitante, Técnico, Gestor e Diretor recebem apenas as localidades da própria Unidade; o Administrador recebe as de todas as Unidades e PODE estreitar o resultado informando `unidadeId`. Localidades de uma Unidade NÃO DEVEM ser apresentadas a usuários de outra Unidade.

#### Scenario: Sugestões apresentadas ao abrir o formulário
- **WHEN** um Solicitante cuja Unidade já possui chamados nos locais "Recepção" e "Sala de Medicação" acessa o formulário de abertura
- **THEN** o campo de local oferece "Recepção" e "Sala de Medicação" como sugestões, cada uma uma única vez

#### Scenario: Local novo é aceito
- **WHEN** o Solicitante digita uma localidade que não consta das sugestões e conclui a abertura
- **THEN** o chamado é criado com essa localidade, que passa a constar das sugestões da Unidade nas próximas aberturas

#### Scenario: Locais de outra Unidade não são sugeridos
- **WHEN** um Solicitante da "Unidade Central" abre o formulário e a "Unidade Secundária" possui chamados no local "Almoxarifado"
- **THEN** "Almoxarifado" não é oferecido como sugestão

#### Scenario: Base sem histórico de locais
- **WHEN** nenhum chamado da Unidade possui local registrado
- **THEN** o campo é apresentado sem sugestões, permanece editável e orienta o formato esperado pelo texto de exemplo

#### Scenario: Administrador consulta as localidades
- **WHEN** o Administrador requisita `GET /api/tickets/locais` sem informar `unidadeId`
- **THEN** o sistema devolve as localidades distintas de todas as Unidades

### Requirement: Normalização do local na gravação
O sistema SHALL normalizar a localidade informada antes de gravá-la: aparar espaços nas extremidades e colapsar espaços internos repetidos. Quando a localidade normalizada coincidir, ignorando diferenças entre maiúsculas e minúsculas, com uma localidade já registrada na mesma Unidade, o sistema SHALL gravar a grafia já existente, de modo que a lista de sugestões não acumule variações quase idênticas.

A normalização SHALL ocorrer no servidor, valendo igualmente para requisições vindas da interface web e de qualquer outro canal.

#### Scenario: Diferença de caixa reaproveita a grafia existente
- **WHEN** a Unidade já possui o local "Recepção" e um Solicitante informa "recepção"
- **THEN** o chamado é gravado com o local "Recepção" e a lista de sugestões continua apresentando uma única entrada

#### Scenario: Espaços excedentes são removidos
- **WHEN** o Solicitante informa "  Sala   de Medicação  "
- **THEN** o local gravado é "Sala de Medicação"

#### Scenario: Normalização vale para outros canais
- **WHEN** uma requisição chega diretamente a `POST /api/tickets` com local contendo espaços excedentes ou caixa divergente de uma localidade existente
- **THEN** o servidor aplica a mesma normalização antes de gravar

### Requirement: Título do chamado derivado do Tipo de Problema e do local
O sistema SHALL compor o título do chamado no servidor, no momento da criação, a partir do nome do Tipo de Problema e da localidade informada, no formato `Tipo de Problema — Local`, e SHALL persistir esse valor junto ao chamado. O título composto NÃO DEVE ultrapassar 100 caracteres; quando a composição exceder esse limite, o sistema SHALL preservar o nome do Tipo de Problema por inteiro e encurtar a localidade, sinalizando o corte.

O título derivado SHALL ser usado no cabeçalho da tela de detalhes, nas notificações internas e nas mensagens de e-mail. Nas superfícies que já apresentam Tipo de Ocorrência e Tipo de Problema em colunas próprias, o título composto NÃO DEVE ser apresentado — ver o requisito de coluna de local em `ticket-management`.

#### Scenario: Título composto na criação
- **WHEN** um chamado é aberto com Tipo de Problema "Impressora travada" no local "Recepção"
- **THEN** o chamado é gravado com o título "Impressora travada — Recepção"

#### Scenario: Composição excede o limite
- **WHEN** a junção do Tipo de Problema com a localidade ultrapassa 100 caracteres
- **THEN** o título gravado tem no máximo 100 caracteres, preserva o nome do Tipo de Problema por inteiro e apresenta a localidade encurtada com marca de corte

#### Scenario: Título aparece no cabeçalho dos detalhes
- **WHEN** qualquer usuário com acesso abre os detalhes do chamado
- **THEN** o cabeçalho apresenta o título composto

#### Scenario: Título aparece nas notificações
- **WHEN** uma notificação interna ou um e-mail é disparado para um chamado
- **THEN** a mensagem identifica o chamado pelo título composto

#### Scenario: Título não é informado pelo cliente
- **WHEN** uma requisição chega a `POST /api/tickets` contendo um campo de título
- **THEN** o campo é ignorado e o título persistido é o derivado pelo servidor

### Requirement: Registro diagnóstico de falha ao carregar dados de referência
Quando o carregamento de um conjunto de referência do formulário de abertura terminar em falha
exibida ao usuário, o sistema SHALL registrar no log do servidor uma ocorrência identificada pelo
mesmo código exibido na tela. O registro contém:

- o conjunto que falhou;
- o tipo de falha (rede, tempo esgotado ou resposta HTTP, com o status);
- o número de tentativas e o tempo decorrido;
- se o navegador se declarava conectado;
- há quanto tempo a sessão local havia vencido, quando for o caso;
- o identificador do usuário, quando conhecido;
- a versão da aplicação.

O registro NÃO DEVE conter senha, token ou conteúdo de chamados.

O envio do registro NÃO DEVE exigir sessão válida, porque a falha pode decorrer justamente da
sessão. O servidor SHALL limitar o tamanho e a frequência dos registros aceitos. A falha no envio
do registro NÃO DEVE afetar a tela.

#### Scenario: T.I. localiza a ocorrência informada pelo usuário
- **WHEN** um Solicitante informa à T.I. o código exibido na falha de carregamento
- **THEN** a T.I. encontra no log do servidor um registro com esse código e os dados da falha

#### Scenario: Registro sem sessão válida
- **WHEN** a falha ocorre com a sessão local já vencida
- **THEN** o registro é aceito pelo servidor e informa há quanto tempo a sessão havia vencido

#### Scenario: Envio em excesso
- **WHEN** um mesmo endereço envia registros acima do limite de frequência
- **THEN** o servidor recusa os excedentes sem registrá-los

### Requirement: Abertura de chamado por todos os perfis
O sistema SHALL oferecer "Abrir Chamado" a Técnico, Gestor, Diretor e Administrador, além do Solicitante, com o mesmo formulário. Para esses perfis, o formulário SHALL apresentar a urgência como campo opcional, com "A classificar" como opção inicial. O chamado pode ser aberto para qualquer Tipo de Ocorrência ativo, inclusive um diferente do de quem abre.

#### Scenario: Técnico abre chamado para outro Tipo de Ocorrência
- **WHEN** um Técnico de "Tecnologia" abre um chamado de "Manutenção" na sua Unidade
- **THEN** o chamado é criado na Unidade do Técnico, no Tipo de Ocorrência "Manutenção", com o Técnico como solicitante

#### Scenario: Gestor informa a urgência ao abrir
- **WHEN** um Gestor abre um chamado escolhendo a urgência "Alta"
- **THEN** o chamado nasce com a urgência "Alta"

#### Scenario: Diretor abre sem informar a urgência
- **WHEN** um Diretor abre um chamado mantendo "A classificar" no campo de urgência
- **THEN** o chamado nasce com a urgência "A classificar"
