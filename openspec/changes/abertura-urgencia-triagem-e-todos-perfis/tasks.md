# Tasks

## 1. Banco e schema compartilhado

- [ ] 1.1 Tornar `Ticket.urgencia` anulável no `prisma/schema.prisma` e gerar a migration (`DROP NOT NULL`) (D1); verificar com `npx prisma migrate dev` aplicando sem erro e com os chamados existentes mantendo a urgência
- [ ] 1.2 Em `shared`: `createTicketSchema.urgencia` opcional, schema da classificação (`{ urgencia }` sem nulo), `ticketQuerySchema.urgencia` aceitando `A_CLASSIFICAR`, e `URGENCIA_LABELS` + `urgenciaLabel()` como fonte única de rótulos (D1, D3, D7); verificar com `npm run build --workspace=shared`

## 2. Backend

- [ ] 2.1 Criar `inRoleScope()` e `canViewTicket()` em `backend/src/lib/rbac.ts` e aplicá-los a cada rota por chamado conforme a tabela do D4; verificar com um script `tsx` de fumaça (`backend/src/test-autoria-urgencia.ts`): um Técnico de Tecnologia vê, conversa e fecha o chamado que abriu na Manutenção, mas recebe recusa ao assumir, mudar status ou classificar, e continua recebendo 404 nos chamados de Manutenção abertos por outros
- [ ] 2.2 Na criação, desconsiderar a urgência do Solicitante e aceitar a urgência opcional dos demais perfis, gravando `urgencia: null` no conteúdo do `ABERTURA` quando ausente (D2); verificar no mesmo script os dois casos e os dois caminhos de criação (com e sem anexo)
- [ ] 2.3 Na listagem, implementar `meus=true` (sem `scopeWhere()`) e o filtro `A_CLASSIFICAR` (D5, D7); verificar no script que "meus" traz só os chamados do autor e que a fila do Técnico não muda
- [ ] 2.4 Criar `PATCH /api/tickets/:id/urgencia` com as recusas e o `EDICAO` do D3; verificar no script: 200 para o técnico atribuído e o Gestor; 403 para o Técnico não atribuído, o Solicitante e o autor fora do escopo; 404 fora da visão; 422 em fechado; nenhum evento quando o valor não muda
- [ ] 2.5 Em `reports.ts`, usar `urgenciaLabel()` na lista do PDF e rotular o `NULL` da distribuição por prioridade como "A classificar" (D8); verificar com `GET /api/reports/metrics?dimensao=prioridade` e gerando um PDF com chamado não classificado

## 3. Frontend

- [ ] 3.1 Liberar `/abrir-chamado` a todos os perfis em `App.tsx` e, em `Layout.tsx`, mostrar "Abrir Chamado" e "Meus Chamados" (`/chamados?meus=1`) para quem não é Solicitante (D5); verificar na barra superior com cada perfil do seed, em desktop e celular
- [ ] 3.2 Em `AbrirChamado.tsx`, esconder a urgência do Solicitante e mostrá-la como opcional, com "A classificar" selecionado, para os demais perfis (D2); verificar abrindo um chamado como Solicitante e outro como Gestor com urgência "Alta"
- [ ] 3.3 Em `Chamados.tsx`, tratar `?meus=1` (título e chamada com `meus=true`, sem filtro de Unidade), exibir os rótulos de urgência, o selo "A classificar" e a opção "A classificar" no filtro (D5, D7); verificar com um Técnico alternando entre "Chamados" e "Meus Chamados"
- [ ] 3.4 Em `DetalhesChamado.tsx`, adicionar o controle de classificação para quem tem o direito, `canClose` por autoria, o "Fechar sem avaliação" escondido para o autor, e a apresentação da urgência no `EDICAO` e no `ABERTURA` (D3, D6); verificar com o técnico atribuído classificando e com um Gestor fechando, com avaliação, o chamado que ele mesmo abriu

## 4. Documentação

- [ ] 4.1 Atualizar `docs/manual/`: `perfis/solicitante.md` (sem urgência), `perfis/tecnico.md`, `perfis/gestor-diretor.md` e `perfis/administrador.md` (abrir chamado, "Meus Chamados", classificar a urgência), `funcionalidades/listagem-chamados.md` (filtro e selo "A classificar"), `funcionalidades/ciclo-de-vida.md` e `funcionalidades/relatorios-dashboard.md`; verificar com `mkdocs build --strict`
- [ ] 4.2 Atualizar `CLAUDE.md`: tabela de rotas (`PATCH /:id/urgencia`, `meus`), exceção de autoria na seção de isolamento, urgência anulável, e `EDICAO` cobrindo a urgência; verificar por leitura

## 5. Verificação

- [ ] 5.1 Rodar `npm run build` na raiz sem erros
- [ ] 5.2 Percorrer de ponta a ponta no navegador com o seed local:
  - Solicitante abre sem urgência;
  - o técnico assume e classifica;
  - o Gestor reclassifica;
  - um Técnico de Tecnologia abre para a Manutenção, acompanha em "Meus Chamados" e, depois de resolvido, fecha com avaliação
- [ ] 5.3 Revisão de isolamento: confirmar que o dashboard e os relatórios do Técnico e do Gestor não mudam com os chamados que eles abriram fora do seu escopo (mesmos números antes e depois de abrir)

## Workflow follow-up

- Arquivar com `/opsx:archive` depois da homologação em produção.
