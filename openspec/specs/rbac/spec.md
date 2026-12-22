# Spec: RBAC (rbac)

Controle de acesso baseado em papéis (Role-Based Access Control) com isolamento de dados entre Unidades. Define o que cada persona pode ver e fazer no sistema, com enforcement no servidor.

## Purpose
TBD

## Requirements

### Requirement: Cinco papéis com permissões distintas
O sistema SHALL implementar cinco papéis de usuário com as seguintes permissões:

- **Solicitante:** vê apenas seus próprios chamados; pode abrir, interagir e fechar seus chamados resolvidos
- **Técnico:** vê os chamados da sua Unidade E do seu Tipo de Ocorrência; pode assumir chamados abertos, alterar status (exceto Fechar), classificar a urgência dos chamados atribuídos a ele e registrar mensagens
- **Gestor:** vê e gerencia os chamados da sua Unidade E do seu Tipo de Ocorrência, incluindo reatribuição, classificação da urgência e fechamento; gerencia Solicitantes de sua Unidade e Técnicos de sua Unidade E do seu Tipo de Ocorrência
- **Diretor:** vê e gerencia todos os chamados da sua Unidade, em todos os Tipos de Ocorrência, incluindo reatribuição, classificação da urgência e fechamento; gerencia Solicitantes, Técnicos e Gestores de sua Unidade
- **Administrador do Sistema:** acesso irrestrito global; CRUD de Unidades, Tipos de Ocorrência e Usuários (inclusive Diretores e Administradores); visão consolidada de todas as Unidades

Todos os papéis SHALL poder abrir chamados e, como autores, acompanhar, fechar com avaliação e reabrir os chamados que abriram.

O papel anteriormente denominado `GESTOR_TI` SHALL passar a se chamar `GESTOR`. A especialidade do gestor NÃO É mais fixada no nome do papel: ela é determinada pelo Tipo de Ocorrência (`sectorId`) associado ao usuário.

#### Scenario: Solicitante acessa apenas seus chamados
- **WHEN** um Solicitante consulta a lista de chamados
- **THEN** o sistema retorna exclusivamente os chamados cujo `solicitanteId` corresponde ao seu ID de usuário

#### Scenario: Gestor acessa apenas chamados da sua Unidade e área
- **WHEN** um Gestor da "Unidade A" com Tipo de Ocorrência "Limpeza" consulta a lista de chamados
- **THEN** o sistema retorna apenas chamados da "Unidade A" cujo `sectorId` é "Limpeza"
- **AND** chamados de "Tecnologia" da mesma Unidade NÃO são retornados

#### Scenario: Diretor mantém visão de todas as áreas da Unidade
- **WHEN** um Diretor da "Unidade A" consulta a lista de chamados
- **THEN** o sistema retorna chamados de todos os Tipos de Ocorrência da "Unidade A"

#### Scenario: Admin acessa dados globais
- **WHEN** o Administrador do Sistema consulta qualquer recurso
- **THEN** o sistema retorna dados de todas as Unidades e Tipos de Ocorrência sem restrição

#### Scenario: Apenas o Admin gerencia Diretores e Administradores
- **WHEN** um Diretor ou Gestor tenta criar, editar ou desativar um Diretor ou Administrador
- **THEN** o sistema recusa a operação no servidor, independentemente do que a interface exibe

#### Scenario: Todos os papéis abrem chamados
- **WHEN** um Técnico, Gestor, Diretor ou Administrador acessa "Abrir Chamado"
- **THEN** o formulário é exibido e o chamado criado tem esse usuário como solicitante

### Requirement: Enforcement de permissões no servidor
O sistema SHALL aplicar as regras de autorização no backend, e NÃO apenas na interface. Nenhum usuário DEVE conseguir acessar dados fora do seu escopo via manipulação de parâmetros de requisição.

#### Scenario: Técnico tenta acessar chamado de outra Unidade via ID
- **WHEN** um Técnico da "Unidade A" faz uma requisição direta para `/api/tickets/999` onde o ticket 999 pertence a um solicitante da "Unidade B"
- **THEN** o sistema retorna HTTP 404 (recurso não encontrado), não distinguindo entre "não existe" e "você não tem permissão"

#### Scenario: Solicitante tenta acessar chamado de outro usuário
- **WHEN** um Solicitante faz uma requisição para um chamado que não é seu
- **THEN** o sistema retorna HTTP 404 como se o recurso não existisse

### Requirement: Isolamento de dados entre Unidades e áreas
O sistema SHALL garantir que Técnico, Gestor e Diretor alocados a uma Unidade não visualizem chamados, usuários ou quaisquer dados cujo contexto pertença a outra Unidade. O sistema SHALL adicionalmente garantir que Técnico e Gestor não visualizem chamados, métricas de dashboard ou métricas de relatório pertencentes a um Tipo de Ocorrência diferente do seu, e que o Gestor não visualize nem gerencie Técnicos de outro Tipo de Ocorrência. Apenas o Administrador do Sistema possui visão irrestrita; o Diretor possui visão irrestrita sobre os chamados da sua Unidade.

A única exceção é o chamado de que o próprio usuário é autor: ele o vê com os direitos de quem abriu, sem que isso amplie a sua fila, o seu dashboard ou os seus relatórios.

#### Scenario: Gestor lista usuários
- **WHEN** um Gestor de "Limpeza" da "Unidade A" consulta a lista de usuários
- **THEN** o sistema retorna apenas usuários da "Unidade A" que sejam Solicitantes ou Técnicos de "Limpeza", além do próprio Gestor

#### Scenario: Gestor de uma área tenta acessar chamado de outra área por ID
- **WHEN** um Gestor de "Limpeza" da "Unidade A" requisita `/api/tickets/999`, onde o chamado 999 pertence à "Unidade A" mas ao Tipo de Ocorrência "Tecnologia" e foi aberto por outra pessoa
- **THEN** o sistema retorna HTTP 404, não distinguindo entre "não existe" e "sem permissão"

#### Scenario: Diretor tenta editar usuário de outra Unidade
- **WHEN** um Diretor da "Unidade A" tenta editar um usuário da "Unidade B"
- **THEN** o sistema retorna HTTP 404 e a edição não é realizada

#### Scenario: Gestor acessa o chamado que abriu em outra área
- **WHEN** um Gestor de "Limpeza" requisita `/api/tickets/998`, um chamado de "Tecnologia" que ele mesmo abriu
- **THEN** o sistema retorna o chamado

### Requirement: Escopo derivado de forma centralizada
O sistema SHALL derivar a cláusula de escopo (Unidade e Tipo de Ocorrência) a partir do papel do usuário em um único ponto compartilhado, em vez de repetir a condicional em cada módulo de rota. Toda consulta que retorne chamados ou métricas agregadas SHALL aplicar essa cláusula.

#### Scenario: Novo módulo de consulta herda o escopo correto
- **WHEN** um módulo de rota que retorna dados de chamados aplica a cláusula de escopo compartilhada para um Gestor
- **THEN** a consulta resultante contém tanto o filtro de `unidadeId` quanto o de `sectorId`

### Requirement: Isolamento acompanha a transferência
O escopo de atendimento SHALL seguir a Unidade e o Tipo de Ocorrência **atuais** do chamado. Depois de uma transferência, a origem NÃO DEVE manter acesso ao chamado por detalhe, histórico, listagem, dashboard ou relatórios, e o destino SHALL tê-lo em todos eles. A única exceção continua sendo a autoria.

#### Scenario: Origem perde e destino ganha
- **WHEN** um chamado de "Tecnologia" da "Unidade A" é transferido para "Tecnologia" da "Unidade B"
- **THEN** ele sai da listagem e das métricas do Técnico, do Gestor e do Diretor da "Unidade A", que recebem HTTP 404 ao acessá-lo por ID
- **AND** passa a constar das dos da "Unidade B"

#### Scenario: Técnico anterior não mantém acesso
- **WHEN** o Técnico que atendia o chamado o transfere para outra área
- **THEN** ele recebe HTTP 404 ao acessar o detalhe, o histórico ou enviar mensagem

### Requirement: Destinos de transferência não expõem pessoas
A consulta de destinos com equipe SHALL exigir a mesma permissão da transferência e SHALL retornar apenas identificadores de Unidade e de Tipo de Ocorrência, sem nomes, contagens ou dados de usuários de outras Unidades.

#### Scenario: Consulta de destinos
- **WHEN** um Técnico abre a transferência de um chamado seu
- **THEN** a resposta contém só pares de Unidade e Tipo de Ocorrência com equipe ativa
