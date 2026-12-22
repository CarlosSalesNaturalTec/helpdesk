## ADDED Requirements

### Requirement: Aviso de atribuição por WhatsApp
Quando um chamado é atribuído a uma pessoa da equipe por outra, o sistema SHALL avisá-la por WhatsApp, além do e-mail e da notificação no sistema, se ela tiver telefone válido e os avisos ligados. A mensagem segue o conteúdo dos avisos de novo chamado e NÃO DEVE trazer a descrição. Uma falha ou demora do WhatsApp NÃO DEVE impedir a atribuição.

#### Scenario: Técnico recebe a atribuição
- **WHEN** um Gestor atribui um chamado a um Técnico
- **THEN** só esse Técnico recebe a mensagem de WhatsApp

#### Scenario: Atribuição a si mesmo
- **WHEN** um Gestor atribui um chamado a si mesmo
- **THEN** ele não recebe WhatsApp

#### Scenario: Avisos desligados
- **WHEN** o Técnico desligou os avisos de WhatsApp e recebe um chamado por atribuição
- **THEN** ele recebe o e-mail e a notificação no sistema, mas não o WhatsApp
