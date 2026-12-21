## Context

Ver `proposal.md`. Estado atual relevante:

- `Ticket.urgencia` é `NivelUrgencia` **NOT NULL**, e `createTicketSchema.urgencia` é obrigatória.
  Não existe rota para alterar a urgência depois da abertura.
- `POST /api/tickets` não tem gate de papel. O bloqueio de abertura está só no frontend
  (`App.tsx`: `/abrir-chamado` com `allowedRoles={['SOLICITANTE']}`; `Layout.tsx`: link só para
  o Solicitante).
- As rotas por chamado em `tickets.ts` decidem o acesso de dois jeitos:
  - Solicitante ⇒ `ticket.solicitanteId === user.id`;
  - os demais ⇒ `unitFilter() && sectorFilter()`.

  Um Técnico de TI que abre um chamado para a Manutenção **não veria o próprio chamado**.
- `PATCH /:id/close` já checa só a autoria, mas a tela usa
  `canClose = isSolicitante && dono && RESOLVIDO`.
- `PATCH /:id/local` é o modelo de edição de campo: 404 fora do escopo, 403 no escopo sem o
  direito, 422 em chamado fechado, `EDICAO` no histórico.

## Goals / Non-Goals

**Goals:**
- Urgência classificada pela equipe, com o vazio ("A classificar") tratado em todas as
  superfícies.
- Qualquer perfil abre chamados e os acompanha como autor, sem abrir o escopo de atendimento.

**Non-Goals:** os da `proposal.md`.

## Decisions

### D1. Urgência anulável
`urgencia NivelUrgencia?`, migration `ALTER TABLE "Ticket" ALTER COLUMN "urgencia" DROP NOT
NULL`. O valor `null` é o estado **"A classificar"**. Não há enum novo (`A_CLASSIFICAR` no
banco), para que os valores de urgência continuem sendo só níveis reais e o filtro
"urgência = Crítica" não precise excluir nada.

O rótulo fica numa fonte única em `shared` (`URGENCIA_LABELS` + `urgenciaLabel(u | null)`), usada
pela listagem, pelos detalhes, pelo histórico e pelo PDF. Hoje a listagem exibe o valor cru do
enum (`CRITICA`).

### D2. Urgência na criação
`createTicketSchema.urgencia` passa a ser opcional.

- **Solicitante:** o servidor **desconsidera** o valor enviado e grava `null`. Desconsiderar, e não
  recusar com 400, protege uma aba aberta com o frontend antigo durante o deploy, que ainda envia
  a urgência.
- **Demais perfis:** o valor é opcional. O formulário mostra o seletor com "A classificar" como
  primeira opção, já selecionada.

O conteúdo do histórico `ABERTURA` grava `urgencia: null` quando não informada. O texto da linha
do tempo passa a dizer "A classificar".

### D3. Classificação: `PATCH /api/tickets/:id/urgencia`
- **Corpo:** `{ urgencia: NivelUrgenciaEnum }`. Não aceita `null`: voltar a "A classificar" é
  non-goal.
- **Quem pode:** o técnico **atribuído** (`tecnicoId === user.id`), e Gestor, Diretor e Admin
  dentro do escopo de papel.
- **Recusas**, no padrão de `/local`:
  - 404 quando o chamado não é visível (D4);
  - 403 quando é visível mas o usuário não tem o direito (Técnico não atribuído, ou autor fora do
    escopo);
  - 422 em `FECHADO`.
- **Mesmo valor:** responde 200 sem gravar evento.
- **Gravação:** em transação, `ticket.update` e `TicketHistory` `EDICAO` com
  `{ campo: 'urgencia', de, para, editadoPor }`; `de` pode ser `null`.

### D4. Autoria versus escopo de papel (`rbac.ts`)
Dois helpers, ao lado de `unitFilter`/`sectorFilter`:

```ts
inRoleScope(user, ticket)   // SOLICITANTE ⇒ false; demais ⇒ unitFilter && sectorFilter
canViewTicket(user, ticket) // ticket.solicitanteId === user.id || inRoleScope(user, ticket)
```

Cada rota por chamado usa um dos dois:

| Direito | Rotas | Checagem |
|---|---|---|
| De quem abriu | detalhe, histórico, mensagens, `close`, `reopen`, anexo, `local` | `canViewTicket` |
| De atendimento | `assign`, `status`, `reassign`, `reassign-candidates`, `admin-close`, `urgencia` | `inRoleScope` + regra do papel |

Um chamado não visível responde 404 em qualquer rota. A exceção de autoria nunca amplia uma
listagem: ela vale só para o chamado de que o usuário é autor.

*Alternativa considerada:* somar `OR solicitanteId = eu` ao `scopeWhere()`. Foi descartada
porque misturaria os chamados abertos pelo usuário à fila de atendimento dele, contaminando
dashboard e relatórios, que também usam `scopeWhere()`.

### D5. "Meus Chamados"
`GET /api/tickets?meus=true` ⇒ `where.solicitanteId = user.id`, **sem** `scopeWhere()`. Os
demais filtros se aplicam normalmente. Para o Solicitante, o parâmetro é redundante.

No frontend, a mesma página `Chamados.tsx` com `?meus=1` na URL (os filtros já vivem na URL):

- título "Meus Chamados";
- sem o filtro de Unidade;
- um link próprio na barra superior para quem não é Solicitante, ao lado de "Chamados" (a fila)
  e de "Abrir Chamado".

### D6. Fechar e avaliar: autoria
Na tela, `canClose = ticket.solicitanteId === user.id && status === 'RESOLVIDO'`. Quando o
usuário é o autor, o "Fechar sem avaliação" (`admin-close`) **não aparece**: quem abriu fecha
avaliando, como qualquer solicitante. A rota `admin-close` continua aceitando Gestor, Diretor e
Admin no escopo, para os chamados dos outros.

### D7. "A classificar" em destaque
- Selo `badge-urgencia-a-classificar`, em tons neutros com borda tracejada, nos tokens de cor
  existentes.
- Filtro de urgência com a opção "A classificar" ⇒ `urgencia=A_CLASSIFICAR` na query, traduzido
  para `where.urgencia = null`.
- `ticketQuerySchema.urgencia` passa a aceitar `NivelUrgenciaEnum | 'A_CLASSIFICAR'`.

### D8. Relatórios
- **PDF:** a coluna de urgência usa `urgenciaLabel()`.
- **Distribuição por "prioridade":** o `NULL` vira o rótulo "A classificar" no mapeamento do
  resultado.
- O card de críticos do dashboard (`urgencia = 'CRITICA'`) não muda.

## Risks / Trade-offs

- **[A exceção de autoria fura o isolamento]** → ela vale só para o chamado do próprio usuário,
  com os direitos de quem abriu. Fila, dashboard e relatórios seguem `scopeWhere()`. O script de
  fumaça cobre um Técnico de TI que abre chamado para a Manutenção: ele vê e fecha o seu, mas não
  assume, não muda status e não vê os demais da Manutenção.
- **[Chamados ficam em "A classificar" se ninguém classificar]** → destaque na listagem e filtro
  próprio. Indicadores de triagem são non-goal.
- **[Técnico avalia o próprio atendimento]** → só quando ele é autor e responsável ao mesmo tempo.
  É raro e foi registrado como non-goal.
- **[Rollback com urgências nulas gravadas]** → a versão anterior lê `null` sem quebrar (o selo
  fica vazio) e o `DROP NOT NULL` não é revertido. A nova versão não depende disso.

## Migration Plan

- A migration (`DROP NOT NULL`) roda na subida do container e é compatível com a versão
  anterior.
- Os chamados existentes mantêm a urgência que já têm. Só os novos chamados de Solicitante nascem
  "A classificar".
