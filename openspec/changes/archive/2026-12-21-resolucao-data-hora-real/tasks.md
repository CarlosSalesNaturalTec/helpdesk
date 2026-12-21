## 1. Banco e shared

- [x] 1.1 Prisma: `Ticket.resolvidoEm DateTime?`; migração aditiva que cria a coluna e preenche os chamados em `RESOLVIDO`/`FECHADO` com o `criadoEm` da última linha `MUDANCA_STATUS` para `RESOLVIDO`
- [x] 1.2 `shared`: `resolvidoEm` opcional (data ISO) em `ticketStatusSchema`; helper de formatação usado na mensagem de erro e no frontend, se couber em `shared`

## 2. Backend

- [x] 2.1 `PATCH /:id/status` → `RESOLVIDO`: calcular o piso (D2: última `ATRIBUICAO` ou `MUDANCA_STATUS` para `EM_ANDAMENTO`, senão a abertura; truncado ao minuto) e o teto (agora + 2 min); 422 com as mensagens do design; gravar `resolvidoEm` no chamado e no `content` do histórico; sem o campo, `now()`
- [x] 2.2 `PATCH /:id/reopen` limpa `resolvidoEm`; detalhe do chamado devolve `resolvidoEm`
- [x] 2.3 `computeCards()` em `reports.ts`: `resolvido_times` com `MIN(COALESCE((content->>'resolvidoEm')::timestamptz, "criadoEm"))`
- [x] 2.4 Script `backend/src/test-resolucao.ts`: hora padrão, hora recuada aceita, antes do início (422), futuro (422), piso movido pela retomada de Pendente, minuto do início aceito, reabertura limpa, TMA com hora informada e com chamado antigo

## 3. Frontend

- [x] 3.1 Modal "Resolver Chamado": campo "Data/Hora de Resolução" (`datetime-local`, padrão agora, `min`/`max`), validação local antes de subir a comprovação, envio em ISO, erro do servidor mantém o modal
- [x] 3.2 Detalhe: "Resolvido em" no cabeçalho; linha do tempo com "Atendimento concluído às … (registrado às …)" quando as horas diferem

## 4. Documentação

- [x] 4.1 Manual: `perfis/tecnico.md` (como informar a hora real), página do fluxo do chamado, página de relatórios (TMA pela hora informada); `mkdocs build --strict`
- [x] 4.2 `CLAUDE.md`: workflow (hora de resolução, limites, limpeza na reabertura) e o novo script

## 5. Verificação

- [x] 5.1 Migração numa base com chamados resolvidos e fechados: `resolvidoEm` preenchido igual à última resolução
- [x] 5.2 `npm run build` na raiz sem erros
- [x] 5.3 Ponta a ponta no navegador: resolver com hora padrão, com hora recuada (e comprovação), tentativa antes do início, conferência do TMA em Relatórios, reabertura, celular
