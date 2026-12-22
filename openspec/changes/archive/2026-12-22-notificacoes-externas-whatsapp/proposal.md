## Why

Item MEL-12 da RFC do Instituto SETES (11/11/2026): quando um chamado é aberto, ninguém da equipe é
avisado. O Técnico só o descobre olhando a fila, o que não serve a uma UPA 24h.

Decisões do cliente (21/12/2026): avisar **todos os Técnicos e Gestores** da Unidade e do Tipo de
Ocorrência do chamado, por e-mail e WhatsApp (Z-API); cada pessoa pode desligar os próprios avisos de
WhatsApp; SMS fora.

## What Changes

- **Aviso de novo chamado** à equipe da fila: no sistema, por e-mail e por WhatsApp. Quem abriu não é
  avisado do próprio chamado.
- **Chamado que chega por transferência** passa a avisar a equipe de destino também por e-mail e
  WhatsApp (na E5 ficou só no sistema).
- **Preferência**: no sino, Técnicos e Gestores ligam ou desligam os próprios avisos de WhatsApp.
- **WhatsApp desconectado**: o Admin recebe um e-mail quando a instância cai, no máximo um por dia.
- **Publicação sem as credenciais**: o WhatsApp nasce desligado no deploy e é ligado por uma
  substituição, depois que os segredos da Z-API existirem. O e-mail vale desde já.
- Manual (`docs/manual/`) e guia de deploy atualizados.

## Capabilities

### New Capabilities

- `whatsapp-notifications`: avisos à equipe por WhatsApp, preferência individual e queda da instância.

### Modified Capabilities

- `in-app-notifications` e `email-notifications`: aviso de novo chamado à equipe da fila.
- `deploy-gcp`: credenciais da Z-API opcionais no pipeline.

## Non-goals

- SMS.
- WhatsApp para o Solicitante ou para os demais eventos (assumido, pendente, resolvido…).
- Desligar os avisos por e-mail ou no sistema.
- Receber mensagens pelo WhatsApp, ou confirmar entrega e leitura.
- Fila persistente de reenvio: um envio que falha é registrado, não repetido.
- Escalonamento por SLA ou por horário de plantão.

## Impact

- **Banco**: `User.avisosWhatsApp` (padrão ligado) e tabela `WhatsAppSituacao`. Migração aditiva.
- **Backend**: `services/whatsapp.ts`, notificações, e-mail, abertura e transferência;
  `GET|PATCH /api/notifications/preferencias`.
- **Frontend**: sino de notificações.
- **Infra**: `cloudbuild.yaml` (`_ZAPI_HABILITADO`) e três segredos no Secret Manager.
- **Terceiros**: a Z-API passa a receber o telefone da equipe e o resumo do chamado, sem a descrição.
