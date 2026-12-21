## Why

O relatório do Instituto SETES (11/11/2026) classifica dois defeitos como críticos, porque
impedem a abertura de chamados numa UPA 24h:

- **BUG-01:** os seletores de Tipo de Ocorrência e Tipo de Problema não carregam no primeiro
  acesso do dia.
- **BUG-02:** contas são bloqueadas por 15 min depois de "pouquíssimas" tentativas.

As duas causas estão confirmadas:

- **BUG-02:** o contador de falhas nunca zera com o tempo.
- **BUG-01:** os logs do Cloud Run mostram rajadas de 403 `PASSWORD_CHANGE_REQUIRED` nas listas
  da abertura de chamado. A troca de senha não emite um token novo, e o token antigo, ainda
  marcado, segue em uso. Acontece sempre que o usuário entra com uma senha definida pela T.I.
- A partida a frio foi descartada: nenhuma 5xx em 2 meses
  (`docs/rfc-setes-2026-11/analise-viabilidade-cronograma.md`).

Esta change corrige as duas causas e endurece a sessão contra 401 em rajada (também visto nos
logs). Traz ainda um registro diagnóstico para a próxima ocorrência.

## What Changes

- A troca de senha emite uma sessão nova; o usuário segue sem sair e entrar.
- Bloqueio (parâmetros aprovados): só contam as falhas dos últimos 15 min. Cinco falhas bloqueiam
  por **5 min**, e a mensagem informa as tentativas restantes.
- Botão **"Desbloquear"** em Usuários (Administrador, Diretor e Gestor, dentro da matriz de
  papéis).
- A sessão vencida é detectada ao abrir ou retomar a aplicação: o usuário vai ao Login sem
  disparar consultas.
- O cache de dados é descartado no login e no logout.
- Repetição de leituras: nada em 4xx; ~30 s em erro de rede ou 5xx; nova tentativa quando a rede
  ou a aba voltam.
- A tela de Login aquece o backend ao abrir.
- Uma falha ao carregar uma lista de referência gera um registro diagnóstico no servidor e mostra
  um **código de ocorrência** ao usuário.

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `auth`: parâmetros da proteção contra força bruta; sessão nova após troca de senha; sessão
  vencida na retomada; cache não atravessa sessões.
- `user-management`: desbloqueio manual de conta.
- `core-ui`: repetição por tipo de falha e na retomada; aquecimento do backend no Login.
- `ticket-creation`: código de ocorrência e registro diagnóstico na falha de carregamento.

## Non-goals

- Refresh token ou mudança dos 15 min de validade do token.
- `--min-instances=1`, ou tirar `prisma migrate deploy` do `CMD` (decisões de custo e de deploy).
- Persistir os registros diagnósticos em banco ou num painel: eles vão para o log do Cloud Run.
- Bloqueio por IP ou captcha.

## Impact

- **Backend:** `routes/auth.ts`, `routes/usuarios.ts` (desbloqueio) e uma rota pública de
  diagnóstico, com limite de tamanho e de frequência.
- **Banco:** migration que adiciona `User.lastFailedLoginAt` (anulável).
- **Frontend:** `api/client.ts`, `context/AuthContext.tsx`, `App.tsx`, `pages/Login.tsx`,
  `pages/ChangePassword.tsx`, `pages/AbrirChamado.tsx` e a tela de Usuários.
- **Shared:** o schema do registro diagnóstico.
- **Docs:** `docs/manual/operacao/acesso-e-seguranca.md` e as páginas de perfil.
