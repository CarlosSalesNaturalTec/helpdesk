## MODIFIED Requirements

### Requirement: Correção da localidade do chamado
O sistema SHALL permitir corrigir a localidade de um chamado já aberto através de `PATCH /api/tickets/:id/local`, enquanto o chamado não estiver Fechado.

Podem corrigir: o Solicitante dono do chamado, o Técnico atribuído a ele, o Gestor e o Diretor dentro do seu escopo de Unidade e Tipo de Ocorrência, e o Administrador. Quando o chamado estiver fora do escopo de visão do solicitante da operação, o sistema SHALL responder **HTTP 404**, sem revelar a existência do chamado. Quando o chamado estiver dentro do escopo de visão mas o usuário não tiver direito de corrigi-lo, o sistema SHALL responder **HTTP 403** — devolver 404 seria incoerente com um chamado que o usuário já consulta nas demais rotas.

A nova localidade SHALL ser escolhida do cadastro de Locais ou descrita como "Outro", com a mesma resolução e normalização aplicadas na abertura, tomando como referência a Unidade **do chamado**, e não a do usuário que corrige.

#### Scenario: Solicitante corrige o próprio chamado
- **WHEN** o Solicitante dono de um chamado Aberto informa uma nova localidade e confirma
- **THEN** a localidade do chamado é atualizada e a alteração passa a constar da linha do tempo

#### Scenario: Técnico atribuído corrige ao constatar divergência
- **WHEN** o Técnico atribuído a um chamado Em Andamento informa a localidade correta
- **THEN** a localidade é atualizada

#### Scenario: Técnico não atribuído é recusado com 403
- **WHEN** um Técnico da mesma Unidade e do mesmo Tipo de Ocorrência do chamado, porém não atribuído a ele, tenta corrigir a localidade
- **THEN** o sistema retorna HTTP 403 e a localidade permanece inalterada

#### Scenario: Chamado fora do escopo é recusado com 404
- **WHEN** um Técnico ou Gestor de outro Tipo de Ocorrência ou de outra Unidade tenta corrigir a localidade
- **THEN** o sistema retorna HTTP 404 e nada é alterado

#### Scenario: Gestor padroniza a grafia
- **WHEN** um Gestor corrige um chamado do seu escopo, aberto como "Outro", escolhendo o local cadastrado correspondente
- **THEN** o chamado passa a apontar para o local do cadastro, com a grafia dele

#### Scenario: Chamado fechado não aceita correção
- **WHEN** qualquer usuário tenta corrigir a localidade de um chamado Fechado
- **THEN** o sistema recusa a operação, informando que o chamado está fechado, e nada é alterado

#### Scenario: Chamado resolvido ainda aceita correção
- **WHEN** o Solicitante dono corrige a localidade de um chamado Resolvido, ainda não fechado
- **THEN** a localidade é atualizada

#### Scenario: Normalização usa a Unidade do chamado
- **WHEN** o Administrador corrige um chamado de outra Unidade
- **THEN** a lista oferecida e a resolução do texto usam os locais **daquela** Unidade, e um local de outra Unidade é recusado

### Requirement: Ação de correção do local na tela de detalhes
A tela de detalhes do chamado SHALL apresentar uma ação de edição junto à localidade, visível apenas para os usuários autorizados a corrigi-la e apenas enquanto o chamado não estiver Fechado. O campo de edição SHALL oferecer a mesma lista pesquisável da abertura, com os locais ativos da Unidade do chamado e a opção "Outro". Chamados cujo local não está vinculado ao cadastro SHALL exibir a indicação "não cadastrado". Recusas do servidor SHALL ser apresentadas junto ao campo.

#### Scenario: Ação visível para quem pode corrigir
- **WHEN** o Solicitante dono, o Técnico atribuído ou um Gestor do escopo abre os detalhes de um chamado não fechado
- **THEN** a ação de edição é apresentada junto à localidade

#### Scenario: Ação oculta para quem não pode corrigir
- **WHEN** um Técnico não atribuído do mesmo escopo abre os detalhes do chamado
- **THEN** a localidade é apresentada somente para leitura, sem ação de edição

#### Scenario: Ação oculta em chamado fechado
- **WHEN** o Solicitante dono abre os detalhes de um chamado Fechado
- **THEN** nenhuma ação de edição da localidade é apresentada

#### Scenario: Recusa do servidor é apresentada no campo
- **WHEN** a correção é recusada pelo servidor
- **THEN** a mensagem é apresentada junto ao campo e a localidade exibida permanece a anterior

#### Scenario: Local "Outro" é sinalizado
- **WHEN** a gestão abre os detalhes de um chamado aberto como "Outro"
- **THEN** o local aparece com a indicação "não cadastrado"
