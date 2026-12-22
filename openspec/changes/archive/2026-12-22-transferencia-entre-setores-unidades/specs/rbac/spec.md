## ADDED Requirements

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
