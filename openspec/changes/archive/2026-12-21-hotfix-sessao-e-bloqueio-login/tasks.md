# Tasks

## 1. Bloqueio por tentativas (BUG-02)

- [x] 1.1 Adicionar `User.lastFailedLoginAt DateTime?` ao `prisma/schema.prisma` e gerar a migration aditiva; verificar com `npx prisma migrate dev` aplicando sem erro e com `npx prisma generate`
- [x] 1.2 Reescrever a contagem em `backend/src/routes/auth.ts` conforme D1/D3: janela de 15 min, bloqueio de 5 min, `tentativasRestantes` no 401 e `code: 'LOGIN_LOCKED'` no 429. Verificar com um script `tsx` de fumaça (no padrão de `backend/src/test-*.ts`) que cobre os cenários "Falhas antigas não se acumulam", "Bloqueio após 5 falhas" e "Bloqueio expira"
- [x] 1.3 Implementar o contador em memória para e-mails inexistentes e o `bcrypt.compare` contra um hash fixo (D2); verificar no mesmo script que um e-mail inexistente recebe a mesma sequência de respostas que um cadastrado
- [x] 1.4 Zerar `lastFailedLoginAt` também em `PATCH /api/usuarios/:id/activate`; verificar pelo script que a reativação zera a contagem
- [x] 1.5 Exibir em `Login.tsx` a mensagem de tentativas restantes e a de bloqueio; verificar manualmente com 3 senhas erradas e depois com 5
- [x] 1.6 Atualizar `docs/manual/operacao/acesso-e-seguranca.md` (nova regra de bloqueio) e conferir que `mkdocs build --strict` passa

## 2. Desbloqueio manual (BUG-02)

- [x] 2.1 Criar `PATCH /api/usuarios/:id/unlock` com os `preHandler`s de `activate` e `canManageUser()` (D10), e expor `bloqueado` na listagem; verificar via script: 200 no escopo, 404 fora dele, 403 para Solicitante
- [x] 2.2 Mostrar o selo "Bloqueado" e o botão "Desbloquear" em `frontend/src/pages/usuarios/Usuarios.tsx`, com a listagem atualizada depois da ação; verificar manualmente com o `gestor@helpdesk.com` desbloqueando o `solicitante@helpdesk.com`
- [x] 2.3 Documentar o desbloqueio em `docs/manual/perfis/gestor-diretor.md` e `docs/manual/perfis/administrador.md`; verificar com `mkdocs build --strict`

## 3. Sessão (BUG-01, parte confirmada e endurecimento)

- [x] 3.1 Extrair `buildSessionPayload(user)` e fazer `change-password` responder `{ message, token }` (D4); `ChangePassword.tsx` grava o token antes de `refreshUser()`. Verificar manualmente com um usuário de seed com `passwordResetRequired`: depois da troca, "Abrir Novo Chamado" carrega as três listas sem sair e entrar
- [x] 3.2 Mover o `QueryClient` para `frontend/src/lib/queryClient.ts` e chamar `queryClient.clear()` no `login` e no `logout` do `AuthContext` (D6); verificar que o Solicitante A sai, o B entra e a listagem de B não mostra, nem por um instante, os chamados de A
- [x] 3.3 Criar `getTokenExpiry()` e checar a sessão na montagem do `AuthContext` e em `visibilitychange` (D5); verificar manualmente com um JWT de 1 min (só em ambiente local): ao voltar à aba depois de vencer, cai no Login e retorna ao destino depois do login
- [x] 3.4 Atualizar `docs/manual/perfis/solicitante.md` ("O que fazer se…": sessão vencida, primeiro acesso) e verificar com `mkdocs build --strict`

## 4. Repetição e aquecimento (BUG-01, endurecimento)

- [x] 4.1 Substituir o `retry` global pela política por tipo de falha (D7) e registrar os listeners de `online` e `visibilitychange` que refazem as consultas ativas em erro; verificar no DevTools (modo offline por 20 s ao abrir "Abrir Novo Chamado") que as listas carregam sozinhas quando a rede volta, sem mensagem de falha
- [x] 4.2 Verificar que um 403/404 de leitura não é repetido (aba Rede do DevTools, uma única requisição)
- [x] 4.3 Disparar o aquecimento `GET /api/health` na montagem de `Login.tsx` (D9); verificar na aba Rede que a requisição sai ao abrir a tela e que derrubar o backend não muda a tela

## 5. Registro diagnóstico (BUG-01, evidência)

- [x] 5.1 Criar em `shared` o schema Zod do registro (D8) e fazer o build de `shared`; verificar que o build passa e que o tipo é exportado em `shared/src/index.ts`
- [x] 5.2 Criar `POST /api/telemetria/falha-referencia` (sem autenticação, limite de 2 KB e 20 registros por IP a cada 10 min, `request.log.warn`), registrada em `index.ts`; verificar via `curl` que um corpo válido gera a linha de log, que um corpo inválido recebe 400 e que o 21º envio recebe 429
- [x] 5.3 Gerar o código de ocorrência e enviar o registro a partir das três listas de `AbrirChamado.tsx`, mostrando o código na mensagem de falha; verificar derrubando o backend localmente: o código aparece na tela e o mesmo código aparece no log quando o backend volta
- [x] 5.4 Passar `VITE_APP_VERSION=$SHORT_SHA` no passo de build do frontend em `cloudbuild.yaml`, com o padrão `dev`; verificar com `npm run build --workspace=frontend` local que a versão `dev` vai no registro
- [x] 5.5 Documentar o código de ocorrência em `docs/manual/perfis/solicitante.md` e, em `docs/manual/operacao/acesso-e-seguranca.md`, como a T.I. consulta os registros no Logs Explorer (filtro `jsonPayload.tipo="falha_referencia"`); verificar com `mkdocs build --strict`

## 6. Integração

- [x] 6.1 Rodar `npm run build` na raiz (shared → backend → frontend) sem erros
- [x] 6.2 Percorrer de ponta a ponta com o seed local: primeiro acesso com troca de senha → abrir chamado; 5 senhas erradas → bloqueio → desbloqueio pelo Gestor → login

## Workflow follow-up

- Depois do deploy, pedir ao cliente que, numa nova ocorrência, informe o código exibido. Consultar o log para confirmar ou descartar a hipótese H4 e registrar o resultado em `docs/rfc-setes-2026-11/analise-viabilidade-cronograma.md`.
- Arquivar a change com `/opsx:archive` depois da homologação do cliente.
