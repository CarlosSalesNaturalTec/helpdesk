# Spec: Métricas e Gráficos de Relatórios (reports-metrics)

## Purpose
Indicadores gerenciais calculados e gráficos de distribuição para análise de desempenho da operação de suporte, com visões local e global.

## Requirements

### Requirement: Cards-resumo para Admin
O sistema SHALL exibir os mesmos quatro cards-resumo para o Administrador do Sistema de forma consolidada (todo o Instituto) e disponibilizar filtro de Unidade para recalcular os indicadores para uma Unidade específica.

#### Scenario: Admin vê métricas consolidadas
- **WHEN** o Admin acessa a tela de Relatórios sem selecionar Unidade
- **THEN** os quatro cards exibem valores calculados com dados de todas as Unidades

#### Scenario: Admin filtra por Unidade
- **WHEN** o Admin seleciona uma Unidade específica no filtro
- **THEN** os quatro cards são recalculados instantaneamente para refletir apenas a Unidade selecionada

### Requirement: Gráfico de distribuição local
O sistema SHALL exibir um gráfico de distribuição (barras ou pizza) para Diretores e Gestores com dimensões selecionáveis: Status, Prioridade, Categoria e Satisfação. O gráfico DEVE exibir a contagem de chamados da Unidade agrupada pela dimensão selecionada.

#### Scenario: Distribuição por Categoria
- **WHEN** um Gestor seleciona a dimensão "Categoria" no filtro de distribuição
- **THEN** o gráfico exibe barras com a contagem de chamados agrupados por Hardware, Software, Rede, E-mail, Impressora, Acesso/Senha, Sistema Interno, Outro

#### Scenario: Distribuição por Status
- **WHEN** um Diretor seleciona "Status" como dimensão
- **THEN** o gráfico exibe a contagem de chamados agrupados por Aberto, Em Andamento, Pendente, Resolvido, Fechado, Reaberto, usando os mesmos rótulos exibidos no restante do sistema — nunca os identificadores internos do status

### Requirement: Gráfico comparativo entre Unidades para Admin
O sistema SHALL disponibilizar a dimensão "Unidade" no gráfico de distribuição para o Administrador do Sistema, exibindo um gráfico de barras comparando totais de chamados, tipos de chamado e satisfação média entre as Unidades cadastradas.

#### Scenario: Admin compara Unidades
- **WHEN** o Admin seleciona a dimensão "Unidade"
- **THEN** o sistema gera um gráfico de barras com uma barra por Unidade, permitindo comparar volumetria entre elas

### Requirement: Filtro de período
O sistema SHALL permitir filtrar os dados dos relatórios por período: últimos 30 dias, 60 dias, 90 dias ou período customizado (data inicial e final). Todos os cards e gráficos DEVEM se atualizar conforme o período selecionado.

#### Scenario: Período de 90 dias
- **WHEN** o usuário seleciona "Últimos 90 dias" no filtro de período
- **THEN** todos os cards-resumo e gráficos são recalculados considerando apenas os chamados dos últimos 90 dias

### Requirement: Métricas de relatório escopadas por Tipo de Ocorrência
O sistema SHALL restringir as métricas de relatório — cards e distribuição por dimensão — ao Tipo de Ocorrência do usuário quando este for um Gestor. Diretor SHALL receber métricas de todos os Tipos de Ocorrência da sua Unidade, **podendo opcionalmente estreitá-las a um Tipo de Ocorrência específico**. Administrador SHALL receber métricas globais, com filtro opcional.

O filtro por Tipo de Ocorrência SHALL estar disponível na tela de Relatórios para Administrador e Diretor. Para o Gestor o filtro NÃO DEVE ser oferecido, por ser inerte: sua área já é fixada pelo escopo.

Filtrar NUNCA amplia o alcance de um papel — para o Diretor é estreitamento do que ele já enxerga dentro da sua Unidade.

#### Scenario: Métricas do Gestor cobrem apenas a sua área
- **WHEN** um Gestor de "Manutenção" da "Unidade A" consulta `GET /api/reports/metrics`
- **THEN** os cards (total, resolvidos, TMA, satisfação) consideram apenas chamados de "Manutenção" da "Unidade A"

#### Scenario: Distribuição por dimensão respeita a área
- **WHEN** um Gestor de "Manutenção" consulta a distribuição por qualquer `dimensao`
- **THEN** apenas chamados do seu Tipo de Ocorrência compõem a distribuição

#### Scenario: PDF herda o escopo das métricas
- **WHEN** um Gestor de "Manutenção" gera o relatório em PDF
- **THEN** os valores impressos correspondem ao mesmo conjunto restrito exibido na tela

#### Scenario: Diretor não é afetado pelo novo escopo
- **WHEN** um Diretor da "Unidade A" consulta as métricas sem informar Tipo de Ocorrência
- **THEN** o resultado abrange todos os Tipos de Ocorrência da "Unidade A", como antes desta mudança

#### Scenario: Diretor estreita as métricas a um Tipo de Ocorrência
- **WHEN** um Diretor da "Unidade A" seleciona o Tipo de Ocorrência "Tecnologia" na tela de Relatórios
- **THEN** cards e distribuição passam a considerar apenas chamados de "Tecnologia" da "Unidade A"

#### Scenario: Gestor não recebe o seletor
- **WHEN** um Gestor acessa a tela de Relatórios
- **THEN** nenhum seletor de Tipo de Ocorrência é exibido

#### Scenario: Filtro não amplia o escopo do Diretor
- **WHEN** um Diretor da "Unidade A" requisita métricas informando um Tipo de Ocorrência que só existe na "Unidade B"
- **THEN** o resultado permanece restrito à "Unidade A" e nenhum dado da "Unidade B" é exposto

### Requirement: Cards-resumo de desempenho para Diretor e Gestor
O sistema SHALL exibir quatro cards-resumo numéricos na tela de Relatórios para Diretores e Gestores, contendo dados estritamente da Unidade do usuário:

- **Total de Tickets:** contagem de chamados da Unidade no período
- **Taxa de Fechamento (%):** (chamados fechados no período / total de chamados no período) × 100
- **Tempo Médio de Atendimento (horas):** média do intervalo entre abertura e primeira resolução (hora informada pelo Técnico ou, sem ela, a do registro), descontando o tempo em "Pendente"
- **Satisfação Média:** média das notas de satisfação (1-5) dos chamados fechados no período, excluindo fechamentos administrativos (sem nota)

#### Scenario: Diretor visualiza métricas locais
- **WHEN** um Diretor da "Unidade A" acessa a tela de Relatórios
- **THEN** os quatro cards exibem valores calculados exclusivamente com dados da "Unidade A"

#### Scenario: TMA desconta tempo Pendente
- **WHEN** um chamado ficou 2h em "Pendente" e o tempo total até resolução foi 10h
- **THEN** o TMA considera 8h para esse chamado (10h - 2h)

#### Scenario: TMA não é reiniciado por mensagem do Solicitante
- **WHEN** um chamado permanece 5 dias em "Pendente" e o Solicitante envia mensagens nesse intervalo
- **THEN** os 5 dias seguem integralmente descontados do TMA, porque o chamado não saiu de "Pendente"

#### Scenario: Satisfação Média exclui fechamentos administrativos
- **WHEN** 3 chamados foram fechados no período (2 pelo Solicitante com notas 4 e 5; 1 por Gestor sem nota)
- **THEN** a Satisfação Média é 4,5 (média de 4 e 5, excluindo o fechamento administrativo)

#### Scenario: TMA usa a hora de resolução informada
- **WHEN** um chamado aberto às 08:00, sem pendência, foi resolvido com hora informada 10:00 e registro às 15:00
- **THEN** o TMA considera 2h para esse chamado

#### Scenario: TMA de chamado resolvido antes do campo
- **WHEN** um chamado foi resolvido antes da existência da Data/Hora de Resolução
- **THEN** o TMA mede até a hora do registro da primeira resolução, como antes

### Requirement: Urgência "A classificar" nos relatórios
O sistema SHALL tratar a urgência ainda não definida como a categoria "A classificar" nos relatórios: na distribuição por urgência da tela de relatórios e na coluna de urgência da lista de chamados do PDF. O sistema NÃO DEVE exibir valor vazio nem o valor interno do enum nessas superfícies.

#### Scenario: Distribuição por urgência com chamados não classificados
- **WHEN** um Gestor gera a distribuição por urgência de um período com 3 chamados ainda não classificados
- **THEN** o gráfico apresenta a categoria "A classificar" com 3 chamados, ao lado dos níveis definidos

#### Scenario: PDF com chamado não classificado
- **WHEN** o PDF de relatório lista um chamado sem urgência definida
- **THEN** a coluna de urgência desse chamado exibe "A classificar"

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
