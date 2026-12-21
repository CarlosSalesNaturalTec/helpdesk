## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Local do problema com sugestões da própria Unidade
**Reason**: as sugestões vinham do texto livre dos chamados; o cliente pediu um cadastro de Locais mantido pela gestão (MEL-08), com "Outro" + descrição para o que estiver fora dele.
**Migration**: substituído por "Local do problema escolhido do cadastro da Unidade" e pela capability `location-management`; a carga inicial do cadastro aproveita os locais já registrados. `GET /api/tickets/locais` dá lugar a `GET /api/locais`.
