## Context

Ver `proposal.md` (Why) e, para o diagnóstico completo do BUG-01,
`docs/rfc-setes-2026-11/analise-viabilidade-cronograma.md`. Estado atual relevante:

- **`routes/auth.ts`**
  - `failedLoginAttempts` só zera num login bem-sucedido.
  - `lockedUntil` é checado antes da senha.
  - Um e-mail inexistente nunca bloqueia, o que já permite distinguir contas cadastradas.
- **`POST /api/auth/change-password`** responde só `{ message }`; o frontend continua com o JWT
  que carrega `mustChangePassword: true`.
- **JWT de 15 min sem renovação.** O `AuthContext` só valida a sessão na montagem (`/api/auth/me`).
- **O `QueryClient` é um singleton de módulo** (`App.tsx`), com `retry: 3` para qualquer erro e
  `refetchOnWindowFocus: false`. Nunca é limpo.
- **Sonda de 21/12:** a partida a frio leva ~8,5 s e responde certo; o banco respondeu depois de
  8 e de 25 min de inatividade.
- **Logs:** o Fastify roda com `logger: true`, e o stdout do Cloud Run vai para o Cloud Logging.

## Goals / Non-Goals

**Goals:**
- Corrigir os dois defeitos confirmados (token na troca de senha e contagem sem janela).
- Tornar a próxima ocorrência do BUG-01 identificável no log por um código que o usuário informa.
- Eliminar as rotas plausíveis do BUG-01 do lado do cliente: sessão vencida, cache entre sessões
  e repetição curta demais.

**Non-Goals:**
- Mudar a infraestrutura do Cloud Run ou o tempo de vida do JWT (ver proposal, Non-goals).

## Decisions

### D1. Janela de falhas com `lastFailedLoginAt`
A migration adiciona `User.lastFailedLoginAt DateTime?`. Na falha:

- se `lastFailedLoginAt` é nulo ou tem ≥ 15 min, a contagem recomeça em 1;
- senão, soma 1;
- ao chegar a 5, grava `lockedUntil = agora + 5 min`.

O sucesso, o desbloqueio e a reativação zeram os três campos.

*Alternativa considerada:* uma tabela `LoginAttempt` com uma linha por tentativa. É mais flexível
(auditoria por IP), mas cria uma tabela que cresce e exige limpeza, sem necessidade hoje.

### D2. E-mails inexistentes indistinguíveis por contador em memória
Para cumprir "não distinguir e-mail cadastrado de inexistente", os e-mails não cadastrados usam a
mesma regra num `Map<emailNormalizado, {count, last, lockedUntil}>` em memória:

- entradas expiram com a janela;
- o mapa tem um limite de tamanho, descartando as entradas mais antigas.

O `bcrypt.compare` continua rodando contra um hash fixo também para e-mail inexistente, para
igualar o tempo de resposta. As mensagens vêm de uma única função, nos dois caminhos.

*Limitação aceita:* com até 3 instâncias no Cloud Run, a contagem de um e-mail inexistente pode
variar entre instâncias. Isso é muito melhor que hoje, quando um e-mail inexistente nunca bloqueia.

*Alternativa considerada:* não mostrar as tentativas restantes. Foi descartada porque o cliente
aprovou o aviso.

### D3. Formato da resposta de falha
- **401:** `{ error: 'E-mail ou senha inválidos', tentativasRestantes: n }`.
- **429:** `{ error: 'Muitas tentativas falhas. Tente novamente em 5 minutos.', code: 'LOGIN_LOCKED' }`.

O frontend monta o texto "Restam n tentativas antes do bloqueio temporário." a partir do campo
`tentativasRestantes`. Os textos ficam constantes no backend e os campos podem ser testados.

### D4. Troca de senha devolve token
`change-password` passa a responder `{ message, token }`, com o token assinado pelo mesmo
`signToken`, já com `mustChangePassword: false`. `ChangePassword.tsx` grava o token antes de
chamar `refreshUser()`. Um helper `buildSessionPayload(user)` passa a ser usado pelo login e pela
troca de senha, para que os dois emitam a mesma estrutura.

### D5. Validade da sessão no cliente
Um helper `getTokenExpiry(token)` decodifica o `exp` do JWT, só o payload em base64 e sem
verificar a assinatura; ele serve só para a decisão de navegação, e quem autoriza continua sendo
o servidor. O helper é chamado:

- no `AuthContext`, antes do `/api/auth/me` (sessão vencida ⇒ logout local, sem chamada);
- num listener de `visibilitychange` (aba volta visível e a sessão venceu ⇒ logout e ir ao Login,
  preservando `from`).

### D6. Cache limpo nas fronteiras de sessão
O `queryClient` é exportado de um módulo próprio (`frontend/src/lib/queryClient.ts`), para o
`AuthContext` chamar `queryClient.clear()` no login e no logout.

*Alternativa considerada:* remontar o `QueryClientProvider` com uma `key` por usuário. Foi
descartada por ser menos explícita e remontar a árvore inteira.

### D7. Repetição por tipo de falha
`retry(failureCount, error)`:

- status 4xx ⇒ `false`;
- caso contrário, até 6 tentativas com atraso `min(1000·2^n, 8000)` (1, 2, 4, 8, 8, 8 s ≈ 31 s).

Os listeners de `online` e de `visibilitychange` chamam
`queryClient.refetchQueries({ type: 'active', predicate: q => q.state.status === 'error' })`.
O `refetchOnWindowFocus` global continua `false`, para não refazer telas inteiras a cada foco.

### D8. Registro diagnóstico
**Rota:** `POST /api/telemetria/falha-referencia`, sem `authRequired`.

- Corpo validado por um schema Zod em `shared`, recusado acima de 2 KB.
- Limite de frequência em memória por IP (`x-forwarded-for` do Cloud Run): 20 por 10 min, resposta
  429 acima disso.
- Grava `request.log.warn({ tipo: 'falha_referencia', ...payload })`. Não usa banco.
- Se houver Bearer válido, extrai o `userId` dele; senão usa o `userId` decodificado e informado
  pelo cliente, marcado como não verificado.

**Código de ocorrência:** 6 caracteres de um alfabeto sem ambiguidades (sem 0/O, 1/I), gerado no
cliente quando a falha é exibida. É enviado no registro e mostrado na mensagem.

**Versão da aplicação:** `import.meta.env` recebe `VITE_APP_VERSION`, preenchida no Cloud Build
com `$SHORT_SHA`; o padrão é `dev`.

*Alternativa considerada:* Sentry ou outro serviço externo. Foi descartada por exigir contrato e
tratamento de dados (LGPD) e por ser desproporcional a um único fluxo.

### D9. Aquecimento
`Login.tsx` dispara `fetch(API_URL + '/api/health')` no `useEffect` de montagem, ignorando o
resultado. Usa `fetch` e não `apiClient`, para não passar pelos interceptadores de sessão.

### D10. Desbloqueio
**Rota:** `PATCH /api/usuarios/:id/unlock`, com os mesmos `preHandler`s de
`deactivate`/`activate` e `canManageUser()` para o escopo (404 fora dele). Ela zera os três campos.

A listagem passa a expor `bloqueado: lockedUntil > agora`, para a interface mostrar o selo e o
botão.

## Risks / Trade-offs

- **[Endpoint público de log pode ser abusado]** → limite de tamanho e de frequência, só log (sem
  escrita em banco) e schema estrito.
- **[Contador em memória por instância (D2)]** → a diferença só aparece para e-mails
  inexistentes; o pior caso é um atacante ganhar algumas tentativas a mais, contra um alvo que não
  existe.
- **[`queryClient.clear()` no logout derruba as telas montadas]** → o logout já navega para o
  Login; as consultas da tela anterior são descartadas junto.
- **[A instrumentação pode não capturar o BUG-01 se a causa for anterior ao React]** → o código
  aparece em toda falha exibida. Se o cliente relatar o erro sem código, isso também é evidência
  (a falha foi em outro ponto).
- **[Mais 6 repetições aumentam a carga numa queda real]** → o intervalo crescente e o limite de
  8 s mantêm a carga baixa: são 4 listas na tela de abertura.

## Migration Plan

- Uma migration aditiva (`lastFailedLoginAt` anulável), compatível com a versão anterior, roda na
  subida do container.
- O rollback reverte o deploy; a coluna extra é ignorada pela versão anterior.
- `VITE_APP_VERSION=$SHORT_SHA` é adicionado ao passo de build do frontend no
  `cloudbuild.yaml`.
