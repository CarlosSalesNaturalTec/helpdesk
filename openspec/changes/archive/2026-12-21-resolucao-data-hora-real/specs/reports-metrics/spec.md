## MODIFIED Requirements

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
