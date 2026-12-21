## Context

Ver `proposal.md`. O mecanismo de marca já separa produto e cliente:

- `APP_NAME` usa `||`: um valor vazio cai no padrão.
- `CLIENT_NAME` usa `??`: um valor vazio é intencional.
- Os nomes são compostos em `backend/src/lib/branding.ts`, `frontend/src/config.ts` e
  `frontend/vite.config.ts` (título do HTML).

Produção publica hoje `_APP_NAME=ISETES` e `_CLIENT_NAME=""`. A barra superior desenha a imagem
`horizontal` (com "SOLUTUS") seguida do texto `{APP_NAME} {CLIENT_NAME}`. O Login desenha a
`vertical` (com "SOLUTUS") e o `FULL_NAME`. O manual usa só `APP_NAME` como `site_name`.

## Goals / Non-Goals

**Goals:**
- Publicar "SOLUTOS — ISETES" em todas as superfícies sem mudar a arquitetura de marca.
- Eliminar o nome "SOLUTUS" de tudo o que o usuário vê.

**Non-Goals:**
- Novos ativos de logomarca (MEL-13).

## Decisions

### D1. Manter `APP_NAME` configurável, fixar o valor por política
O cliente quer o produto imutável, mas transformá-lo em constante exigiria mudar a spec e o código
de marca sem ganho real. Um fork que altere `_APP_NAME` estaria violando a política, e não o
código. A política fica escrita no `CLAUDE.md`, no `openspec/config.yaml`, no `cloudbuild.yaml`
(comentário ao lado da substituição) e na spec.

*Alternativa considerada:* uma constante `PRODUCT_NAME = 'SOLUTOS'`. Foi descartada por quebrar a
simetria com o frontend (Vite) e com o MkDocs, que leem o mesmo valor por variável de ambiente.

### D2. Padrões do repositório: "SOLUTOS" e "ISETES"
Este repositório é o do cliente ISETES. Um fork troca as substituições, não os padrões. O padrão do
cliente muda de "Instituto Setes" para "ISETES", para que o desenvolvimento local exiba o mesmo
que a produção.

### D3. Logomarca provisória: variante `mark`
`Layout.tsx` e `Login.tsx` trocam `horizontal`/`vertical` por `mark`, mantendo a cápsula escura
(requisito de legibilidade). Os ativos `horizontal` e `vertical` continuam no repositório e no
mapa de variantes, para a MEL-13 substituí-los por versões com "SOLUTOS" e voltar a usá-los sem
mudar o layout.

*Alternativa considerada:* editar as imagens atuais trocando o U por O. Foi descartada porque seria
um trabalho de arte provisório, que a MEL-13 descartaria logo.

### D4. Título do manual com o nome composto
O passo `build-docs` do `cloudbuild.yaml` passa a exportar `SITE_NAME`, composto em shell com a
mesma regra (cliente vazio ⇒ só o produto). O `mkdocs.yml` passa a `site_name: !ENV [SITE_NAME,
'SOLUTOS — ISETES']`. `APP_NAME` deixa de ser lido pelo MkDocs.

### D5. Modelo por fork documentado
Uma seção "Publicar para outro cliente (fork)" em `docs/Deploy_GCP.md`:

1. fork do repositório;
2. alterar `_CLIENT_NAME` e as demais substituições de infraestrutura (projeto, bucket, URLs);
3. não alterar `_APP_NAME`.

O `CLAUDE.md` troca "onboarding = novo deploy" por "onboarding = fork + novo deploy".

## Risks / Trade-offs

- **[O slug do PDF muda (`relatorio_isetes.pdf` → `relatorio_solutos_isetes.pdf`)]** → é
  esperado; registrar no manual, para quem automatiza o arquivamento dos relatórios.
- **[Símbolo sozinho é menos reconhecível que a logo com nome]** → o nome composto segue em texto
  ao lado; é provisório, até a MEL-13.
- **[Um fork altera `_APP_NAME` por engano]** → comentário explícito no `cloudbuild.yaml` e na
  seção de fork. Não há trava técnica, de propósito (D1).

## Migration Plan

- Só configuração e frontend: o deploy por merge em `main` publica tudo de uma vez.
- Rollback: reverter o commit (os valores voltam a ISETES/vazio).
