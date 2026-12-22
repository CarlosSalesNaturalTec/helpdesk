## Why

Itens MEL-07, MEL-08 e MEL-09 da RFC do Instituto SETES, que também preparam os dados
do painel de causa-raiz (MEL-10, E6):

- **MEL-07**: o cadastro de usuários não registra a função profissional (Médico, Enfermeiro…).
- **MEL-08**: o local do chamado é texto livre; não há como incluir, corrigir ou inativar
  ambientes, e a base acumula grafias soltas.
- **MEL-09**: a aba Usuários não tem busca nem filtro.

Decisões do cliente (21/12/2026): cargo digitado livremente; local fora da lista entra como
**"Outro" + descrição**; o cadastro de locais é mantido pelo Admin, pelo Diretor e pelo Gestor.

## What Changes

- **Função/Cargo** (MEL-07): campo opcional no cadastro de usuários (até 60 caracteres), com
  sugestões dos cargos já usados e reaproveitamento da grafia existente. Aparece na lista de
  usuários e, no detalhe do chamado, ao lado de quem abriu.
- **Cadastro de Locais** (MEL-08): nova tela "Locais", por Unidade, para criar, renomear,
  inativar e reativar. O nome é único na Unidade, sem diferença de caixa.
  - **Quem mantém:** o Admin em qualquer Unidade; Diretor e Gestor na própria.
  - **Carga inicial:** uma migração gera o cadastro a partir dos locais já gravados e liga cada
    chamado ao seu local.
- **Local na abertura e na correção**: o usuário escolhe numa lista pesquisável dos locais ativos
  da Unidade, ou marca **"Outro"** e descreve. O chamado guarda o vínculo ao cadastro e mantém o
  texto como cópia histórica, usada no título e na listagem como hoje.
  - **Locais "Outro":** a tela "Locais" lista os textos informados como "Outro". Com
    **"Incluir no cadastro"**, o texto vira um local, e os chamados com esse texto passam a
    apontar para ele.
- **Busca e filtros em Usuários** (MEL-09):
  - busca por nome, e-mail ou CPF;
  - filtros por Tipo de Ocorrência, Função, Papel, Situação (ativo, inativo, bloqueado) e, para o
    Admin, Unidade;
  - paginação no servidor;
  - filtros guardados na URL, sempre dentro do escopo de cada papel.
- Manual atualizado.

## Capabilities

### New Capabilities

- `location-management`: cadastro de Locais por Unidade, permissões, carga inicial e inclusão dos
  locais "Outro".

### Modified Capabilities

- `user-management`: função/cargo; busca, filtros e paginação na listagem.
- `ticket-creation`: local escolhido do cadastro ou "Outro"; a normalização passa a vincular o local.
- `ticket-management`: a correção do local usa o cadastro.

## Non-goals

- Lista fechada de cargos mantida pelo Admin: o cliente escolheu texto livre.
- Hierarquia de locais (bloco, andar, sala).
- Renomear um local não reescreve o texto nem o título dos chamados antigos, que são cópia
  histórica.
- Excluir local: só inativar, preservando o vínculo dos chamados.
- Relatórios por local ou por função: é o MEL-10 (E6).

## Impact

- **Banco**: `User.cargo`, modelo `Local`, `Ticket.localId`, migração com a carga inicial.
- **Backend**: `routes/locais.ts` (novo); `GET /api/usuarios` com filtros e paginação;
  `GET /api/usuarios/cargos`; abertura e `PATCH /:id/local` resolvem o local no cadastro;
  `GET /api/tickets/locais` dá lugar a `GET /api/locais`.
- **Frontend**: página Locais, seletor de local pesquisável, formulário e listagem de Usuários.
- **Documentação**: manual e `CLAUDE.md`.
