## MODIFIED Requirements

### Requirement: Retorno de dados relacionais nas queries de chamado
A API de chamados SHALL retornar os objetos completos relacionados ao `Sector` e `ProblemType` quando listar ou consultar um chamado específico, permitindo a exibição de dados ricos (como o nome do Setor e do Tipo de Problema) no frontend sem necessidade de queries adicionais. A API SHALL também retornar, na listagem, a quantidade de anexos (`anexosCount`) e, nos detalhes, a lista `anexos` com origem, URL, metadados e autor de cada arquivo.

#### Scenario: Detalhes do chamado retorna dados de Setor e Tipo
- **WHEN** o frontend consulta os detalhes de um chamado via `GET /api/tickets/:id`
- **THEN** o payload de resposta inclui os objetos `sector` (com `id` e `nome`) e `problemType` (com `id` e `nome`)

#### Scenario: Listagem de chamados retorna dados de Setor
- **WHEN** o frontend consulta a lista de chamados via `GET /api/tickets`
- **THEN** cada ticket no array de resposta inclui o objeto `sector` e `problemType` para exibição em colunas ou cards

#### Scenario: Listagem retorna dados de anexo
- **WHEN** o frontend consulta a lista de chamados via `GET /api/tickets`
- **THEN** cada ticket no array inclui `anexosCount` (0 se sem anexo) para exibição na coluna de anexo

#### Scenario: Detalhes retorna dados de anexo
- **WHEN** o frontend consulta os detalhes de um chamado via `GET /api/tickets/:id`
- **THEN** o payload inclui a lista `anexos`, separável por origem (abertura e conclusão), para exibição nas seções "Anexos" e "Comprovação"

### Requirement: Acesso a chamado individual respeita o escopo de área
O sistema SHALL negar a um Gestor ou Técnico o acesso a um chamado de outro Tipo de Ocorrência, mesmo dentro da sua própria Unidade, em todas as rotas que operam sobre um chamado específico — detalhe, histórico, mensagens, transições de status e operações de anexo.

A única exceção é a autoria: quem abriu o chamado SHALL acessá-lo mesmo fora do seu escopo, com os direitos de quem abriu (ver, acompanhar o histórico, trocar mensagens, corrigir o local, acrescentar e remover os próprios anexos de abertura, fechar com avaliação e reabrir). As ações de atendimento (assumir, alterar status, reatribuir, fechar sem avaliação, classificar a urgência e anexar comprovação) continuam exigindo o escopo do papel.

#### Scenario: Gestor tenta ler o histórico de um chamado de outra área
- **WHEN** um Gestor de "Limpeza" requisita `GET /api/tickets/:id/history` de um chamado de "Tecnologia" da sua Unidade
- **THEN** o sistema retorna HTTP 404

#### Scenario: Gestor tenta postar mensagem em chamado de outra área
- **WHEN** um Gestor de "Limpeza" requisita `POST /api/tickets/:id/messages` em um chamado de "Tecnologia"
- **THEN** o sistema retorna HTTP 404 e nenhuma mensagem é registrada

#### Scenario: Gestor tenta substituir o anexo de um chamado de outra área
- **WHEN** um Gestor de "Limpeza" requisita `POST /api/tickets/:id/anexos` ou `DELETE /api/tickets/:id/anexos/:anexoId` em um chamado de "Tecnologia"
- **THEN** o sistema retorna HTTP 404 e nenhum arquivo é enviado ao Cloud Storage

#### Scenario: Técnico acompanha o chamado que abriu em outra área
- **WHEN** um Técnico de "Tecnologia" que abriu um chamado de "Manutenção" requisita o detalhe, o histórico ou envia uma mensagem nesse chamado
- **THEN** o sistema atende normalmente

#### Scenario: Autor fora do escopo não executa ação de atendimento
- **WHEN** esse mesmo Técnico tenta assumir o chamado, alterar o seu status ou classificar a urgência
- **THEN** o sistema recusa a ação e o chamado não muda
