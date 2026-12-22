## Why

Item MEL-04 da RFC do Instituto SETES (11/11/2026): um chamado aberto no Tipo de Ocorrência errado,
ou que precisa ser atendido por outra Unidade, não tem para onde ir. A reatribuição só alcança
pessoas da mesma Unidade e área, e a saída hoje é encerrar o chamado e pedir que o Solicitante abra
outro.

Decisões do cliente (21/12/2026): transferem o Gestor, o Diretor, o Admin e também o Técnico, para
qualquer setor e qualquer Unidade; o chamado entra na fila do destino.

## What Changes

- **Ação "Transferir Chamado"** na tela do chamado: Unidade, Tipo de Ocorrência e Tipo de Problema de
  destino, com uma observação opcional.
- **O chamado passa a pertencer ao destino**: volta a **Aberto**, sem técnico, na fila de lá. A origem
  deixa de vê-lo; quem o abriu continua acompanhando. A tela avisa isso antes de confirmar.
- **Quem transfere**: Gestor, Diretor e Admin no seu escopo; o Técnico, os chamados que atende e os
  que ainda poderia assumir. Chamados Resolvidos ou Fechados não são transferidos.
- **Destino sem equipe**: a tela avisa quando nenhum Técnico ou Gestor ativo atende a combinação.
- **Histórico**: a transferência entra na linha do tempo com origem, destino, autor e observação.
- **Local**: o ambiente físico não muda com a transferência. Num chamado que foi para outra Unidade, a
  tela informa em qual Unidade fica o local.
- **Notificações**: Solicitante e Técnico anterior (in-app e e-mail); equipe do destino (in-app).
- Manual (`docs/manual/`) atualizado.

## Capabilities

### New Capabilities

- `ticket-transfer`: transferência de chamado entre Tipos de Ocorrência e Unidades.

### Modified Capabilities

- `rbac`: o isolamento acompanha a Unidade e a área atuais do chamado.
- `location-management`: o cadastro de Locais considera a Unidade onde o local fica.
- `in-app-notifications` e `email-notifications`: avisos da transferência.

## Non-goals

- Transferir direto para uma pessoa do destino: o cliente escolheu a fila.
- Aceite ou recusa pelo destino. Quem recebe por engano transfere de volta.
- Dar à origem acesso de leitura depois da transferência.
- Restringir destinos a uma lista de Unidades parceiras.
- Avisar a equipe por e-mail ou WhatsApp sobre chamados novos na fila: é a E7.
- Mudar a reatribuição, que segue restrita à mesma Unidade e área.
- Repartir métricas entre origem e destino: o chamado conta inteiro para onde está.

## Impact

- **Banco**: coluna anulável `Ticket.localUnidadeId`. Migração aditiva, sem carga.
- **shared**: `transferTicketSchema` e a lista de status transferíveis.
- **Backend**: `PATCH /api/tickets/:id/transfer`, `GET /api/tickets/:id/transfer-destinos`, `rbac.ts`,
  `lib/local.ts`, `locais.ts`, notificações e e-mail.
- **Frontend**: modal de transferência, detalhe e linha do tempo do chamado, aviso na listagem.
- **Documentação**: manual e `CLAUDE.md`.
