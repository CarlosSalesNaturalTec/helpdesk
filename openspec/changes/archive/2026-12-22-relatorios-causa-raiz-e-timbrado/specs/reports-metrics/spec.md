## ADDED Requirements

### Requirement: Análise de causa-raiz na tela de Relatórios
O sistema SHALL apresentar na tela de Relatórios, a Gestor, Diretor e Administrador, uma seção de causa-raiz com: o ranking dos **Locais** com mais chamados, o ranking dos **Solicitantes**, o ranking das **Funções** e a matriz **Local × Tipo de Problema**.

A seção SHALL usar os mesmos filtros e o mesmo escopo por papel dos cards-resumo. A análise NÃO DEVE integrar o PDF.

#### Scenario: Gestor vê só a sua área
- **WHEN** um Gestor de "Manutenção" da "Unidade A" consulta a causa-raiz, ainda que informe outra Unidade ou outro Tipo de Ocorrência na requisição
- **THEN** rankings e matriz consideram apenas chamados de "Manutenção" da "Unidade A"

#### Scenario: Diretor estreita a um Tipo de Ocorrência
- **WHEN** um Diretor seleciona um Tipo de Ocorrência
- **THEN** rankings e matriz são recalculados só com os chamados desse Tipo na sua Unidade

#### Scenario: Técnico e Solicitante não têm acesso
- **WHEN** um Técnico ou um Solicitante requisita a causa-raiz
- **THEN** o sistema recusa com 403

#### Scenario: Período sem chamados
- **WHEN** nenhum chamado atende aos filtros
- **THEN** a seção informa que não há dados, sem erro

### Requirement: Agrupamento dos Locais na causa-raiz
O sistema SHALL agrupar os chamados pelo lugar físico: a Unidade onde o local fica e o nome do local, sem diferença entre maiúsculas e minúsculas. Para local do cadastro, SHALL valer o nome atual. Locais informados como "Outro" SHALL participar do ranking, identificados como não cadastrados.

A Unidade do local SHALL ser exibida quando diferir da Unidade considerada no filtro.

#### Scenario: Mesmo nome em Unidades diferentes
- **WHEN** o Administrador consulta todas as Unidades e há chamados em "Recepção" de duas delas
- **THEN** o ranking apresenta duas linhas, cada uma com a sua Unidade

#### Scenario: Local renomeado
- **WHEN** um local do cadastro é renomeado depois de receber chamados
- **THEN** os chamados anteriores e os novos contam na mesma linha, com o nome atual

#### Scenario: Local fora do cadastro
- **WHEN** há chamados com os locais "Copa nova" e "copa nova", informados como "Outro"
- **THEN** eles contam numa única linha, marcada como não cadastrada

#### Scenario: Chamado transferido para outra Unidade
- **WHEN** um chamado da "Recepção" da "Unidade A" foi transferido para a "Unidade B"
- **THEN** ele conta nos números da "Unidade B", na linha "Recepção" com a indicação "Unidade A"

### Requirement: Rankings de Solicitantes e de Funções
O ranking de Solicitantes SHALL agrupar por pessoa, e não por nome, e exibir a função de cada uma. O ranking de Funções SHALL usar a função atual do cadastro de quem abriu o chamado, sem diferença entre maiúsculas e minúsculas, e informar quantas pessoas distintas abriram chamados.

#### Scenario: Homônimos
- **WHEN** duas pessoas de mesmo nome abriram chamados no período
- **THEN** o ranking apresenta uma linha para cada uma

#### Scenario: Função com várias pessoas
- **WHEN** 3 pessoas com a função "Enfermeiro" abriram 12 chamados no período
- **THEN** a linha "Enfermeiro" exibe 12 chamados e 3 pessoas

### Requirement: Totais explícitos na causa-raiz
Cada ranking SHALL exibir no máximo os 10 primeiros itens e informar o total de itens quando houver mais. O sistema SHALL informar quantos chamados ficaram fora de um ranking por não terem local ou por o autor não ter função cadastrada.

A matriz SHALL conter no máximo 10 locais e 8 Tipos de Problema, com os demais tipos somados em uma coluna "Outros tipos", de modo que a soma de cada linha seja igual ao total do local.

#### Scenario: Chamados sem local
- **WHEN** 4 chamados do período não têm local registrado
- **THEN** a seção informa que 4 chamados sem local não entram no ranking

#### Scenario: Linha da matriz fecha com o ranking
- **WHEN** um local tem chamados de 11 Tipos de Problema
- **THEN** a soma das células da sua linha, incluída "Outros tipos", é igual ao total do local no ranking

#### Scenario: Leitura sem depender da cor
- **WHEN** a matriz é exibida
- **THEN** cada célula com chamados mostra o número, além da intensidade da cor
