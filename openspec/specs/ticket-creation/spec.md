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

### Requirement: Normalização do local na gravação
O sistema SHALL aparar e colapsar os espaços da localidade descrita como "Outro". Se ela coincidir, sem diferença de caixa, com um local **ativo do cadastro** da Unidade, o sistema SHALL vincular o chamado a esse local, com a grafia do cadastro. Um local indicado do cadastro SHALL ser ativo e da Unidade do chamado.

Isso SHALL ocorrer no servidor, para qualquer canal.

#### Scenario: Diferença de caixa reaproveita a grafia existente
- **WHEN** o cadastro da Unidade possui o local "Recepção" e um Solicitante descreve "recepção" como "Outro"
- **THEN** o chamado é vinculado ao local "Recepção" e gravado com essa grafia

#### Scenario: Espaços excedentes são removidos
- **WHEN** o Solicitante descreve como "Outro" o texto "  Sala   de Medicação  "
- **THEN** o local gravado é "Sala de Medicação"

#### Scenario: Normalização vale para outros canais
- **WHEN** uma requisição chega diretamente a `POST /api/tickets` só com o texto do local, contendo espaços excedentes ou caixa divergente de um local cadastrado
- **THEN** o servidor aplica a mesma normalização e o mesmo vínculo antes de gravar

#### Scenario: Local inativo ou de outra Unidade é recusado
- **WHEN** a abertura indica um local do cadastro que está inativo ou pertence a outra Unidade
- **THEN** o sistema recusa a abertura com a mensagem de que o local não está disponível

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

### Requirement: Local do problema escolhido do cadastro da Unidade
O campo "Onde está o problema?" SHALL oferecer uma lista pesquisável dos locais ativos do cadastro da Unidade do usuário, sem diferença de caixa e de acentos na busca, e SHALL oferecer a opção "Outro", que exige descrever o local (2 a 60 caracteres). Locais de uma Unidade NÃO DEVEM ser apresentados a usuários de outra Unidade. O chamado SHALL guardar o vínculo ao local escolhido e o texto do local, usado no título e na listagem.

#### Scenario: Escolha de um local cadastrado
- **WHEN** um Solicitante da "Unidade A" digita "medic" no campo de local
- **THEN** a lista apresenta "Sala de Medicação" e, ao escolhê-la, o chamado é aberto vinculado a esse local

#### Scenario: Local fora da lista como "Outro"
- **WHEN** o Solicitante não encontra o local, escolhe "Outro" e descreve "Copa do 2º andar"
- **THEN** o chamado é aberto com o local "Copa do 2º andar", sem vínculo ao cadastro, e o texto passa a constar dos "Outros" da tela Locais

#### Scenario: "Outro" sem descrição é recusado
- **WHEN** o Solicitante escolhe "Outro" e não descreve o local
- **THEN** a abertura é impedida e o campo de descrição é sinalizado

#### Scenario: Locais de outra Unidade não são oferecidos
- **WHEN** um Solicitante da "Unidade A" abre o formulário e a "Unidade B" possui o local "Almoxarifado"
- **THEN** "Almoxarifado" não é oferecido

#### Scenario: Unidade sem locais cadastrados
- **WHEN** a Unidade do usuário não possui locais ativos
- **THEN** o campo oferece apenas "Outro"
