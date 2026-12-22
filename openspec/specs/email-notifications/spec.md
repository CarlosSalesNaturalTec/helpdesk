# Spec: Notificações por E-mail (email-notifications)

Disparo automático de e-mails transacionais em eventos do ciclo de vida do ticket, utilizando serviço próprio e independente de infraestrutura corporativa.

## Purpose
TBD

## Requirements

### Requirement: E-mail ao assumir chamado
O sistema SHALL enviar e-mail ao Solicitante quando um Técnico assumir seu chamado. O e-mail DEVE conter o número do chamado, nome do Técnico e link para acesso.

#### Scenario: Solicitante recebe e-mail de atribuição
- **WHEN** um Técnico assume um chamado do Solicitante "Maria Silva"
- **THEN** Maria recebe um e-mail com assunto "Chamado #XXX foi assumido" informando o nome do Técnico responsável

### Requirement: E-mail ao resolver chamado
O sistema SHALL enviar e-mail ao Solicitante quando seu chamado for resolvido, com link para acessar, verificar a solução e fechar o chamado.

#### Scenario: Solicitante recebe e-mail de resolução
- **WHEN** um chamado transita para "Resolvido"
- **THEN** o Solicitante recebe e-mail informando que o chamado foi resolvido, com link para acessar e confirmar o fechamento

### Requirement: E-mail no fechamento administrativo
O sistema SHALL enviar e-mail ao Solicitante quando um Gestor de TI ou Diretor realizar o fechamento administrativo do chamado.

#### Scenario: Solicitante recebe e-mail de encerramento
- **WHEN** um Gestor de TI fecha administrativamente um chamado "Resolvido"
- **THEN** o Solicitante recebe e-mail informando o encerramento do chamado, sem exigência de avaliação

### Requirement: E-mail ao reabrir chamado
O sistema SHALL notificar o Técnico responsável (ou, se não houver, a fila de Técnicos da Unidade) quando um chamado fechado for reaberto.

#### Scenario: Técnico recebe e-mail de reabertura
- **WHEN** um Solicitante reabre um chamado "Fechado"
- **THEN** o Técnico que estava responsável recebe e-mail informando a reabertura com o motivo registrado

### Requirement: E-mail na reatribuição
O sistema SHALL notificar o novo Técnico responsável e o Solicitante quando um Gestor ou Diretor reatribuir um chamado.

#### Scenario: Novo Técnico e Solicitante recebem e-mail de reatribuição
- **WHEN** um Gestor de TI reatribui um chamado do Técnico "João" para o Técnico "Pedro"
- **THEN** Pedro recebe e-mail informando a atribuição e o Solicitante recebe e-mail informando a mudança de Técnico responsável

### Requirement: Independência do serviço de e-mail
O sistema SHALL utilizar serviço próprio de disparo de e-mail (SendGrid ou Resend), sem dependência de servidor de e-mail corporativo. Falhas no envio de e-mail NÃO DEVEM bloquear a ação principal nem impedir o registro da notificação visual correspondente.

#### Scenario: Falha no envio de e-mail não bloqueia ação
- **WHEN** uma transição de status ocorre mas o serviço de e-mail está indisponível
- **THEN** a transição é concluída normalmente, a notificação visual é registrada, e o erro de e-mail é logado para diagnóstico

### Requirement: E-mail ao corrigir a localidade do chamado
O sistema SHALL enviar um e-mail ao Técnico atribuído quando a localidade do chamado for corrigida por outra pessoa. A mensagem SHALL identificar o chamado pelo número e pelo título, informar a localidade anterior e a nova, e conter um link direto para o chamado.

Nenhum e-mail SHALL ser enviado quando não houver Técnico atribuído ou quando a correção partir do próprio Técnico atribuído.

O envio SHALL seguir a independência já estabelecida do serviço de e-mail: uma falha ou indisponibilidade no envio não impede nem desfaz a correção da localidade.

#### Scenario: E-mail de correção de localidade
- **WHEN** a localidade de um chamado com Técnico atribuído é corrigida por outra pessoa
- **THEN** o Técnico recebe um e-mail com o número e o título do chamado, a localidade anterior, a nova e o link direto para o chamado

#### Scenario: Correção pelo próprio Técnico não dispara e-mail
- **WHEN** o Técnico atribuído corrige a localidade
- **THEN** nenhum e-mail de correção é enviado

#### Scenario: Falha de envio não afeta a correção
- **WHEN** o serviço de e-mail está indisponível no momento da correção
- **THEN** a localidade permanece corrigida, a notificação em aplicação segue registrada e a falha de envio é apenas registrada nos logs

### Requirement: E-mail ao colocar chamado em Pendente
O sistema SHALL enviar e-mail ao Solicitante quando um chamado for colocado em "Pendente", incluindo a Razão da Pendência registrada pelo Técnico.

O e-mail SHALL referir-se ao status como "Pendente" no assunto e no corpo, e NÃO DEVE prometer que uma resposta do Solicitante retomará o atendimento.

#### Scenario: Solicitante recebe e-mail de Pendente
- **WHEN** um Técnico altera o status para "Pendente" e informa a razão "Aguardando material"
- **THEN** o Solicitante recebe e-mail informando que o chamado está Pendente, com a razão registrada e link para acompanhar o chamado

#### Scenario: E-mail não promete retomada automática
- **WHEN** o e-mail de pendência é composto
- **THEN** seu corpo não afirma que responder no sistema fará o chamado voltar a "Em Andamento"

### Requirement: E-mail quando Solicitante responde em chamado Pendente
O sistema SHALL notificar o Técnico responsável quando o Solicitante enviar uma mensagem em um chamado com status "Pendente".

O e-mail SHALL informar que o chamado permanece Pendente e que a retomada do atendimento depende de ação do Técnico — NÃO DEVE afirmar que o status foi alterado automaticamente.

#### Scenario: Técnico recebe e-mail de resposta
- **WHEN** um Solicitante envia uma mensagem em um chamado "Pendente"
- **THEN** o Técnico responsável recebe e-mail com o conteúdo da mensagem, informando que o chamado segue Pendente até que ele retome o atendimento

#### Scenario: Aviso preservado após a remoção da transição automática
- **WHEN** o Solicitante responde em um chamado "Pendente" e o status não é alterado
- **THEN** o Técnico ainda assim é avisado por e-mail, de modo que a resposta não passe desapercebida

### Requirement: E-mail na transferência
Ao transferir um chamado, o sistema SHALL enviar e-mail ao Solicitante, com o destino e o link do chamado, e ao Técnico anterior, quando não for ele quem transferiu, informando que o chamado saiu da sua responsabilidade, sem link. Uma falha no envio NÃO DEVE desfazer a transferência.

#### Scenario: Solicitante recebe o destino
- **WHEN** um Gestor transfere um chamado para "Manutenção" da "Unidade B"
- **THEN** o Solicitante recebe um e-mail com o novo Tipo de Ocorrência e a nova Unidade

#### Scenario: Técnico anterior é avisado
- **WHEN** um Gestor transfere um chamado atribuído ao Técnico "João"
- **THEN** "João" recebe um e-mail informando que o chamado foi transferido e não está mais sob sua responsabilidade

### Requirement: E-mail de novo chamado na fila
Quando um chamado é aberto, ou chega por transferência, o sistema SHALL enviar e-mail aos Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência do chamado, exceto a quem abriu ou transferiu. O e-mail SHALL trazer número, tipos, local, urgência e link, e NÃO DEVE trazer a descrição.

#### Scenario: Equipe recebe e-mail na abertura
- **WHEN** um chamado de "Tecnologia" é aberto na "Unidade A"
- **THEN** cada Técnico e Gestor ativo de "Tecnologia" da "Unidade A" recebe um e-mail com o link do chamado

#### Scenario: Equipe do destino recebe e-mail na transferência
- **WHEN** um chamado é transferido para "Manutenção" da "Unidade B"
- **THEN** a equipe de lá recebe um e-mail que informa a origem do chamado
