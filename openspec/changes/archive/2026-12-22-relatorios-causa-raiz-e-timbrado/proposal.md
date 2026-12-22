## Why

Itens MEL-10 e MEL-11 da RFC do Instituto SETES (11/11/2026). A tela de Relatórios diz quantos chamados
houve, mas não **onde** nem **de quem** eles vêm, que é o que a gestão precisa para atacar a causa dos
problemas repetidos. E o PDF, que circula como documento do Instituto, sai sem o papel timbrado.

Decisões do cliente (21/12/2026): as análises entram só na tela nesta leva; o PDF leva só o timbrado do
Instituto, sem a logo do sistema; enquanto o original em alta não chega, usa-se a imagem disponível.

## What Changes

- **Seção "Causa-raiz"** na tela de Relatórios, com os mesmos filtros e o mesmo escopo dos cartões:
  - ranking dos **Locais** com mais chamados;
  - ranking dos **Solicitantes** e das **Funções**;
  - matriz **Local × Tipo de Problema** (mapa de calor).
- **Papel timbrado no PDF**: fundo de todas as páginas, com margens que preservam o cabeçalho e o rodapé
  institucionais. Com o timbrado, a logo do sistema sai do cabeçalho.
- **Timbrado configurável por deploy** (`LETTERHEAD_PATH`). Sem ele, o PDF mantém o layout atual.
- O gráfico do PDF passa a ser reduzido para caber na página, em vez de poder passar do fim dela.
- Manual (`docs/manual/`) atualizado.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `reports-metrics`: rankings e matriz de causa-raiz.
- `reports-pdf`: papel timbrado configurável e gráfico contido na página.

## Non-goals

- Levar a causa-raiz para o PDF: segunda etapa, por decisão do cliente.
- Abrir a listagem de chamados a partir de um item do ranking.
- Exportar os rankings em planilha.
- Tela para o Admin trocar o timbrado: é configuração de deploy, como o nome do cliente.
- Unificar funções escritas de formas diferentes ("Enf." e "Enfermeiro"): corrige-se no cadastro.

## Impact

- **Banco**: sem migração.
- **Backend**: `GET /api/reports/causa-raiz`, `lib/causa-raiz.ts`, `lib/timbrado.ts`, `reports.ts` e o
  arquivo do timbrado em `backend/src/assets/`.
- **Frontend**: seção nova em `Relatorios.tsx`.
- **Deploy**: substituição `_LETTERHEAD_PATH` no `cloudbuild.yaml`.
- **Documentação**: manual, `docs/Deploy_GCP.md`, `.env.example` e `CLAUDE.md`.
