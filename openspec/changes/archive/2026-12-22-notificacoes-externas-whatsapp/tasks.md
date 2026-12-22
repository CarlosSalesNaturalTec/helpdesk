## 1. Banco e shared

- [x] 1.1 `User.avisosWhatsApp` e `WhatsAppSituacao`; migração aditiva
- [x] 1.2 `shared`: schema da preferência

## 2. Backend

- [x] 2.1 `services/whatsapp.ts`: telefone, situação, envio, alerta ao Admin (D2 a D6)
- [x] 2.2 E-mails de novo chamado e de WhatsApp desconectado
- [x] 2.3 `avisarFila()` na abertura e na transferência (D1)
- [x] 2.4 `GET|PATCH /api/notifications/preferencias`
- [x] 2.5 Script `backend/src/test-avisos-fila.ts`

## 3. Frontend

- [x] 3.1 Preferência no sino; ícone do novo aviso

## 4. Infra e documentação

- [x] 4.1 `cloudbuild.yaml`, `.env.example` e `docs/Deploy_GCP.md`
- [x] 4.2 Atualizar `docs/manual/`; `mkdocs build --strict`
- [x] 4.3 `CLAUDE.md` e cronograma

## 5. Verificação

- [x] 5.1 `npm run build`; scripts de fumaça das etapas anteriores sem regressão
- [x] 5.2 Navegador: aviso no sino e preferência, computador e celular
