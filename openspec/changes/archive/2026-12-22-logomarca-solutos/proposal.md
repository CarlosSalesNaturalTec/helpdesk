## Why

Item MEL-13 da RFC do Instituto SETES (11/11/2026): a logo atual, neon e em degradê, não conversa com a interface nem com
a marca do Instituto, e traz o nome antigo desenhado. O cliente aprovou o caminho B + D (atendimento, com as curvas e as
cores do Instituto). Entre os três esboços, foi escolhido o 3: um balão com o ✓ feito de folhas.

## What Changes

- Logo nova na barra superior (horizontal), no Login (vertical) e na troca de senha (símbolo), sem a cápsula escura.
- Ícone da aba, ícone do celular, logo do manual e logo do PDF sem timbrado.
- Ativos em SVG no lugar de PNG/WebP.
- Com um nome de produto diferente de "SOLUTOS", as telas usam o símbolo com o nome em texto.

## Capabilities

### New Capabilities

### Modified Capabilities

- `core-ui`: a logomarca é legível sobre fundo claro e traz o nome vigente.

## Non-goals

- Mudar as cores da interface.
- Logo do sistema no PDF com timbrado: o cliente decidiu só pelo timbrado.
- Tema escuro.

## Impact

- **Frontend**: `BrandLogo`, `Layout`, `Login`, `ChangePassword`, ícones e `index.html`.
- **Backend**: `logo-print.png` e a proporção dela em `reports.ts`.
- **Manual**: logo e favicon.
