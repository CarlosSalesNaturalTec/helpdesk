## Context

Hoje o anexo é um conjunto de quatro colunas do `Ticket` (`anexoUrl`, `anexoNome`, `anexoTipo`,
`anexoTamanho`). Só quem abriu o chamado substitui ou remove esse anexo
(`PATCH`/`DELETE /api/tickets/:id/anexo`). A resolução (`PATCH /:id/status` → `RESOLVIDO`) é JSON e
não recebe arquivos. Os objetos ficam públicos no GCS, em `tickets/{ticketId}/{uuid}-{nome}`.
A E1 introduziu `canViewTicket`/`serviceAccessError` em `lib/rbac.ts`, que separam o direito de
autoria do direito de atendimento. Esta etapa reaproveita essa separação.

## Goals / Non-Goals

**Goals:**

- Até 5 arquivos por envio, 5 MB cada, em qualquer origem.
- Separar os anexos de abertura dos de conclusão, com autor e data.
- Permitir comprovação no próprio ato de resolver e também depois, até o fechamento.
- Migrar os anexos existentes sem perda e sem quebrar a versão anterior durante o deploy.

**Non-Goals:** ver a proposta (URL assinada, comprovação obrigatória, limite total, remoção das
colunas antigas).

## Decisions

### D1. Tabela `TicketAttachment`

```prisma
enum AnexoOrigem { ABERTURA CONCLUSAO }

model TicketAttachment {
  id           Int         @id @default(autoincrement())
  ticketId     Int
  ticket       Ticket      @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  origem       AnexoOrigem
  url          String
  nome         String
  tipo         String
  tamanho      Int
  enviadoPorId Int
  enviadoPor   User        @relation(fields: [enviadoPorId], references: [id])
  criadoEm     DateTime    @default(now())
  @@index([ticketId, origem])
}
```

Uma tabela e não um JSON no `Ticket`: cada arquivo tem autor e permissão de remoção próprios, e a
listagem precisa só da contagem (`_count`), sem carregar os metadados.

### D2. Migração compatível

A migração cria o enum e a tabela e copia os anexos atuais:
`INSERT INTO "TicketAttachment" (...) SELECT id, 'ABERTURA', "anexoUrl", ... , "solicitanteId", "criadoEm" FROM "Ticket" WHERE "anexoUrl" IS NOT NULL`.
As colunas antigas **ficam**: a versão anterior, que ainda atende durante a troca de revisão do
Cloud Run, continua funcionando. O novo código não lê nem escreve nelas. Um anexo gravado pela
versão antiga nessa janela fica só nas colunas antigas. A etapa que remover as colunas deve recopiar
os remanescentes (`WHERE NOT EXISTS`) antes do `DROP`. Isso fica registrado aqui e no `CLAUDE.md`.

### D3. Tipos e limites centralizados no `shared`

`shared` passa a exportar `ANEXO_TIPOS_PERMITIDOS`, `ANEXO_TIPOS_LABEL`, `ANEXO_EXTENSOES`
(para o `accept` do input), `ANEXO_MAX_BYTES = 5 MB`, `ANEXO_MAX_POR_ENVIO = 5` e o
`AnexoOrigemEnum`. `backend/src/lib/attachment.ts` e as telas importam daí, eliminando as listas
duplicadas de hoje. Tipos novos:

- DOC: `application/msword`;
- XLS: `application/vnd.ms-excel`;
- XLSX: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.

Os três valem nas duas origens. Uma regra por origem complicaria a mensagem de erro sem ganho real.

No servidor, o plugin multipart passa a ter `limits.files = 5`. O excesso dispara um `FilesLimitError`,
que vira 400 "Envie no máximo 5 arquivos por vez". O mesmo vale para um arquivo acima de 5 MB
(`RequestFileTooLargeError` → 400 com a mensagem atual). Hoje esse caso chega truncado à validação.

### D4. Rotas

| Rota | Quem | Quando |
|---|---|---|
| `POST /api/tickets` (campo `anexos`, repetível; `anexo` legado aceito) | quem abre | criação |
| `POST /api/tickets/:id/anexos` com `origem=ABERTURA` | o autor do chamado | status ≠ FECHADO |
| `POST /api/tickets/:id/anexos` com `origem=CONCLUSAO` | equipe com direito de atendimento; Técnico só se atribuído | EM_ANDAMENTO, AGUARDANDO ou RESOLVIDO |
| `DELETE /api/tickets/:id/anexos/:anexoId` | quem enviou aquele arquivo | status ≠ FECHADO |

As respostas seguem a convenção da E1:

- **404** quando `canViewTicket` é falso;
- **403** quando o usuário vê o chamado mas não tem o direito ("Apenas quem abriu o chamado anexa
  arquivos à abertura" ou "A comprovação é anexada pela equipe que atende o chamado");
- **422** em chamado fechado ou fora do status aceito.

`PATCH` e `DELETE /api/tickets/:id/anexo` saem. A substituição vira remover e acrescentar, e o
frontend é publicado no mesmo pipeline.

**Atomicidade.** Os arquivos sobem primeiro; se qualquer upload falhar, os que já subiram são
apagados e a rota responde 502 sem gravar nada. Na criação, o chamado continua sendo criado antes,
porque o id compõe o caminho; uma falha apaga os uploads e o chamado, como hoje. Um helper único
em `lib/attachment.ts` (`lerArquivosMultipart`, `enviarAnexos`) atende as duas rotas.

### D5. Resolver com comprovação

O modal "Marcar como Resolvido" ganha um seletor de até 5 arquivos. O frontend envia primeiro
`POST /:id/anexos` (origem CONCLUSAO) e só depois `PATCH /:id/status`.

- Se o envio falhar, o chamado **não** é resolvido e o erro aparece no modal.
- Se a resolução falhar depois do envio, a comprovação fica gravada e a nova tentativa só resolve.

Alternativa descartada: tornar `/status` multipart. Isso misturaria a máquina de estados com upload,
e a comprovação posterior precisaria de rota própria de qualquer forma.

### D6. Histórico

- A abertura registra os nomes em `ABERTURA.content.anexos`.
- Acréscimos e remoções posteriores geram `EDICAO` com
  `{ campo: 'anexos', origem, de, para, editadoPor }`:
  - acréscimo: `de: null`, `para: "foto1.jpg, laudo.pdf"`;
  - remoção: `de: "foto1.jpg"`, `para: null`.

Assim continua valendo o contrato genérico do `EDICAO`, e a linha do tempo mostra "Comprovação
anexada por X" ou "Anexo removido por X".

### D7. Forma na API

- A listagem troca os quatro campos por `anexosCount` (via `_count`).
- O detalhe devolve `anexos: [{ id, origem, url, nome, tipo, tamanho, criadoEm, enviadoPor: { id, nome } }]`,
  ordenado por `criadoEm`.

### D8. Interface

- **Abrir Chamado**: input `multiple`; lista dos selecionados com remover; validação local de tipo,
  tamanho e quantidade.
- **Detalhes**: seção "Anexos" (abertura) e seção "Comprovação" (conclusão, só quando houver
  arquivo ou direito de anexar).
  - Imagens aparecem como **miniaturas** que abrem o original em nova aba. Com vários arquivos, a
    imagem em tamanho original empilhada tornaria a página longa demais.
  - PDF abre em nova aba; DOC/DOCX/XLS/XLSX baixam.
  - Cada item mostra quem enviou e, para quem enviou, o botão remover.
  - O autor vê "+ Adicionar anexos"; a equipe vê "+ Anexar comprovação".
- **Listagem e card**: "📎 N" com link para o detalhe, ou "—".

## Risks / Trade-offs

- **[Mais arquivos públicos]** Multiplica a exposição já aceita pelo cliente. → Mitigação: o
  registro da decisão fica na análise; a troca para URL assinada pode ser feita depois, sem mudar o
  modelo (troca só a geração da URL).
- **[Janela do deploy]** Um anexo gravado pela revisão antiga não aparece na nova. → Mitigação: a
  janela é de segundos e a limpeza futura recopia (D2).
- **[Mudança de comportamento: miniatura]** Quem estava acostumado à imagem grande no detalhe
  precisa de um clique. → Mitigação: miniatura com tamanho razoável e indicação no manual.

## Migration Plan

1. O deploy aplica a migração na subida, que só cria e copia (idempotente pelo `WHERE`).
2. Verificar em produção que a contagem de `TicketAttachment` é igual à de tickets com
   `anexoUrl` não nulo.
3. Rollback: a versão anterior ignora a tabela nova e continua lendo as colunas, que não foram
   tocadas. Os anexos enviados depois do deploy só existiriam na tabela nova.

## Open Questions

Nenhuma. Os limites e a publicidade foram decididos pelo cliente em 21/12/2026.
