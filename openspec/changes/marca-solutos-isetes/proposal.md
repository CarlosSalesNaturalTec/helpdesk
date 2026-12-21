## Why

Em 21/12/2026 o cliente definiu a identidade do sistema: o **produto se chama SOLUTOS** e o
**cliente é ISETES**. O produto antes se chamava SOLUTUS e era escondido em produção. Para atender
outro cliente, faz-se um fork do repositório e troca-se só o nome do cliente; o do produto
permanece.

Hoje a produção faz o contrário: publica `APP_NAME=ISETES` com `CLIENT_NAME` vazio, justamente
para ocultar o produto (change `status-pendente-e-isetes`). Além disso, as logos horizontal e
vertical trazem a palavra "SOLUTUS" desenhada, que passaria a divergir do nome exibido.

## What Changes

- O nome do produto passa a ser **SOLUTOS**: é o padrão do código e o valor publicado.
- Produção publica o cliente **ISETES**: a interface, a aba, os e-mails, o PDF e o manual exibem
  "SOLUTOS — ISETES".
- O nome do cliente padrão do repositório passa de "Instituto Setes" para "ISETES".
- Até a logomarca nova (MEL-13), a barra superior e a tela de Login usam **só o símbolo**, sem
  texto, para não exibir "SOLUTUS" ao lado de "SOLUTOS".
- Documenta o **modelo por fork**: cada cliente é um fork que troca só as substituições de cliente
  no `cloudbuild.yaml`; o nome do produto não é alterado em forks.
- O nome do arquivo do PDF baixado muda junto (`relatorio_solutos_isetes.pdf`).

## Capabilities

### New Capabilities
<!-- nenhuma -->

### Modified Capabilities
- `core-ui`: a identidade publicada passa a "SOLUTOS — ISETES", com o nome do produto fixo por
  política; a logomarca exibida não pode trazer um nome diferente do configurado.

## Non-goals

- Criar a logomarca nova (MEL-13): esta change só evita a divergência até lá.
- Tornar o nome do produto uma constante no código, ou remover `APP_NAME`: o mecanismo atual é
  mantido e o valor é fixado por política e no deploy.
- Configuração de marca em tempo de execução ou multi-tenancy.
- Renomear identificadores de código, pacotes (`@helpdesk/*`), o serviço do Cloud Run ou o
  projeto GCP.

## Impact

- **Código (só os valores padrão):** `backend/src/lib/branding.ts`, `frontend/src/config.ts`,
  `frontend/vite.config.ts`, `mkdocs.yml`.
- **Frontend:** `components/Layout.tsx` e `pages/Login.tsx` passam a usar a variante `mark`.
- **Deploy:** `cloudbuild.yaml` (`_APP_NAME=SOLUTOS`, `_CLIENT_NAME=ISETES` e o título do manual).
- **Docs:** `CLAUDE.md`, `openspec/config.yaml`, `.env.example`, `docs/Deploy_GCP.md` (seção do
  modelo por fork) e a página inicial do manual.
- **Banco e API:** nenhuma mudança.
