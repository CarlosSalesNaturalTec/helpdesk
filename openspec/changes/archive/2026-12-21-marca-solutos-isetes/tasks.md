# Tasks

## 1. Valores de marca

- [x] 1.1 Trocar os padrões para "SOLUTOS"/"ISETES" em `backend/src/lib/branding.ts`, `frontend/src/config.ts` e `frontend/vite.config.ts`, preservando `||` para o produto e `??` para o cliente; verificar com `npm run build` na raiz e, no `npm run dev`, que a aba exibe "SOLUTOS — ISETES"
- [x] 1.2 Em `cloudbuild.yaml`, definir `_APP_NAME: SOLUTOS` (com comentário: "nome do produto — não alterar em forks") e `_CLIENT_NAME: ISETES`, removendo o comentário sobre o cliente vazio; verificar por leitura que as três etapas que consomem as substituições (deploy, frontend, docs) continuam recebendo os mesmos nomes
- [x] 1.3 Atualizar `.env.example` (padrões e exemplos); verificar com `grep -rn "SOLUTUS\|Instituto Setes"` fora de `openspec/changes/archive`, `docs/historico` e `docs/rfc-setes-2026-11`, que não pode retornar código nem configuração

## 2. Logomarca provisória

- [x] 2.1 Trocar a variante para `mark` em `components/Layout.tsx` e `pages/Login.tsx`, mantendo a cápsula escura; verificar no `npm run dev` (desktop e largura de celular) que nenhuma imagem com "SOLUTUS" aparece e que o símbolo fica legível sobre o tema claro
- [x] 2.2 Conferir que os ativos `horizontal`/`vertical` continuam no mapa de `BrandLogo.tsx` (reuso pela MEL-13); verificar que `npm run build --workspace=frontend` passa sem import órfão

## 3. Manual

- [x] 3.1 Compor `SITE_NAME` no passo `build-docs` do `cloudbuild.yaml` e trocar o `site_name` do `mkdocs.yml` para `!ENV [SITE_NAME, 'SOLUTOS — ISETES']` (D4); verificar com `SITE_NAME="SOLUTOS — ISETES" mkdocs build --strict` que o título sai certo
- [x] 3.2 Atualizar `docs/manual/` onde houver menção ao nome do sistema ou ao nome do arquivo do PDF (`relatorio_solutos_isetes.pdf`); verificar com `mkdocs build --strict`

## 4. Documentação do projeto

- [x] 4.1 Atualizar `CLAUDE.md` (Project Overview e Branding): produto SOLUTOS fixo, cliente ISETES, modelo por fork; verificar por leitura que não restam "SOLUTUS" nem "currently deployed as ISETES"
- [x] 4.2 Atualizar o `context` de `openspec/config.yaml` com a mesma regra; verificar com `openspec validate marca-solutos-isetes`
- [x] 4.3 Adicionar a seção "Publicar para outro cliente (fork)" em `docs/Deploy_GCP.md` (D5); verificar por leitura que os passos citam exatamente as substituições existentes no `cloudbuild.yaml`

## 5. Integração

- [x] 5.1 Com o backend local e `APP_NAME`/`CLIENT_NAME` padrão, gerar um PDF em Relatórios e conferir o cabeçalho "Relatório SOLUTOS — ISETES" e o arquivo `relatorio_solutos_isetes.pdf`; disparar uma notificação por e-mail em modo mock e conferir a assinatura no log
- [x] 5.2 Depois do deploy, conferir em produção a aba, a barra superior, o Login, o PDF e o título do manual — conferido em 21/12/2026 sem login: aba, Login (título e símbolo) e título do manual em "SOLUTOS — ISETES"; barra superior, PDF e e-mail conferidos no ambiente local com o mesmo código

## Workflow follow-up

- Quando a MEL-13 entregar a logomarca com "SOLUTOS", voltar às variantes `horizontal`/`vertical` (change própria).
- Arquivar com `/opsx:archive` depois da homologação.
