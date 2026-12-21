## MODIFIED Requirements

### Requirement: Abertura de chamado com dados obrigatórios
O sistema SHALL permitir que qualquer usuário autenticado abra um chamado informando: local do problema (obrigatório, mínimo 2, máximo 60 caracteres), descrição (obrigatória, mínimo 10, máximo 2000 caracteres), Setor (seleção obrigatória entre os setores ativos), Tipo de Problema (seleção obrigatória dependente do Setor escolhido) e, opcionalmente, um arquivo anexo (máximo 1, até 5 MB, tipos: JPG, PNG, PDF, DOCX).

O formulário NÃO DEVE solicitar um título: ele é derivado pelo servidor. Os dados cadastrais de quem abre (nome, e-mail, Unidade) DEVEM ser preenchidos automaticamente com base na sessão autenticada e NÃO DEVEM ser editáveis. O chamado é sempre aberto na Unidade de quem o abre.

A urgência NÃO DEVE ser solicitada ao Solicitante: o chamado aberto por ele nasce "A classificar", e o servidor SHALL desconsiderar uma urgência enviada por um Solicitante. Para os demais perfis, a urgência é opcional na abertura e, quando não informada, o chamado também nasce "A classificar".

#### Scenario: Abertura completa com sucesso
- **WHEN** um Solicitante informa o local, a descrição, seleciona Setor e Tipo de Problema, e confirma a abertura
- **THEN** o chamado é criado com status "Aberto" e urgência "A classificar", associado automaticamente à Unidade do Solicitante e ao Setor escolhido, recebe um número único de identificação, e o Solicitante vê a confirmação com o número do chamado

#### Scenario: Formulário não pede título
- **WHEN** um usuário acessa a tela "Abrir Novo Chamado"
- **THEN** nenhum campo de título é apresentado e o campo "Onde está o problema?" ocupa o seu lugar entre os campos obrigatórios

#### Scenario: Abertura com anexo opcional
- **WHEN** um usuário preenche todos os campos obrigatórios e seleciona um arquivo anexo válido
- **THEN** o chamado é criado com o anexo armazenado no Google Cloud Storage e os metadados do arquivo salvos junto ao chamado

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

## ADDED Requirements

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
