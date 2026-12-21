## 1. Banco e shared

- [ ] 1.1 Prisma: enum `AnexoOrigem`, modelo `TicketAttachment` (relações com `Ticket` em cascata e com `User`), índice `(ticketId, origem)`; migração que cria e copia os anexos atuais (`WHERE "anexoUrl" IS NOT NULL`), sem apagar as colunas antigas
- [ ] 1.2 `shared`: `AnexoOrigemEnum`, `ANEXO_TIPOS_PERMITIDOS` (+ DOC, XLS, XLSX), `ANEXO_TIPOS_LABEL`, `ANEXO_EXTENSOES`, `ANEXO_MAX_BYTES`, `ANEXO_MAX_POR_ENVIO`; `lib/attachment.ts` passa a importar daí

## 2. Backend

- [ ] 2.1 Helpers em `lib/attachment.ts`: ler os arquivos do multipart (limite de 10 por requisição, mensagem para excesso e para arquivo acima de 5 MB), validar todos antes de enviar, enviar com desfazimento (apaga o que já subiu se um falhar); `limits.files` no plugin
- [ ] 2.2 `POST /api/tickets` com até 10 arquivos (`anexos`, aceitando `anexo` legado); nomes no `ABERTURA.content.anexos`; falha apaga os uploads e o chamado
- [ ] 2.3 `POST /api/tickets/:id/anexos` (origem ABERTURA para o autor; CONCLUSAO para a equipe com direito de atendimento, Técnico só atribuído; status aceitos por origem) e `DELETE /api/tickets/:id/anexos/:anexoId` (só quem enviou; não fechado), com 404/403/422 e `EDICAO` no histórico; remover `PATCH`/`DELETE /api/tickets/:id/anexo`
- [ ] 2.4 Listagem com `anexosCount` e detalhe com `anexos` (autor, origem, ordem de envio), sem os campos antigos
- [ ] 2.5 Script `backend/src/test-anexos.ts`: abertura com 3 e com 11 arquivos, tipo proibido, XLSX aceito, acréscimo pelo autor, 403 para o técnico na abertura, comprovação pelo técnico atribuído e pelo gestor, 403 para não atribuído e autor, 404 fora do escopo, remoção por quem enviou e 403 para os demais, 422 fechado, histórico (GCS simulado)

## 3. Frontend

- [ ] 3.1 Abrir Chamado: seleção múltipla (até 10) com lista e remoção, validação local de tipo, tamanho e quantidade; helper de lotes de até 25 MiB (D9): primeiro lote na criação, demais em `POST /:id/anexos`, aviso dos arquivos que falharam
- [ ] 3.2 Detalhes: seções "Anexos" e "Comprovação" (miniaturas, links, autor, remover, "+ Adicionar anexos", "+ Anexar comprovação"); remover a substituição; linha do tempo com "Anexos adicionados", "Comprovação anexada" e "Anexo removido"
- [ ] 3.3 Modal "Marcar como Resolvido": campo "Comprovação (opcional)", envio em lotes antes do status, erro mantém o modal e a solução
- [ ] 3.4 Listagem e `TicketCard`: "📎 N" com link para o detalhe, ou "—"

## 4. Documentação

- [ ] 4.1 Manual: `funcionalidades/anexos.md` (vários anexos, comprovação, tipos, quem remove), `perfis/solicitante.md`, `perfis/tecnico.md`, `perfis/gestor-diretor.md`, `funcionalidades/listagem-chamados.md`, `operacao/acesso-e-seguranca.md` (tipos); `mkdocs build --strict`
- [ ] 4.2 `CLAUDE.md`: seção de anexos (tabela, rotas, permissões, colunas antigas pendentes de remoção com recópia), tabela de rotas e o novo script

## 5. Verificação

- [ ] 5.1 Migração numa base com anexos antigos: contagem igual e anexo visível no detalhe
- [ ] 5.2 `npm run build` na raiz sem erros
- [ ] 5.3 Ponta a ponta no navegador: abertura com 3 arquivos e com 10 arquivos grandes (lotes), resolução com comprovação, comprovação posterior pelo Gestor, remoção, listagem com contagem, celular
