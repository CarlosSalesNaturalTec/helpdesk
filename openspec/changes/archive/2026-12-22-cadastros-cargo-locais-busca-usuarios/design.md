## Context

- **Local hoje** (`lib/local.ts`):
  - `Ticket.local` é texto livre (2–60), normalizado por `normalizeLocal()`.
  - `resolveLocal()` reaproveita a grafia já usada na Unidade.
  - `GET /api/tickets/locais` lista os valores distintos para um `<datalist>`.
  - `buildTicketTitulo()` compõe o título nas três rotas que o gravam (abertura com e sem anexo e
    `PATCH /:id/local`).
- **Usuários hoje**: `GET /api/usuarios` devolve um array com tudo o que `manageableUsersWhere()`
  permite, mais o próprio usuário, e só `Usuarios.tsx` o consome. A base de produção tem dezenas
  de usuários por Unidade e deve chegar a algumas centenas.

## Goals / Non-Goals

**Goals:** locais mantidos pela gestão, sem perder o histórico nem o título derivado; cargo com
grafia contida; busca útil em Usuários, respeitando o escopo existente.

**Non-Goals:** ver a proposta.

## Decisions

### D1. Modelo `Local` e `Ticket.localId`; o texto fica como cópia

```
Local { id, unidadeId → Unidade, nome VarChar(60), ativo, criadoEm, atualizadoEm }
Ticket.localId Int? → Local (SetNull), índice (localId)
```

- O nome é único por Unidade sem diferença de caixa. Fica garantido por índice único em
  `("unidadeId", lower("nome"))`, criado em SQL na migração, e por checagem na rota (409 com
  mensagem).
- `Ticket.local` continua sendo gravado: é o texto mostrado na listagem e usado no título. O
  vínculo serve à gestão e aos relatórios da E6.
- Renomear um local não reescreve chamados antigos (cópia histórica), o mesmo princípio de
  `Ticket.titulo`.

### D2. Resolução do local no servidor (fonte única em `lib/local.ts`)

`resolverLocalDoChamado({ localId?, local? }, unidadeId)` devolve `{ localId, texto }`:

- **`localId` informado**: tem de ser um local **ativo** da Unidade do chamado, senão 400. O
  texto é o nome do cadastro.
- **Só `local` (texto)**: normaliza. Se o texto coincidir, sem diferença de caixa, com um local
  ativo da Unidade, vincula a ele e usa a grafia do cadastro. Senão, grava como "Outro"
  (`localId` nulo, texto normalizado).

Com isso, um cliente antigo que só manda texto, ou outro canal, continua funcionando, e o "Outro"
que coincide com um local já cadastrado não fica solto. `resolveLocal()`, que olhava o histórico
de chamados, deixa de existir: a fonte do vocabulário passa a ser o cadastro.

As duas rotas de criação e `PATCH /:id/local` chamam a mesma função. A correção resolve contra a
Unidade **do chamado**, como hoje.

### D3. Permissões do cadastro

| Ação | Admin | Diretor / Gestor | Técnico / Solicitante |
|---|---|---|---|
| Listar ativos (`GET /api/locais`) | qualquer Unidade (`?unidadeId=`) | a própria | a própria |
| Listar com inativos e "Outros" | sim | a própria | — (403) |
| Criar, renomear, inativar, reativar | qualquer Unidade | a própria | — (403) |

Local de outra Unidade, para quem não é Admin, responde 404, pela convenção de escopo do
repositório. O Gestor mantém os locais da Unidade inteira, não só do seu Tipo de Ocorrência:
local é físico e não pertence a um setor (decisão §3).

### D4. Locais "Outro" e "Incluir no cadastro"

`GET /api/locais/outros?unidadeId=` devolve os textos distintos dos chamados da Unidade com
`localId` nulo, com a contagem de chamados de cada um e, se o cadastro já tem esse nome, o local
existente (`localExistente`).

Criar um local (`POST /api/locais`), seja pela ação "Incluir no cadastro" ou pelo formulário,
**vincula na mesma transação** os chamados da Unidade sem vínculo cujo texto coincide sem
diferença de caixa. A regra é uma só, e a lista de "Outros" se esvazia sozinha. O texto dos
chamados não muda (D1).

O mesmo vínculo ocorre em `PUT /api/locais/:id` quando o local termina ativo. Sem isso, um texto
cujo nome já está no cadastro ficaria preso em "Outros", porque incluí-lo daria 409: é o caso do
nome de um local inativo e dos chamados abertos pela revisão antiga durante o deploy. Para esses,
a tela oferece "Reativar no cadastro" ou "Vincular ao cadastro".

### D5. Carga inicial na migração

1. Cria a tabela e o índice.
2. Insere um `Local` por par (Unidade, texto sem diferença de caixa) dos chamados existentes. A
   grafia escolhida é a mais frequente, com desempate pela primeira em ordem alfabética.
3. Preenche `Ticket.localId` pelo mesmo casamento.

Um texto acima de 60 caracteres fica de fora, como "Outro": a coluna antiga comporta 100, embora a
aplicação nunca tenha aceito mais de 60, e a migração não pode derrubar o deploy.

Todos os locais nascem ativos. A gestão depois inativa o que for lixo. A migração é aditiva e
roda numa base de poucos milhares de chamados.

### D6. Seletor de local pesquisável

O componente `SeletorLocal` serve à abertura e à correção no detalhe:

- um campo de busca filtra a lista dos locais ativos da Unidade, sem diferença de caixa e de
  acentos;
- a lista é navegável por teclado;
- a última opção é sempre **"Outro (descrever)"**, que abre o campo de texto (2–60).

O componente envia `localId` ou `local`. Na correção, a lista é a da Unidade do chamado: o Admin
corrigindo outra Unidade vê a lista dela. O detalhe marca os chamados "Outro" com a etiqueta
"não cadastrado".

### D7. Cargo

- `User.cargo VarChar(60)?`. O irmão de `lib/local.ts` é `lib/cargo.ts`:
  - `normalizeCargo()` normaliza;
  - `resolveCargo()` reaproveita a grafia existente sem diferença de caixa.
- O vocabulário é **global**, não por Unidade: "Enfermeiro" é a mesma função em toda a rede, e o
  MEL-10 compara Unidades. Nome de função não é dado da Unidade.
- `GET /api/usuarios/cargos` (Admin, Diretor e Gestor) devolve os cargos distintos para o
  `<datalist>`.
- Só quem gerencia o usuário edita o cargo; na auto-edição, um cargo diferente do atual é recusado
  com 403. Na edição, o campo ausente mantém o cargo e o vazio o apaga.
- O detalhe do chamado inclui `solicitante.cargo`.

### D8. Listagem de usuários: filtros e paginação no servidor

`GET /api/usuarios` aceita os parâmetros abaixo e passa a responder
`{ itens, total, pagina, porPagina }`.

- `busca`:
  - nome e e-mail por `contains`, sem diferença de caixa;
  - CPF pelos dígitos, quando a busca só tem dígitos e pontuação ("Maria 2" não é CPF);
- `sectorId`, `cargo` (igualdade sem diferença de caixa), `role`;
- `situacao` = `ATIVO` | `INATIVO` | `BLOQUEADO` (bloqueado = `lockedUntil > now()`);
- `unidadeId` (só Admin);
- `pagina` (padrão 1) e `porPagina` (padrão 20, máximo 100).

Os filtros entram com `AND` sobre o `where` de escopo atual (`manageableUsersWhere()` ∪ o
próprio usuário), de modo que nenhum filtro alarga o escopo. Ordem: nome.

A interface aplica a busca com 300 ms de espera e guarda os filtros na URL, como na listagem
de chamados.

## Risks / Trade-offs

- **Janela de deploy**: o backend sobe antes do frontend.
  - A página Usuários antiga espera um array e fica sem lista por alguns minutos (só a gestão).
    Aceito.
  - A abertura antiga continua funcionando (D2: texto puro).
- **Carga inicial com grafias ruins**: a migração preserva o que existe. A limpeza é da gestão,
  que agora tem a tela para isso.
- **Índice funcional fora do `schema.prisma`**: o Prisma não declara `lower()`. O índice vive só
  na migração, com comentário no schema. Conferido com `prisma migrate diff`: o Prisma ignora
  índices por expressão e não propõe removê-lo. Fica anotado no `CLAUDE.md`.
