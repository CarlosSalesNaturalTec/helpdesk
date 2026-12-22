## ADDED Requirements

### Requirement: Credenciais da Z-API opcionais no pipeline
O pipeline SHALL publicar o backend sem as credenciais da Z-API enquanto a substituição `_ZAPI_HABILITADO` não for `true`, e SHALL ligá-las a partir do Secret Manager quando for.

#### Scenario: Deploy antes das credenciais
- **WHEN** os segredos da Z-API não existem e `_ZAPI_HABILITADO` é `false`
- **THEN** o deploy é concluído e o sistema funciona sem o WhatsApp

#### Scenario: WhatsApp ligado
- **WHEN** os três segredos existem e `_ZAPI_HABILITADO` é `true`
- **THEN** o Cloud Run recebe `ZAPI_INSTANCE_ID`, `ZAPI_TOKEN` e `ZAPI_CLIENT_TOKEN`
