## Why

Itens MEL-02 e MEL-05 da RFC do Instituto SETES (11/11/2026), ambos de prioridade Alta:

- **MEL-02**: hoje o chamado aceita **um** anexo. Quem abre precisa escolher uma única evidência,
  e o restante chega depois por mensagem ou nem chega.
- **MEL-05**: o fechamento não tem onde guardar a **comprovação do serviço** (foto do reparo,
  laudo, planilha, ordem de serviço assinada). A rastreabilidade pedida pela auditoria fica fora do
  sistema.

Decisões do cliente (21/12/2026): os anexos **continuam públicos** (risco LGPD informado e aceito),
com limite de **até 5 arquivos por envio, 5 MB cada**.

## What Changes

- **Vários anexos por chamado.** Os anexos saem das quatro colunas do `Ticket` e passam para uma
  tabela própria, `TicketAttachment`, com a **origem** (abertura ou conclusão), quem enviou e quando.
  Uma migração copia os anexos atuais para a tabela nova; as colunas antigas ficam sem uso até uma
  limpeza futura.
- **Abertura com até 5 arquivos**, 5 MB cada. Depois de aberto, quem abriu pode acrescentar novos
  anexos e remover os que enviou, enquanto o chamado não estiver fechado. Some a ação "Substituir".
- **Comprovação na conclusão.** O modal "Marcar como Resolvido" ganha um campo opcional de arquivos.
  A equipe que atende (o técnico atribuído, a gestão da área, o Admin) também pode anexar comprovação
  depois, até o fechamento. Os arquivos aparecem numa seção "Comprovação" no detalhe.
- **Novos formatos**: DOC, XLS e XLSX, além de JPG, PNG, PDF e DOCX, nas duas origens.
- **Histórico**: anexos acrescentados ou removidos depois da abertura entram no histórico como
  edição, com quem fez e os nomes dos arquivos.
- **Listagem**: a coluna "Anexo" mostra a quantidade (📎 3) e leva ao detalhe.
- Manual (`docs/manual/`) atualizado.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `ticket-attachments`: vários anexos, origem, comprovação, novos formatos e remoção pelo autor do envio.
- `ticket-creation`: até 5 arquivos na abertura.
- `ticket-management`: coluna e seções de anexos no detalhe.
- `ticket-query`: forma dos anexos na API e escopo das novas rotas.

## Non-goals

- **Bucket privado e URL assinada**: o cliente decidiu manter os anexos públicos.
- **Comprovação obrigatória** para resolver: o campo é opcional.
- **Limite total de anexos por chamado**: o limite aprovado é por envio.
- **Remoção das colunas antigas** de anexo no `Ticket`: fica para uma etapa posterior, que recopia
  o que restar antes de apagar.
- Anexos em mensagens, miniaturas geradas no servidor e anexos no PDF do relatório.

## Impact

- **Banco**: tabela `TicketAttachment` e enum `AnexoOrigem`; migração compatível com a versão
  anterior (só cria e copia).
- **Backend**: `POST /api/tickets` aceita vários arquivos; novas rotas `POST /api/tickets/:id/anexos`
  e `DELETE /api/tickets/:id/anexos/:anexoId`; saem `PATCH` e `DELETE /api/tickets/:id/anexo`.
  A listagem devolve a contagem e o detalhe devolve a lista.
- **Frontend**: Abrir Chamado, Detalhes (seções Anexos e Comprovação, modal de resolução),
  listagem e cards.
- **Riscos**: mais arquivos públicos no bucket (aceito pelo cliente); a migração precisa terminar
  antes de o novo código atender, o que já é garantido pelo `migrate deploy` na subida.
