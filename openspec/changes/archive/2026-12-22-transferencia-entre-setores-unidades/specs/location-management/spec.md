## ADDED Requirements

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
