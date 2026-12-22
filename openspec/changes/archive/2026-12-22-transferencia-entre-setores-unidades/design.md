## Context

O escopo de Técnico, Gestor e Diretor sai de `Ticket.unidadeId`/`sectorId` (`scopeWhere()`,
`inRoleScope()`). `PATCH /:id/reassign` troca só a pessoa, dentro da mesma Unidade e área. O Tipo de
Problema pertence ao Sector. O local pode apontar para o cadastro da Unidade do chamado (E4).

## Goals / Non-Goals

**Goals:** mover o chamado sem abrir exceção no isolamento, com trilha completa e sem corromper
título, local ou TMA.

**Non-Goals:** ver a proposta.

## Decisions

### D1. Transferir é mudar `unidadeId`/`sectorId`

O destino passa a ver e a origem deixa de ver pelas regras que já existem. Nenhuma exceção entra em
`scopeWhere()`, no dashboard ou nos relatórios. O autor continua vendo por autoria (MEL-06).

*Alternativa descartada*: compartilhar o chamado entre as duas equipes. Toda consulta de escopo
viraria um `OR`, no ponto mais sensível do sistema.

### D2. Rota própria, e não um status

`PATCH /api/tickets/:id/transfer` `{ unidadeId, sectorId, problemTypeId, observacao? }`. O chamado vai
para `ABERTO`, com `tecnicoId` e `pendenciaMotivo` nulos. `ALLOWED_TRANSITIONS` **não** ganha
transições para `ABERTO`: isso as liberaria também em `PATCH /:id/status`. Os status de partida ficam
em `STATUS_TRANSFERIVEIS` (`shared`), comum ao servidor e à tela: `ABERTO`, `REABERTO`,
`EM_ANDAMENTO`, `AGUARDANDO`. `RESOLVIDO` espera a avaliação do autor e `FECHADO` é registro
histórico: 422.

### D3. Quem transfere

`podeTransferir(user, ticket)` em `rbac.ts`: em `inRoleScope()` e, para o Técnico, só se for o
responsável **ou** se o chamado estiver `ABERTO`/`REABERTO`, isto é, se ele puder assumi-lo. Sem essa
segunda parte, o Técnico teria de assumir um chamado errado só para devolvê-lo, notificando o
Solicitante à toa. O chamado em atendimento por um colega não é dele: 403. Fora da visão: 404.

### D4. Validação do destino

Unidade existente; Sector ativo; Tipo de Problema ativo e do Sector de destino; Unidade ou Sector
diferente do atual. Senão, 400. Trocar só o Tipo de Problema não é transferência.

A atualização confere o estado lido (`updateMany` com status, técnico, Unidade e Sector no `where`). Se
alguém mexeu no chamado nesse meio-tempo, 409 e nada muda: sem isso, um chamado recém-resolvido
poderia voltar a Aberto em outra Unidade.

### D5. Histórico

- `REATRIBUICAO` com `content` `{ transferencia: true, de, para, observacao?, tecnicoAnterior?,
  transferidoPor }`. `de` e `para` guardam id **e nome** de Unidade, Sector e Tipo de Problema, porque
  os nomes podem mudar.
- `MUDANCA_STATUS` `{ from, to: 'ABERTO' }` quando o status muda. O TMA reconstrói os intervalos dessas
  linhas: sem ela, um chamado transferido em Pendente seguiria descontando tempo até ser assumido.

O evento `ABERTURA` guarda ids, e a tela lhe dava os nomes atuais do chamado. Depois de uma
transferência isso mostraria o destino como origem; a tela passa a usar o `de` da primeira.

### D6. O local fica onde está

A transferência troca a equipe, não o lugar do problema. Sem tratamento, "Recepção" num chamado que
foi para a Unidade B seria lida como a recepção da B, e "Incluir no cadastro" criaria na B um ambiente
da A.

`Ticket.localUnidadeId` guarda a Unidade do local quando ela difere da do chamado; nulo = a mesma. A
Unidade efetiva é `localUnidadeId ?? unidadeId`, em `unidadeDoLocal()`. Usam-na a correção do local, o
vínculo de "Outros" e a lista de "Outros". O vínculo `localId` é preservado, e uma transferência de
volta zera a coluna. A tela mostra "na <Unidade>" ao lado do local.

Quem corrige sendo de outra Unidade não recebe a lista da Unidade do local; usa "Outro", e um texto
que coincida com o cadastro de lá é vinculado normalmente.

*Alternativa descartada*: anular `localId` e manter só o texto. Perde o vínculo que a E6 vai usar no
ranking de Locais e não resolve a ambiguidade.

### D7. Destino sem equipe

`GET /api/tickets/:id/transfer-destinos` (mesma permissão da transferência) devolve os pares
`{ unidadeId, sectorId }` com Técnico ou Gestor ativo, sem nomes nem contagens. A tela avisa, mas não
impede: o Diretor da Unidade e o Admin ainda veem o chamado, e o cliente quis destino livre.

### D8. Notificações

Solicitante e Técnico anterior recebem in-app e e-mail; quem transferiu nunca é avisado. O e-mail ao
Técnico não leva link, que daria em 404. A equipe do destino recebe só in-app: o e-mail de "novo
chamado na fila" é da E7, que definirá canal e preferência para os dois casos. Tipo novo:
`TRANSFERENCIA`. Tudo fail-soft.

### D9. Depois de transferir

A resposta traz `visivel`: se quem transferiu perdeu o acesso, a tela volta à lista com uma
confirmação, em vez de recarregar um chamado que responderia 404.

## Risks / Trade-offs

- **Transferência indevida por Técnico**: fica no histórico com autor, e o destino devolve.
- **Métricas**: o chamado e todo o seu tempo passam a contar para o destino.
- **Notificações antigas da origem** continuam apontando para um chamado que ela não vê mais (404).
- **Deploy**: a coluna é aditiva e a revisão anterior a ignora.
- **Corrida no sentido inverso**: as demais rotas gravam por id, sem conferir o estado lido. Uma
  ação enviada no mesmo instante de uma transferência ainda pode ser gravada depois dela. É uma janela
  de milissegundos, que já existe hoje entre as outras ações.
