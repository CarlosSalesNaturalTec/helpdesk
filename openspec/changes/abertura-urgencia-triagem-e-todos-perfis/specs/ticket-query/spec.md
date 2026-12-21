## MODIFIED Requirements

### Requirement: Acesso a chamado individual respeita o escopo de área
O sistema SHALL negar a um Gestor ou Técnico o acesso a um chamado de outro Tipo de Ocorrência, mesmo dentro da sua própria Unidade, em todas as rotas que operam sobre um chamado específico — detalhe, histórico, mensagens, transições de status e operações de anexo.

A única exceção é a autoria: quem abriu o chamado SHALL acessá-lo mesmo fora do seu escopo, com os direitos de quem abriu (ver, acompanhar o histórico, trocar mensagens, corrigir o local, gerenciar o anexo, fechar com avaliação e reabrir). As ações de atendimento (assumir, alterar status, reatribuir, fechar sem avaliação e classificar a urgência) continuam exigindo o escopo do papel.

#### Scenario: Gestor tenta ler o histórico de um chamado de outra área
- **WHEN** um Gestor de "Limpeza" requisita `GET /api/tickets/:id/history` de um chamado de "Tecnologia" da sua Unidade
- **THEN** o sistema retorna HTTP 404

#### Scenario: Gestor tenta postar mensagem em chamado de outra área
- **WHEN** um Gestor de "Limpeza" requisita `POST /api/tickets/:id/messages` em um chamado de "Tecnologia"
- **THEN** o sistema retorna HTTP 404 e nenhuma mensagem é registrada

#### Scenario: Gestor tenta substituir o anexo de um chamado de outra área
- **WHEN** um Gestor de "Limpeza" requisita `PATCH /api/tickets/:id/anexo` em um chamado de "Tecnologia"
- **THEN** o sistema retorna HTTP 404 e nenhum arquivo é enviado ao Cloud Storage

#### Scenario: Técnico acompanha o chamado que abriu em outra área
- **WHEN** um Técnico de "Tecnologia" que abriu um chamado de "Manutenção" requisita o detalhe, o histórico ou envia uma mensagem nesse chamado
- **THEN** o sistema atende normalmente

#### Scenario: Autor fora do escopo não executa ação de atendimento
- **WHEN** esse mesmo Técnico tenta assumir o chamado, alterar o seu status ou classificar a urgência
- **THEN** o sistema recusa a ação e o chamado não muda

### Requirement: Filtro de urgência na listagem de chamados
O sistema SHALL permitir filtrar a listagem de chamados por nível de urgência, combinável com os demais filtros por conjunção. O filtro SHALL oferecer também a opção "A classificar", que retorna os chamados ainda sem urgência definida.

#### Scenario: Urgência combinada com status
- **WHEN** um Diretor filtra por urgência "Crítica" e pelos status diferentes de "Fechado"
- **THEN** a listagem retorna apenas chamados críticos ainda não fechados

#### Scenario: Urgência disponível na barra de filtros
- **WHEN** um usuário com acesso à listagem abre a tela de Chamados
- **THEN** há um controle de filtro por urgência, e sua seleção se reflete na listagem e na contagem

#### Scenario: Filtro "A classificar"
- **WHEN** um Gestor filtra a listagem por "A classificar"
- **THEN** a listagem retorna apenas os chamados do seu escopo ainda sem urgência definida

## ADDED Requirements

### Requirement: "Meus Chamados" para todos os perfis
O sistema SHALL oferecer a Técnico, Gestor, Diretor e Administrador uma listagem "Meus Chamados", com os chamados que o próprio usuário abriu, em qualquer Tipo de Ocorrência, e com os mesmos filtros da listagem de chamados. Essa listagem NÃO DEVE incluir chamados abertos por outras pessoas, e a fila de atendimento do usuário, o dashboard e os relatórios NÃO DEVEM passar a incluir os chamados que ele abriu fora do seu escopo.

#### Scenario: Técnico vê o chamado que abriu para outra área
- **WHEN** um Técnico de "Tecnologia" que abriu um chamado de "Manutenção" acessa "Meus Chamados"
- **THEN** o chamado de "Manutenção" aparece na listagem

#### Scenario: Fila de atendimento não muda
- **WHEN** esse mesmo Técnico acessa a listagem "Chamados" (a sua fila)
- **THEN** o chamado de "Manutenção" não aparece, e a listagem segue restrita a "Tecnologia" da sua Unidade

#### Scenario: Só os chamados do próprio usuário
- **WHEN** um Gestor acessa "Meus Chamados"
- **THEN** a listagem traz apenas chamados cujo solicitante é o próprio Gestor
