## ADDED Requirements

### Requirement: Notificação in-app de novo chamado
Ao abrir um chamado, o sistema SHALL notificar os Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência do chamado, exceto quem o abriu. Uma falha ao notificar NÃO DEVE impedir a abertura.

#### Scenario: Equipe é avisada da abertura
- **WHEN** um chamado de "Manutenção" é aberto na "Unidade A"
- **THEN** os Técnicos e Gestores ativos de "Manutenção" da "Unidade A" recebem a notificação, com acesso direto ao chamado

#### Scenario: Técnico abre para a própria área
- **WHEN** um Técnico abre um chamado para a sua própria área
- **THEN** os colegas são notificados e ele não
