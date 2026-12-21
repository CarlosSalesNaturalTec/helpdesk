## Why

Item MEL-03 da RFC do Instituto SETES (11/11/2026): hoje a data de resolução de um chamado é o
instante do clique em "Resolver". Muitos técnicos concluem o serviço em campo e só registram a
resolução horas depois, de volta à mesa. O Tempo Médio de Atendimento e, mais adiante, os
relatórios de SLA (E6) medem então a demora do registro, não a do atendimento.

O pedido do cliente: um campo editável "Data/Hora de Resolução" na tela de conclusão, com a hora
atual como padrão, onde o técnico informa quando o serviço realmente terminou.

## What Changes

- **Campo no modal "Resolver Chamado"**: "Data/Hora de Resolução", preenchido com a hora atual.
  O técnico pode recuar o valor até o instante em que o chamado entrou em atendimento.
- **Validação no servidor**: a resolução não pode ficar no futuro nem antes do início do atendimento
  atual (atribuição ou retomada). A mensagem de erro informa o limite em data e hora.
- **Gravação**: o chamado passa a ter a coluna `resolvidoEm`. O histórico da resolução guarda as duas
  horas: a informada e a do registro. A reabertura limpa a coluna. Uma migração preenche os chamados
  já resolvidos a partir do histórico.
- **Relatórios**: o TMA passa a usar a hora informada. Chamados antigos, sem hora informada, continuam
  pela hora do registro, como hoje.
- **Detalhe do chamado**: exibe "Resolvido em". Quando as duas horas diferem, a linha do tempo mostra
  "Atendimento concluído às 10:40 (registrado às 15:12)".
- A API continua aceitando a resolução sem o campo, valendo a hora do registro.
- Manual (`docs/manual/`) atualizado.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `ticket-workflow`: novo requisito para a data/hora real da resolução (campo, limites, histórico,
  limpeza na reabertura).
- `reports-metrics`: o TMA mede até a hora informada da primeira resolução, com o registro como
  fallback.

## Non-goals

- Alterar a hora de resolução depois de resolvido. Para corrigir, o caminho é a reabertura,
  seguida de nova resolução.
- Informar a hora real de outros eventos (início do atendimento, pendência, fechamento).
- Automatizar alertas de violação de SLA. O SLA por Tipo de Problema segue como metadado; os
  relatórios de SLA são da E6 e já nascerão lendo `resolvidoEm`.
- Mudar a tendência de 30 dias do Dashboard, que conta fechamentos, não resoluções.
- Exibir a hora de resolução na listagem ou no PDF. Isso fica para a revisão dos relatórios (E6).

## Impact

- **Banco**: coluna anulável `Ticket.resolvidoEm`. A migração é aditiva e preenche os chamados
  resolvidos ou fechados com a última resolução registrada no histórico.
- **shared**: `ticketStatusSchema` ganha `resolvidoEm` opcional (data ISO).
- **Backend**: `PATCH /api/tickets/:id/status` (validação e gravação), `PATCH /:id/reopen` (limpeza),
  detalhe do chamado (campo novo), `computeCards()` em `reports.ts` (TMA).
- **Frontend**: modal de resolução, cabeçalho e linha do tempo em `DetalhesChamado.tsx`.
- **Documentação**: manual (técnico, fluxo do chamado, relatórios) e `CLAUDE.md`.
