# location-management Specification

## Purpose

Cadastro de Locais por Unidade: quem o mantém, a carga inicial e a inclusão dos locais informados como "Outro" em chamados.

## Requirements

### Requirement: Cadastro de Locais por Unidade
O sistema SHALL manter um cadastro de Locais por Unidade, com nome (2 a 60 caracteres) e situação ativa ou inativa, através de uma tela "Locais" e de `GET|POST /api/locais` e `PUT /api/locais/:id`. O nome SHALL ser normalizado (espaços aparados e colapsados) e SHALL ser único na Unidade, sem diferença entre maiúsculas e minúsculas. Locais NÃO DEVEM ser excluídos, apenas inativados.

#### Scenario: Gestor cria um local
- **WHEN** um Gestor da "Unidade A" cria o local "Sala de Medicação"
- **THEN** o local passa a constar do cadastro da "Unidade A" como ativo e a ser oferecido na abertura de chamados dessa Unidade

#### Scenario: Nome repetido é recusado
- **WHEN** a "Unidade A" já possui o local "Recepção" e alguém tenta criar "recepção" na mesma Unidade
- **THEN** o sistema recusa com a mensagem de que o local já existe

#### Scenario: Mesmo nome em outra Unidade é aceito
- **WHEN** a "Unidade A" possui "Recepção" e o Admin cria "Recepção" na "Unidade B"
- **THEN** o local é criado na "Unidade B"

#### Scenario: Inativação preserva os chamados
- **WHEN** a gestão inativa o local "Sala 3", que possui chamados
- **THEN** "Sala 3" deixa de ser oferecido na abertura, os chamados existentes continuam exibindo "Sala 3" e o local pode ser reativado

#### Scenario: Renomear não altera chamados antigos
- **WHEN** a gestão renomeia o local "Sala 3" para "Sala de Curativos"
- **THEN** os novos chamados usam "Sala de Curativos" e os chamados antigos mantêm o texto e o título com que foram gravados

### Requirement: Quem mantém o cadastro de Locais
O Administrador SHALL manter os locais de qualquer Unidade. Diretor e Gestor SHALL manter os locais da própria Unidade, independentemente do Tipo de Ocorrência. Técnico e Solicitante SHALL apenas consultar os locais ativos da própria Unidade. Local de outra Unidade, para quem não é Administrador, SHALL responder HTTP 404; a manutenção por quem não tem o papel SHALL responder HTTP 403.

#### Scenario: Diretor mantém só a própria Unidade
- **WHEN** um Diretor da "Unidade A" tenta renomear um local da "Unidade B"
- **THEN** o sistema retorna HTTP 404 e nada é alterado

#### Scenario: Técnico não mantém o cadastro
- **WHEN** um Técnico tenta criar um local
- **THEN** o sistema retorna HTTP 403

#### Scenario: Solicitante consulta os locais ativos
- **WHEN** um Solicitante da "Unidade A" consulta os locais
- **THEN** recebe apenas os locais ativos da "Unidade A"

### Requirement: Locais informados como "Outro"
A tela "Locais" SHALL apresentar à gestão os textos de local informados como "Outro" em chamados da Unidade, sem vínculo ao cadastro, com a quantidade de chamados de cada um, e SHALL oferecer a ação "Incluir no cadastro". Criar um local, por essa ação ou pelo formulário, SHALL vincular a ele os chamados da Unidade sem vínculo cujo texto coincida, sem diferença de caixa. O mesmo SHALL ocorrer quando um local existente é salvo como ativo; se o texto já for o nome de um local do cadastro, a tela SHALL oferecer reativá-lo ou vinculá-lo, em vez de incluí-lo.

#### Scenario: Incluir um "Outro" no cadastro
- **WHEN** três chamados da "Unidade A" foram abertos com o local "Outro: Copa do 2º andar" e o Gestor aciona "Incluir no cadastro" para esse texto
- **THEN** "Copa do 2º andar" passa a ser um local ativo, os três chamados passam a apontar para ele e o texto deixa a lista de "Outros"

#### Scenario: Cadastro manual também vincula
- **WHEN** a gestão cria pelo formulário o local "Farmácia" e já existem chamados "Outro" com o texto "farmácia" na Unidade
- **THEN** esses chamados passam a apontar para o local "Farmácia"

#### Scenario: "Outro" com o nome de um local inativo
- **WHEN** "Sala 3" está inativa, há um chamado "Outro" com o texto "sala 3" e o Gestor aciona "Reativar no cadastro"
- **THEN** "Sala 3" volta a ficar ativa e o chamado passa a apontar para ela

### Requirement: Carga inicial do cadastro de Locais
Na implantação, o sistema SHALL criar o cadastro a partir dos locais já registrados em chamados: um local ativo por Unidade e texto, sem diferença de caixa, com a grafia mais frequente. Cada chamado existente SHALL ser vinculado ao local correspondente.

#### Scenario: Locais existentes viram cadastro
- **WHEN** a "Unidade A" possui chamados em "Recepção" (5) e "recepção" (1) antes da implantação
- **THEN** após a implantação existe um único local "Recepção" na "Unidade A", e os seis chamados apontam para ele

### Requirement: Local de chamado transferido permanece na Unidade de origem
O local de um chamado SHALL continuar pertencendo à Unidade onde fica o ambiente, mesmo que o chamado seja transferido para outra Unidade. A tela do chamado SHALL informar a Unidade do local quando ela diferir da Unidade do chamado. A correção do local, a lista de informados como "Outro" e o vínculo desses textos ao cadastro SHALL considerar a Unidade do local.

#### Scenario: Local de outra Unidade é identificado
- **WHEN** um chamado em "Recepção" da "Unidade A" é transferido para a "Unidade B"
- **THEN** a tela do chamado mostra "Recepção" com a indicação de que fica na "Unidade A", e o vínculo com o cadastro da "Unidade A" é mantido

#### Scenario: "Outro" não migra para o cadastro do destino
- **WHEN** um chamado com o local "Outro: Copa" da "Unidade A" é transferido para a "Unidade B"
- **THEN** "Copa" continua na lista de "Outros" da "Unidade A" e não aparece na da "Unidade B"

#### Scenario: Solicitante corrige o local após a transferência
- **WHEN** o Solicitante da "Unidade A" corrige o local do seu chamado transferido para a "Unidade B"
- **THEN** ele escolhe entre os locais da "Unidade A"

#### Scenario: Transferência de volta
- **WHEN** o chamado volta à "Unidade A"
- **THEN** a tela deixa de indicar a Unidade do local
