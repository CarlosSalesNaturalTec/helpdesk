## 1. Banco e shared

- [x] 1.1 Prisma: `Ticket.localUnidadeId` anulável com relação para `Unidade`; migração aditiva
- [x] 1.2 `shared`: `transferTicketSchema`, `STATUS_TRANSFERIVEIS` e limite da observação

## 2. Backend

- [x] 2.1 `rbac.ts`: `podeTransferir()` (D3)
- [x] 2.2 `lib/local.ts` e `locais.ts`: `unidadeDoLocal()`; correção, vínculo e lista de "Outros" pela Unidade do local (D6)
- [x] 2.3 `PATCH /:id/transfer`: validação do destino, gravação condicional (409), título, histórico (D2, D4, D5)
- [x] 2.4 `GET /:id/transfer-destinos` (D7); detalhe devolve `localUnidade`
- [x] 2.5 Notificações in-app e e-mail (D8)
- [x] 2.6 Script `backend/src/test-transferencia.ts`: permissões por papel, isolamento antes e depois (detalhe, histórico, listagem, dashboard, relatórios), validações, histórico, TMA com Pendente, local, notificações, transferência de volta

## 3. Frontend

- [x] 3.1 Modal "Transferir Chamado" com aviso de perda de acesso e de destino sem equipe
- [x] 3.2 Detalhe: botão, linha do tempo da transferência, abertura com os tipos originais, Unidade do local
- [x] 3.3 Retorno à lista com confirmação quando o acesso é perdido; ícone no sino

## 4. Documentação

- [x] 4.1 Atualizar `docs/manual/`: técnico, gestor e diretor, administrador, solicitante, ciclo de vida, notificações, locais, relatórios; `mkdocs build --strict`
- [x] 4.2 `CLAUDE.md`: transferência, `localUnidadeId`, rotas e script

## 5. Verificação

- [x] 5.1 `npm run build` na raiz sem erros; scripts de fumaça das etapas anteriores sem regressão
- [x] 5.2 Ponta a ponta no navegador: Técnico transfere e perde o acesso, destino assume, Solicitante acompanha, destino sem equipe, celular
