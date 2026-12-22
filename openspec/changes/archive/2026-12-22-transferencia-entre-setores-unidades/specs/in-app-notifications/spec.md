## ADDED Requirements

### Requirement: Notificação in-app da transferência
Ao transferir um chamado, o sistema SHALL notificar o Solicitante, o Técnico anterior, se houver, e os Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência de destino. Quem transferiu NÃO DEVE ser notificado, e ninguém DEVE receber mais de um aviso da mesma transferência. Uma falha ao notificar NÃO DEVE desfazer a transferência.

#### Scenario: Equipe do destino é avisada
- **WHEN** um chamado chega por transferência a "Manutenção" da "Unidade B"
- **THEN** os Técnicos e Gestores ativos de "Manutenção" da "Unidade B" recebem o aviso com a origem do chamado
- **AND** as demais áreas e Unidades não recebem

#### Scenario: Técnico transfere o próprio chamado
- **WHEN** o Técnico responsável transfere o chamado
- **THEN** ele não recebe notificação, e o Solicitante recebe
