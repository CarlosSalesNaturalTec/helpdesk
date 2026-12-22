## Why

O item 2.3.3 (MEL-12) do relatório do Instituto SETES pede aviso externo aos técnicos quando um chamado é "aberto **ou
atribuído**". A E7 cobriu a abertura e a transferência; na atribuição a um técnico, só saem o aviso no
sistema e o e-mail.

## What Changes

- Quem recebe um chamado por atribuição passa a ser avisado também por WhatsApp, com o mesmo resumo
  dos demais avisos, sem a descrição.
- Vale a preferência individual já existente. Quem atribui o chamado a si mesmo não recebe.
- No sino, a opção passa a se chamar "Receber avisos de chamados por WhatsApp".

## Capabilities

### Modified Capabilities
- `whatsapp-notifications`: aviso também na atribuição.

## Impact

`services/notification.ts`, `routes/tickets.ts`, `NotificationBell.tsx`, manual. Sem migração.

## Non-goals

- Avisar o solicitante por WhatsApp.
- WhatsApp quando o próprio técnico assume o chamado.
- Ligar o WhatsApp, que depende das credenciais.
