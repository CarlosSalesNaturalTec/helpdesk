## 1. Backend

- [x] 1.1 `lib/causa-raiz.ts`: agregação dos rankings e da matriz (D2 a D5)
- [x] 1.2 `GET /api/reports/causa-raiz` com `resolveReportScope()` (D1)
- [x] 1.3 `lib/timbrado.ts` e PDF: fundo, margens, rodapé, cabeçalho sem logo, gráfico contido na página (D7)
- [x] 1.4 Script `backend/src/test-causa-raiz.ts`: isolamento por papel, agrupamentos, cortes, fechamento com o total, PDF com e sem timbrado

## 2. Frontend

- [x] 2.1 Seção "Causa-raiz" em Relatórios: três rankings e matriz, com estados de carga, erro e vazio (D6)

## 3. Deploy

- [x] 3.1 `_LETTERHEAD_PATH` no `cloudbuild.yaml`, `.env.example` e guia de fork em `docs/Deploy_GCP.md`

## 4. Documentação

- [x] 4.1 Atualizar `docs/manual/`: relatórios, gestor e diretor, administrador, deploy; `mkdocs build --strict`
- [x] 4.2 `CLAUDE.md`: rota, regras de agrupamento, timbrado e script

## 5. Verificação

- [x] 5.1 `npm run build` na raiz sem erros; scripts de fumaça das etapas anteriores sem regressão
- [x] 5.2 Navegador: Admin, Diretor e Gestor, celular; PDF inspecionado visualmente com e sem timbrado
