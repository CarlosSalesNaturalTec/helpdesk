## ADDED Requirements

### Requirement: E-mail na transferência
Ao transferir um chamado, o sistema SHALL enviar e-mail ao Solicitante, com o destino e o link do chamado, e ao Técnico anterior, quando não for ele quem transferiu, informando que o chamado saiu da sua responsabilidade, sem link. Uma falha no envio NÃO DEVE desfazer a transferência.

#### Scenario: Solicitante recebe o destino
- **WHEN** um Gestor transfere um chamado para "Manutenção" da "Unidade B"
- **THEN** o Solicitante recebe um e-mail com o novo Tipo de Ocorrência e a nova Unidade

#### Scenario: Técnico anterior é avisado
- **WHEN** um Gestor transfere um chamado atribuído ao Técnico "João"
- **THEN** "João" recebe um e-mail informando que o chamado foi transferido e não está mais sob sua responsabilidade
