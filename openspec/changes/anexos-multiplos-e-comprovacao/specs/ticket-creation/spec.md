## MODIFIED Requirements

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
