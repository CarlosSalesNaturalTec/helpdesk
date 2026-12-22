## Context

`NotificationService` grava o aviso no banco e chama o `EmailService`, ambos fail-soft. A abertura não
avisava ninguém. A Z-API envia por um número conectado por QR Code; não é a API oficial da Meta.
O Cloud Run roda com `min-instances=0` e CPU só durante requisições.

## Goals / Non-Goals

**Goals:** avisar a equipe certa, sem atrasar demais nem derrubar a abertura, e publicável antes das
credenciais. **Non-Goals:** ver a proposta.

## Decisions

### D1. Uma só rotina para a fila

`avisarFila()` atende a abertura e a transferência: Técnicos e Gestores ativos da Unidade e do Sector
**atuais** do chamado, menos quem já foi avisado e quem agiu. Diretor e Admin não entram (decisão do
cliente). O aviso segue o mesmo recorte do isolamento: quem recebe já pode ver o chamado.

### D2. O envio é aguardado, com teto de tempo

A análise previa "dispara e esquece". No Cloud Run a CPU é cortada depois da resposta, e um envio solto
se perderia ou sairia minutos depois. A requisição espera o e-mail (até 3 s) e o WhatsApp (até 1,5 s de
situação + 3 s de envio) **em paralelo**. No caso comum isso custa algumas centenas de milissegundos.

*Alternativas descartadas*: CPU sempre alocada (custo fixo) e Cloud Tasks (infra nova para um aviso).

### D3. Situação da instância antes de enviar

`GET /status` antes de cada leva. `connected: false`, ou recusa 4xx (credencial ou assinatura), não
envia: mensagens represadas sairiam em rajada na reconexão, atrasadas e com risco de bloqueio do
número. Se a consulta falha por rede, tempo ou 5xx, a situação é desconhecida e o envio é tentado.
`smartphoneConnected` é ignorado: o envio não depende do celular ligado.

### D4. Alerta ao Admin

Uma linha em `WhatsAppSituacao` guarda a queda e o último alerta. A gravação condicional
(`alertadoEm` nulo ou com mais de 24 h) faz só uma instância do Cloud Run alertar. Em memória, cada
partida a frio repetiria o e-mail. Voltar a conectar zera a linha. A verificação ocorre quando há
aviso a enviar: não há agendador, e é quando a queda importa.

### D5. Conteúdo mínimo

Número, tipos, local, Unidade, urgência, autor e link. **A descrição não vai** ao WhatsApp nem ao
e-mail da equipe: pode citar pacientes, e a Z-API é um terceiro. Telefones, token e URL da instância
não entram nos logs.

### D6. Telefone

`User.telefone` tem 10 ou 11 dígitos; recebe o prefixo `55`. Cadastro antigo fora do formato é ignorado.
Telefone repetido recebe uma mensagem só.

### D7. Preferência no sino

Não há tela de perfil. A opção fica no rodapé do sino, só para Técnico e Gestor e só com o WhatsApp
configurado, para não oferecer um canal que ainda não existe.

### D8. Deploy antes das credenciais

`--set-secrets` com um segredo inexistente **derruba o deploy**. As três chaves só entram com
`_ZAPI_HABILITADO: 'true'`. Sem elas, o serviço não chama a rede.

## Risks / Trade-offs

- **Bloqueio do número pelo WhatsApp** → número dedicado, sem rajada na reconexão, opção de desligar.
- **Abertura até ~4,5 s mais lenta com a Z-API fora do ar** → teto por requisição; nunca falha.
- **Queda sem chamados novos não é percebida** → aceitável: ninguém deixou de ser avisado.
