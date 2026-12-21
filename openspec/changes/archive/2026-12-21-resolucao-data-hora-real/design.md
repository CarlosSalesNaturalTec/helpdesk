## Context

A resolução acontece em `PATCH /api/tickets/:id/status` com `status: RESOLVIDO`. A rota grava uma
linha `MUDANCA_STATUS` `{ from, to, solucao }`, cujo `criadoEm` é hoje a única data de resolução.
O TMA (`computeCards()` em `backend/src/routes/reports.ts`) toma a **primeira** dessas linhas
(`MIN("criadoEm")`) e desconta o tempo em Pendente até ela. O Dashboard não usa resolução: a
tendência conta fechamentos. A resolução só sai de `EM_ANDAMENTO`, e a reabertura parte de
`FECHADO` para `REABERTO` e depois `EM_ANDAMENTO`.

## Goals / Non-Goals

**Goals:** registrar a hora real do fim do serviço, com limites que impeçam valores absurdos, e
fazer o TMA usá-la sem quebrar o cálculo dos chamados antigos.

**Non-Goals:** ver a proposta (edição posterior, outros eventos, SLA automático, Dashboard,
listagem e PDF).

## Decisions

### D1. Coluna `Ticket.resolvidoEm` mais a hora no histórico

`resolvidoEm DateTime?` guarda a resolução **vigente**, para exibição e para os relatórios da E6
sem varrer o histórico. A linha `MUDANCA_STATUS` da resolução ganha `content.resolvidoEm` (ISO): a
hora informada fica ao lado da hora do registro, que é o `criadoEm` da própria linha. A auditoria
pede as duas.

*Alternativa descartada*: só o histórico. Toda consulta precisaria de um `MIN`/`MAX` sobre JSON.

### D2. Limites: depois do início do atendimento atual e não no futuro

- **Teto**: agora, com tolerância de 2 minutos para relógio do aparelho adiantado.
- **Piso**: o instante em que o chamado entrou em `EM_ANDAMENTO` pela última vez, ou seja, a linha
  mais recente entre `ATRIBUICAO` e `MUDANCA_STATUS` com `to = EM_ANDAMENTO` (retomada de Pendente
  ou de Reaberto). Sem nenhuma, vale `Ticket.criadoEm`. `REATRIBUICAO` não move o piso: o trabalho
  do técnico anterior conta.

Esse piso fica sempre depois da abertura e da atribuição. Ele também garante que **não há Pendente
entre a hora informada e o registro**, porque a resolução só sai de `EM_ANDAMENTO`. Assim o desconto
de Pendente no TMA continua correto sem ajuste.

O campo `datetime-local` tem precisão de minuto. O piso é comparado truncado ao minuto: quem assume
às 10:05:30 e resolve informando 10:05 não é recusado.

A recusa é 422 com a mensagem "A resolução não pode ser anterior a DD/MM/AAAA HH:mm, quando o
chamado entrou em atendimento." ou "A resolução não pode estar no futuro.", com o horário
formatado em `America/Sao_Paulo`.

### D3. Campo opcional na API

Sem `resolvidoEm` no corpo, vale `now()`, que é o comportamento atual. `resolvidoEm` enviado com
outro status é ignorado.

### D4. TMA pela primeira resolução informada

O CTE `resolvido_times` passa a usar
`MIN(COALESCE(("content"->>'resolvidoEm')::timestamptz, "criadoEm"))`. A semântica de primeira
resolução se mantém, e os chamados antigos caem no `criadoEm`. O desconto de Pendente usa o mesmo
`resolvido_em` e não muda.

### D5. Reabertura limpa a coluna; migração preenche os antigos

`PATCH /:id/reopen` grava `resolvidoEm: null`. A migração cria a coluna e preenche
`resolvidoEm` dos chamados em `RESOLVIDO`/`FECHADO` com o `criadoEm` da **última** linha de
resolução do histórico, que é a vigente.

### D6. Frontend

O modal "Resolver Chamado" ganha o campo `datetime-local`, iniciado com a hora local em que o
modal abre, e uma dica com o piso ("Entre 21/12/2026 09:00 (início do atendimento) e agora"),
calculado do histórico já carregado no detalhe. O input **não** leva `min`/`max`: a validação
nativa do navegador barraria o envio com uma mensagem genérica, sem dizer o limite. O cliente
valida os dois limites com `validarHoraResolucao()` (shared) **antes** de subir a comprovação
(E2): sem isso, um horário recusado deixaria arquivos enviados num chamado que não foi resolvido.

Enquanto o técnico não altera o campo, nada é enviado e vale a hora do registro (D3): assim um
modal deixado aberto não grava a hora de abertura do modal. Alterado, o valor segue em ISO
(`toISOString()`). O servidor continua sendo a autoridade.

O cabeçalho do detalhe mostra "Resolvido em" quando houver `resolvidoEm`. Na linha do tempo, a
resolução exibe "Atendimento concluído às HH:mm (registrado às HH:mm)" quando as duas horas
diferem em pelo menos um minuto, com a data junto quando o dia também muda.

## Risks / Trade-offs

- **Hora informada errada de propósito** (recuar para melhorar o TMA): o piso limita o ganho ao
  próprio atendimento, e o histórico expõe a diferença entre as duas horas para auditoria.
- **Fuso horário**: o navegador converte a hora local para ISO; o servidor compara em UTC. Só a
  mensagem de erro formata em `America/Sao_Paulo`, o fuso único do cliente.
- **Migração**: é aditiva e o `UPDATE` cobre poucas linhas, sem risco para a subida no Cloud Run.
