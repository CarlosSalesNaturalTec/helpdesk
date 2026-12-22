# whatsapp-notifications Specification

## Purpose

Avisar por WhatsApp (Z-API) os Técnicos e Gestores da fila quando um chamado chega ou lhes é atribuído, com opção individual de desligar e alerta aos Administradores quando o envio é interrompido.

## Requirements

### Requirement: Aviso de novo chamado por WhatsApp
Quando um chamado é aberto, ou chega por transferência, o sistema SHALL enviar uma mensagem de WhatsApp aos Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência do chamado que tenham telefone válido e os avisos ligados. Quem abriu ou transferiu NÃO DEVE receber. A mensagem SHALL trazer número, tipos, local, urgência e link, e NÃO DEVE trazer a descrição do chamado.

#### Scenario: Equipe da fila recebe
- **WHEN** um Solicitante da "Unidade A" abre um chamado de "Tecnologia"
- **THEN** os Técnicos e Gestores ativos de "Tecnologia" da "Unidade A" recebem a mensagem
- **AND** as demais áreas e Unidades não recebem

#### Scenario: Descrição não é enviada
- **WHEN** a descrição do chamado cita um paciente
- **THEN** a mensagem de WhatsApp não contém a descrição

### Requirement: Preferência individual
O sistema SHALL permitir que cada Técnico e Gestor desligue e religue os próprios avisos de WhatsApp. O padrão é ligado. A opção NÃO DEVE afetar o e-mail nem as notificações no sistema, e só é oferecida quando o WhatsApp está configurado.

#### Scenario: Técnico desliga os avisos
- **WHEN** um Técnico desliga os avisos de WhatsApp e um chamado chega à sua fila
- **THEN** ele não recebe WhatsApp, mas recebe o e-mail e a notificação no sistema

### Requirement: Independência do WhatsApp
Uma falha, demora ou ausência de configuração do WhatsApp NÃO DEVE impedir nem desfazer a abertura ou a transferência. O tempo de espera SHALL ser limitado.

#### Scenario: Serviço fora do ar
- **WHEN** a Z-API não responde durante a abertura
- **THEN** o chamado é criado, o e-mail e a notificação no sistema seguem, e a falha é registrada nos logs

### Requirement: Alerta de WhatsApp desconectado
Quando o sistema constatar que o número está desconectado, ou que as credenciais foram recusadas, SHALL deixar de enviar as mensagens e avisar os Administradores ativos por e-mail, no máximo uma vez a cada 24 horas enquanto a situação durar.

#### Scenario: Número desconectado
- **WHEN** dois chamados são abertos com o número desconectado
- **THEN** nenhuma mensagem é enviada e cada Administrador recebe um único e-mail

#### Scenario: Nova queda depois da reconexão
- **WHEN** o número volta a conectar e cai de novo
- **THEN** os Administradores são avisados outra vez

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
