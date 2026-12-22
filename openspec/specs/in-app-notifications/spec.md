# Spec: Notificações Visuais no Sistema (in-app-notifications)

Indicador visual de notificações não lidas com contador e listagem de atualizações pendentes, permitindo que o usuário veja rapidamente o que mudou desde seu último acesso.

## Purpose
TBD

## Requirements

### Requirement: Indicador visual de notificações não lidas
O sistema SHALL exibir um ícone de notificações (sino) no header da aplicação com um badge numérico indicando a quantidade de notificações não lidas do usuário logado.

#### Scenario: Badge exibe contagem de notificações pendentes
- **WHEN** um usuário não logado no sistema teve 3 atualizações em seus chamados e realiza login
- **THEN** o ícone de sino no header exibe o número "3"

#### Scenario: Badge oculto quando não há notificações
- **WHEN** o usuário não tem notificações não lidas
- **THEN** o badge numérico não é exibido

### Requirement: Listagem de notificações pendentes
Ao clicar no ícone de notificações, o sistema SHALL exibir um dropdown com a lista de notificações não lidas, ordenadas da mais recente para a mais antiga. Cada item DEVE conter: tipo de evento (ícone + texto descritivo), número do chamado e tempo decorrido.

#### Scenario: Dropdown lista notificações
- **WHEN** o usuário clica no ícone de notificações com 3 pendências
- **THEN** um dropdown exibe as 3 notificações, cada uma com descrição como "Chamado #150 foi assumido por João", número do chamado clicável e indicador de "há 10 minutos"

### Requirement: Link direto para o chamado
Cada notificação na lista DEVE conter um link que direciona o usuário diretamente para a tela de detalhes do chamado correspondente.

#### Scenario: Usuário clica na notificação
- **WHEN** o usuário clica em uma notificação "Chamado #150 foi resolvido"
- **THEN** o sistema redireciona para `/chamados/150`, a notificação é marcada como lida e o badge é atualizado

### Requirement: Marcar notificação como lida
O sistema SHALL permitir que o usuário marque notificações como lidas individualmente (ao clicar) ou em lote ("Marcar todas como lidas"). Ao marcar como lida, o contador do badge DEVE ser decrementado.

#### Scenario: Marcar todas como lidas
- **WHEN** o usuário clica em "Marcar todas como lidas" no dropdown de notificações
- **THEN** todas as notificações são marcadas como lidas e o badge desaparece

#### Scenario: Marcar individualmente ao clicar
- **WHEN** o usuário clica em uma notificação específica
- **THEN** essa notificação é marcada como lida e o badge decrementa em 1

### Requirement: Persistência das notificações
O sistema SHALL armazenar notificações no banco de dados, garantindo que sobrevivam a reinicializações do servidor (Cloud Run min-instances=0) e sejam associadas permanentemente ao usuário.

#### Scenario: Notificações persistem entre sessões
- **WHEN** um usuário fecha o navegador e retorna depois
- **THEN** as notificações não lidas ainda estão disponíveis e o badge reflete a contagem correta

### Requirement: Tipos de notificação visual
O sistema SHALL gerar notificações visuais para os mesmos eventos que disparam e-mails: chamado assumido, chamado em **Pendente**, chamado resolvido, fechamento administrativo, chamado reaberto, nova mensagem (em chamado Pendente ou normal) e reatribuição.

O texto apresentado ao usuário SHALL referir-se ao status como "Pendente". O identificador interno do tipo de notificação NÃO DEVE ser alterado, de modo que as notificações já gravadas continuem sendo apresentadas com rótulo e ícone corretos.

#### Scenario: Notificação visual espelha evento de e-mail
- **WHEN** um Técnico assume um chamado
- **THEN** além do e-mail, o Solicitante vê o badge de notificação incrementado com o evento "Chamado #XXX foi assumido por [Técnico]"

#### Scenario: Notificação de pendência menciona o novo rótulo
- **WHEN** um Técnico coloca um chamado em "Pendente"
- **THEN** o Solicitante recebe uma notificação visual que se refere ao chamado como Pendente

#### Scenario: Notificações anteriores seguem legíveis
- **WHEN** um usuário abre notificações geradas antes desta mudança para chamados colocados em pendência
- **THEN** elas continuam a ser exibidas com ícone e rótulo próprios, sem cair no tratamento de tipo desconhecido

### Requirement: Notificação ao Técnico quando a localidade é corrigida
O sistema SHALL notificar o Técnico atribuído a um chamado quando a localidade desse chamado for corrigida por outra pessoa. A notificação SHALL identificar o chamado, informar a localidade anterior e a nova, e permitir o acesso direto ao chamado.

Quando não houver Técnico atribuído, ou quando a correção partir do próprio Técnico atribuído, nenhuma notificação SHALL ser gerada. O Solicitante NÃO DEVE ser notificado de correções de localidade.

A geração da notificação SHALL seguir a tolerância a falhas já estabelecida: uma falha ao notificar não impede nem desfaz a correção.

#### Scenario: Técnico avisado de mudança de local
- **WHEN** o Solicitante ou um Gestor corrige a localidade de um chamado que já possui Técnico atribuído
- **THEN** o Técnico recebe uma notificação informando o chamado, a localidade anterior e a nova

#### Scenario: Correção feita pelo próprio Técnico
- **WHEN** o Técnico atribuído corrige a localidade do chamado
- **THEN** nenhuma notificação é gerada para ele

#### Scenario: Chamado sem Técnico atribuído
- **WHEN** a localidade de um chamado ainda não atribuído é corrigida
- **THEN** nenhuma notificação de correção é gerada

#### Scenario: Acesso direto pela notificação
- **WHEN** o Técnico aciona a notificação de correção de localidade
- **THEN** o sistema abre os detalhes do chamado correspondente

#### Scenario: Falha ao notificar não desfaz a correção
- **WHEN** a geração da notificação falha
- **THEN** a correção da localidade permanece aplicada e o erro é apenas registrado nos logs

### Requirement: Notificação in-app da transferência
Ao transferir um chamado, o sistema SHALL notificar o Solicitante, o Técnico anterior, se houver, e os Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência de destino. Quem transferiu NÃO DEVE ser notificado, e ninguém DEVE receber mais de um aviso da mesma transferência. Uma falha ao notificar NÃO DEVE desfazer a transferência.

#### Scenario: Equipe do destino é avisada
- **WHEN** um chamado chega por transferência a "Manutenção" da "Unidade B"
- **THEN** os Técnicos e Gestores ativos de "Manutenção" da "Unidade B" recebem o aviso com a origem do chamado
- **AND** as demais áreas e Unidades não recebem

#### Scenario: Técnico transfere o próprio chamado
- **WHEN** o Técnico responsável transfere o chamado
- **THEN** ele não recebe notificação, e o Solicitante recebe

### Requirement: Notificação in-app de novo chamado
Ao abrir um chamado, o sistema SHALL notificar os Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência do chamado, exceto quem o abriu. Uma falha ao notificar NÃO DEVE impedir a abertura.

#### Scenario: Equipe é avisada da abertura
- **WHEN** um chamado de "Manutenção" é aberto na "Unidade A"
- **THEN** os Técnicos e Gestores ativos de "Manutenção" da "Unidade A" recebem a notificação, com acesso direto ao chamado

#### Scenario: Técnico abre para a própria área
- **WHEN** um Técnico abre um chamado para a sua própria área
- **THEN** os colegas são notificados e ele não
