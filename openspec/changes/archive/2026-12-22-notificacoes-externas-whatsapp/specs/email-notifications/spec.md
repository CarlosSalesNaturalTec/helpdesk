## ADDED Requirements

### Requirement: E-mail de novo chamado na fila
Quando um chamado é aberto, ou chega por transferência, o sistema SHALL enviar e-mail aos Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência do chamado, exceto a quem abriu ou transferiu. O e-mail SHALL trazer número, tipos, local, urgência e link, e NÃO DEVE trazer a descrição.

#### Scenario: Equipe recebe e-mail na abertura
- **WHEN** um chamado de "Tecnologia" é aberto na "Unidade A"
- **THEN** cada Técnico e Gestor ativo de "Tecnologia" da "Unidade A" recebe um e-mail com o link do chamado

#### Scenario: Equipe do destino recebe e-mail na transferência
- **WHEN** um chamado é transferido para "Manutenção" da "Unidade B"
- **THEN** a equipe de lá recebe um e-mail que informa a origem do chamado
