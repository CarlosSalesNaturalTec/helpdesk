## 1. Banco e shared

- [ ] 1.1 Prisma: `User.cargo` (VarChar 60), modelo `Local` (unidadeId, nome VarChar 60, ativo, datas), `Ticket.localId` (SetNull) e índices; migração com índice único `("unidadeId", lower("nome"))`, carga inicial (grafia mais frequente) e vínculo dos chamados (D5)
- [ ] 1.2 `shared`: schemas de local (criar/editar), `localId`/`local` na abertura e na correção (um dos dois), `cargo` no schema de usuário, query da listagem de usuários (busca, filtros, paginação)

## 2. Backend — Locais

- [ ] 2.1 `lib/local.ts`: `resolverLocalDoChamado()` (D2) substitui `resolveLocal()`; abertura com e sem anexo e `PATCH /:id/local` passam a usá-la e a gravar `localId`; histórico `EDICAO` da correção com o texto; detalhe devolve `localId`
- [ ] 2.2 `routes/locais.ts`: `GET /api/locais` (ativos; inativos para a gestão), `POST` (com vínculo dos "Outros", D4), `PUT /:id` (nome, ativo), `GET /api/locais/outros`; permissões e 404/403/409 (D3); remover `GET /api/tickets/locais`
- [ ] 2.3 Script `backend/src/test-locais.ts`: criação, duplicado (409), outra Unidade aceita, 404 entre Unidades, 403 Técnico, inativo recusado na abertura, texto que casa vincula, "Outro" solto, incluir no cadastro vincula, renomear preserva chamados, correção pelo Admin em outra Unidade

## 3. Backend — Usuários

- [ ] 3.1 `lib/cargo.ts` (normalizar e reaproveitar grafia, D7); `cargo` na criação e na edição (fora da auto-edição); `GET /api/usuarios/cargos`; `solicitante.cargo` no detalhe do chamado
- [ ] 3.2 `GET /api/usuarios` com busca, filtros, paginação e `{ itens, total, pagina, porPagina }` sobre o escopo atual (D8)
- [ ] 3.3 Script `backend/src/test-usuarios-busca.ts`: cargo normalizado, busca por nome/e-mail/CPF, filtros combinados, bloqueados, Gestor tentando ampliar o escopo, paginação

## 4. Frontend

- [ ] 4.1 Componente `SeletorLocal` (busca sem caixa e acento, teclado, "Outro (descrever)"); Abrir Chamado e correção no detalhe; etiqueta "não cadastrado"
- [ ] 4.2 Página "Locais" (Admin, Diretor, Gestor): lista com busca, criar, renomear, inativar/reativar, seção "Informados como Outro" com "Incluir no cadastro"; Admin escolhe a Unidade; item de menu e rota protegida
- [ ] 4.3 Usuários: campo "Função / Cargo" com sugestões, coluna Função; barra de busca e filtros na URL, paginação; cargo junto ao solicitante no detalhe do chamado

## 5. Documentação

- [ ] 5.1 Manual: nova página `funcionalidades/locais.md` (e `mkdocs.yml`), `perfis/administrador.md`, `perfis/gestor-diretor.md`, `perfis/solicitante.md` (escolha do local e "Outro"), páginas de usuários; `mkdocs build --strict`
- [ ] 5.2 `CLAUDE.md`: seção de local (cadastro, resolução, índice funcional fora do schema), rotas novas, cargo, listagem de usuários e os novos scripts

## 6. Verificação

- [ ] 6.1 Migração numa base com locais em grafias variadas: um local por grafia sem caixa, todos os chamados vinculados
- [ ] 6.2 `npm run build` na raiz sem erros; scripts das etapas anteriores sem regressão
- [ ] 6.3 Ponta a ponta no navegador: abertura com local da lista e com "Outro", inclusão no cadastro, inativação, correção no detalhe, cargo no cadastro e no detalhe, busca e filtros de usuários, celular
