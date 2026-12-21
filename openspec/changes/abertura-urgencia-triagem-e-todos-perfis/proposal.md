## Why

A RFC SETES de 11/11/2026 trouxe dois pedidos ligados à abertura de chamados:

- **MEL-01:** o Solicitante escolhe a urgência e tende a marcar tudo como "Crítica". A
  classificação deve ser da equipe técnica.
- **MEL-06:** Técnicos, Gestores e Diretores também têm problemas a reportar, mas hoje só o
  Solicitante abre chamados.

O cliente aprovou as duas propostas. O chamado nasce "A
classificar". Reclassificam o técnico responsável, o Gestor, o Diretor e o Admin. Quem abriu
acompanha em "Meus chamados", fecha e avalia.

## What Changes

**Urgência (MEL-01)**
- `Ticket.urgencia` passa a ser anulável: vazio significa **"A classificar"**.
- O formulário do Solicitante deixa de mostrar a urgência, e o servidor desconsidera a urgência
  enviada por ele. Os demais perfis podem informá-la ao abrir, de forma opcional.
- Nova rota `PATCH /api/tickets/:id/urgencia`, com evento `EDICAO` no histórico. Podem usá-la o
  técnico responsável, e o Gestor, o Diretor e o Admin dentro do escopo, até o chamado ser
  fechado.
- Na listagem, "A classificar" ganha destaque e uma opção própria no filtro de urgência. Os
  relatórios (tela e PDF) exibem "A classificar" no lugar do vazio.

**Abertura por todos os perfis (MEL-06)**
- "Abrir Chamado" fica disponível para todos os perfis, e quem não é Solicitante ganha a visão
  **"Meus Chamados"** (chamados que abriu, em qualquer setor).
- Quem abriu o chamado o vê, conversa, corrige o local, gerencia o anexo, fecha com avaliação e
  reabre, mesmo fora do próprio escopo de atendimento. As ações de atendimento (assumir, mudar
  status, reatribuir, classificar) continuam exigindo o escopo do papel.
- O critério "quem fecha e avalia" passa a ser a **autoria** do chamado, não o papel.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `ticket-creation`: urgência fora do formulário do Solicitante; abertura por todos os perfis.
- `ticket-workflow`: classificação da urgência; `EDICAO` passa a cobrir a urgência; fechamento
  por quem abriu.
- `satisfaction`: a avaliação é de quem abriu o chamado.
- `ticket-query`: filtro "A classificar", "Meus Chamados" e acesso do autor ao próprio chamado.
- `ticket-management`: destaque de "A classificar" e ação de classificar nos detalhes.
- `rbac`: o autor de um chamado o acessa fora do seu escopo, só com os direitos de quem abriu.
- `reports-metrics`: "A classificar" nos relatórios.

## Non-goals

- Ordenar a fila por urgência ou calcular SLA a partir dela.
- Notificar a mudança de urgência.
- Voltar um chamado já classificado para "A classificar".
- Abrir chamado em nome de outra pessoa.
- Abrir chamado para outra Unidade: o chamado nasce na Unidade de quem abre. A transferência é o
  MEL-04 (E5).
- Impedir que um técnico avalie o próprio atendimento quando ele também abriu o chamado.

## Impact

- **Banco:** migration `ALTER COLUMN urgencia DROP NOT NULL`, compatível com a versão anterior.
- **Shared:** urgência opcional na criação, schema da classificação, filtro `A_CLASSIFICAR`.
- **Backend:** `tickets.ts`, `rbac.ts` (helper de autoria), `reports.ts`.
- **Frontend:** `App.tsx`, `Layout.tsx`, `AbrirChamado.tsx`, `Chamados.tsx`, `DetalhesChamado.tsx`.
- **Docs:** `docs/manual/` (perfis e funcionalidades) e `CLAUDE.md`.
