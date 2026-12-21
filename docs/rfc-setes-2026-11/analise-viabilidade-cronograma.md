# RFC Instituto SETES (11/11/2026): análise de viabilidade e cronograma

> Documento interno. Fonte: "Relatório Técnico de Diagnóstico, Correções e Melhorias", emitido pelo
> Setor de T.I. do Instituto SETES / UPA 24h e assinado em 11/11/2026 (2 bugs + 13 melhorias).
> Observações da equipe aplicadas: 2.3.2 segue o papel timbrado do próprio relatório; 2.3.3 usa a
> Z-API para o WhatsApp; 2.4.1 entra só como listagem de sugestões para aprovação
> (ver `proposta-logomarca.md`).
>
> Para enviar ao cliente: `questionario-decisoes-cliente.md` (decisões da §3, em linguagem não
> técnica) e `proposta-logomarca.md`. Referência do timbrado extraído do PDF:
> `timbrado-referencia.jpg`.

## 1. Veredito geral

Todos os itens são viáveis na arquitetura atual. Nenhum exige trocar de stack. Três itens pedem
uma **decisão do cliente** antes de começar (MEL-01, MEL-04, MEL-12/SMS). Um quarto (MEL-05)
traz um **risco de LGPD** que já existe hoje e que esta leva agrava.

| Cód. | Item | Viável? | Esforço | Risco | Bloqueio |
|---|---|---|---|---|---|
| BUG-01 | Loop "Carregando" no 1º login | ✅ causa achada | P (0,5 d) | baixo | — |
| BUG-02 | Bloqueio indevido de login (15 min) | ✅ causa achada | P (1 d) | baixo | parâmetros (§3) |
| MEL-01 | Tirar a urgência do Solicitante | ✅ | P (1,5 d) | baixo | valor padrão (§3) |
| MEL-02 | Vários anexos na abertura | ✅ | M (3 d) | médio (migração) | — |
| MEL-03 | Data/hora de resolução editável | ✅ | P (1,5 d) | médio (afeta TMR) | — |
| MEL-04 | Reatribuir para outro setor/unidade | ✅ | M (3 d) | **alto** (isolamento) | regras (§3) |
| MEL-05 | Anexo de comprovação na conclusão | ✅ | P (1,5 d) | **LGPD** | depende do MEL-02 |
| MEL-06 | Gestor/Diretor/Técnico abrem chamado | ✅ | P (1,5 d) | médio (escopo) | — |
| MEL-07 | Função/Cargo no usuário | ✅ | P (1,5 d) | baixo | — |
| MEL-08 | Cadastro de Locais | ✅ | M (3 d) | médio (migração) | — |
| MEL-09 | Busca e filtros em Usuários | ✅ | P (1 d) | baixo | MEL-07 (filtro Função) |
| MEL-10 | Dashboard de causa-raiz | ✅ | G (4 d) | baixo | MEL-07, MEL-08 |
| MEL-11 | Papel timbrado no PDF | ✅ | P (1,5 d) | baixo | arquivo em alta (§3) |
| MEL-12 | Alertas por e-mail / WhatsApp / SMS | ✅ e-mail e WhatsApp · ⚠️ SMS | G (4 d) | médio (Z-API) | contrato Z-API; SMS (§3) |
| MEL-13 | Redesign da logo | ➖ só proposta | P (0,5 d) | — | aprovação do cliente |

**Total estimado:** ~32 dias úteis de desenvolvimento (inclui manual do usuário e verificação de
cada mudança), mais homologação do cliente. Cerca de 7 semanas com uma pessoa.

## 2. Análise item a item

### BUG-01: loop de carregamento no primeiro login. Causa confirmada.

No primeiro acesso o usuário é obrigado a trocar a senha. O token de acesso (JWT) guarda
`mustChangePassword: true`. A rota `POST /api/auth/change-password` atualiza o banco, mas **não
emite um token novo**: o frontend segue com o token antigo, e todas as rotas protegidas por
`requirePasswordChange` (Tipos de Ocorrência, Tipos de Problema, locais e outras) respondem
`403 PASSWORD_CHANGE_REQUIRED`. Só `/api/auth/me` passa, porque não tem esse guard, e por isso a
tela parece "logada". Um novo login emite um token limpo, e é por isso que o contorno funciona.

- `backend/src/routes/auth.ts`: a troca de senha não reassina o token.
- `frontend/src/pages/ChangePassword.tsx`: chama só `refreshUser()`, que não troca o token.

**Correção:** a troca de senha devolve um token novo e o frontend o grava antes de redirecionar.
O print do cliente ("Não foi possível carregar…") já é a mensagem da change
`abrir-chamado-dropdowns-resilientes`: ela tornou o erro visível, mas não tratou a causa.

### BUG-02: bloqueio indevido. Causa confirmada.

Em `auth.ts`, `failedLoginAttempts` **só volta a zero num login bem-sucedido**. Não existe janela
de tempo. Quatro erros espalhados por semanas mais um erro hoje somam cinco, e a conta fica
bloqueada por 15 minutos. Isso explica as "pouquíssimas tentativas". Há mais dois agravantes:

1. O contador é por e-mail, então qualquer pessoa que digite o e-mail de outra bloqueia essa conta.
2. Durante o bloqueio, **nem a senha correta entra**, porque a checagem de `lockedUntil` vem antes
   da checagem da senha.

**Proposta:** contar só as falhas de uma janela deslizante (por exemplo, 15 min), mostrar as
tentativas restantes, reduzir o bloqueio e dar ao Admin, ao Gestor e ao Diretor um botão
"Desbloquear" na tela de Usuários. A proteção contra força bruta continua.

### MEL-01: urgência fora do Solicitante

`Ticket.urgencia` é **NOT NULL** e obrigatória no schema compartilhado. Hoje **não existe rota
para alterar a urgência depois da abertura**, então a triagem precisa de um
`PATCH /:id/urgencia` novo, com histórico `EDICAO`. O tipo `EDICAO` já é genérico e foi pensado
para isso. A urgência continua visível para quem abre chamados como Técnico, Gestor ou Diretor
(MEL-06).

Falta decidir o valor inicial (§3). A recomendação é deixar a coluna anulável e exibir
"A classificar", com o filtro e o relatório tratando o vazio.

### MEL-02 e MEL-05: vários anexos e comprovação na conclusão

Hoje o anexo fica em 4 colunas do próprio `Ticket`. O desenho proposto é uma tabela
`TicketAttachment` com `origem` (ABERTURA, CONCLUSAO), `enviadoPorId` e os metadados. Uma migração
copia os anexos já existentes para a tabela nova. Os dois itens compartilham essa base, então
entram juntos.

- MEL-05 acrescenta XLS/XLSX à lista branca (`lib/attachment.ts`), o upload no modal de
  "Resolver" e a exibição em uma seção "Comprovação" no detalhe do chamado.
- Limites sugeridos: 5 MB por arquivo e até 5 arquivos por envio.

> ⚠️ **Risco LGPD (já existe hoje, e o MEL-05 o agrava).** Os objetos no GCS são **públicos**:
> quem tiver a URL baixa o arquivo, sem login. Numa UPA, fotos de reparo e ordens de serviço
> assinadas podem expor pessoas e dados de pacientes. A recomendação é tornar o bucket privado e
> servir os anexos por **URL assinada de curta duração**, gerada depois da checagem de escopo.
> Isso pode ser feito nesta mesma etapa, por ~1 dia a mais.

### MEL-03: data/hora real de resolução

Hoje o TMR do relatório vem do `criadoEm` do histórico `MUDANCA_STATUS → RESOLVIDO`
(`reports.ts`, CTE `resolvido_times`). A proposta é criar a coluna `Ticket.resolvidoEm`, preenchida
no modal de resolução (padrão: agora; editável), e fazer as consultas de TMR/SLA lerem dela. Para
os chamados antigos, cair no valor do histórico.

Validações: não pode ser futura nem anterior à abertura (ou à atribuição). O histórico guarda as
duas horas, a informada e a do clique, para auditoria. Uma reabertura limpa o campo.

### MEL-04: transferir para outro setor ou unidade (item mais sensível)

Hoje `reassign-candidates` e `reassign` filtram pela **mesma** unidade e pelo mesmo setor do
chamado. Transferir significa **mudar o `unidadeId`/`sectorId` do chamado**: o destino passa a
vê-lo e a origem deixa de ver. Isso atende ao isolamento sem exceções no RBAC. O Tipo de Problema
pertence ao setor, então a transferência exige escolher um Tipo de Problema do setor de destino.
O chamado volta para a fila (ABERTO, sem técnico) ou vai direto a um técnico do destino.

As regras de quem pode transferir e para onde ficam para o cliente (§3). O histórico
`REATRIBUICAO` passa a registrar de/para unidade e setor. Os testes de isolamento precisam cobrir
esse caso.

### MEL-06: abertura de chamado por todos os perfis

O backend **já aceita**: `POST /api/tickets` não tem gate de papel. O bloqueio é só no frontend
(`App.tsx` e `Layout.tsx`). O trabalho real está na visibilidade: o escopo do Técnico e do Gestor
é unidade + setor (`scopeWhere`), e um técnico de TI que abre um chamado para a Manutenção **não
veria o próprio chamado**.

Proposta: uma aba "Meus chamados" para todos os perfis (`solicitanteId = eu`) e acesso ao detalhe
quando o usuário é o solicitante do chamado, com fechamento e avaliação valendo para ele. Isso
mexe em `rbac.ts`, que é o centro do isolamento, e pede uma revisão cuidadosa.

Hoje o fechamento com avaliação depende do **papel**, não da autoria:
`DetalhesChamado.tsx` usa `canClose = isSolicitante && ticket.solicitanteId === user.id`. A rota
`PATCH /:id/close` já checa só a autoria, então basta alinhar a tela à regra "quem abriu fecha". As notificações ao
solicitante (RESOLVIDO, PENDENTE) também precisam chegar a quem abriu, mesmo quando não tem o
papel de Solicitante.

### MEL-07: Função/Cargo

Recomendação: um **cadastro gerenciável** de funções (tabela `Funcao`, CRUD do Admin) em vez de
texto livre. Texto livre fragmenta as métricas do MEL-10 ("Enfermeiro", "enfermeira", "Enf.").
O campo é opcional no usuário e começa com a lista citada pelo cliente.

### MEL-08: cadastro de Locais

Hoje `Ticket.local` é texto livre por unidade, com sugestões (`GET /api/tickets/locais` e
`resolveLocal()`). A proposta é criar a entidade `Local` (por Unidade, com `ativo`), com CRUD para
Admin, Gestor e Diretor no escopo de cada um. A abertura passa a usar um select pesquisável.

- **Migração:** os locais distintos já gravados viram o cadastro inicial. O chamado guarda
  `localId` e mantém o texto como cópia histórica.
- `buildTicketTitulo()` e `PATCH /:id/local` continuam sendo a fonte única da regra do título.

Falta decidir se o Solicitante ainda pode digitar um local fora da lista (recomendação: não; usar
um item "Outro" com descrição).

### MEL-09: busca e filtros em Usuários

Busca por nome, e-mail ou CPF e filtros por Tipo de Ocorrência, Função, Status e Papel, com
paginação no servidor. A lista deve continuar respeitando o escopo da change
`usuarios-permissoes-por-papel`.

### MEL-10: dashboard de causa-raiz na aba Relatórios

Três visões novas, reaproveitando `resolveReportScope()` (escopo único entre a tela e o PDF):

- (a) ranking de Locais;
- (b) ranking de Solicitantes e de Funções;
- (c) matriz Local × Tipo de Problema (mapa de calor).

Depende do MEL-07 e do MEL-08 para ter dados limpos, por isso entra depois deles. Falta decidir
se as visões também entram no PDF; a recomendação é entrar numa segunda etapa.

### MEL-11: papel timbrado no PDF

Viabilidade confirmada. O timbrado do relatório do cliente é **uma única imagem de página inteira**
(JPEG 1055×1491, A4) com o cabeçalho nos ~15% de cima e o rodapé nos ~20% de baixo, com o miolo
branco. Ela foi extraída do PDF anexo.

No PDFKit, a imagem vira o fundo de cada página (`bufferPages` já está ativo). Mudanças:

- margens de ~115 pt em cima e ~160 pt embaixo;
- a numeração de página sobe para cima do rodapé institucional;
- o relatório fica com mais páginas, porque cada uma tem menos área útil.

Para manter a regra de "um deploy por cliente" (Branding), o timbrado deve ser um **ativo
configurável por deploy** (por exemplo, `LETTERHEAD_PATH`), com fallback para o layout atual
quando não houver arquivo.

⚠️ A imagem tem só ~128 ppi e fica levemente borrada na impressão. Vale pedir ao cliente o
arquivo original em alta resolução (PDF/PNG ≥ 300 ppi).

### MEL-12: notificações externas (e-mail, WhatsApp via Z-API, SMS)

- **E-mail:** a infraestrutura já existe (SendGrid, fail-soft com timeout de 3 s). Falta um evento
  **"novo chamado aberto"**. Hoje só a atribuição notifica o técnico. Os destinatários são os
  Técnicos e Gestores ativos da unidade + setor do chamado.
- **WhatsApp (Z-API):** um novo `WhatsAppService` no mesmo padrão do `EmailService` (mock quando
  não está configurado, timeout, nunca derruba a operação do chamado). Envio por REST
  (`POST https://api.z-api.io/instances/{instância}/token/{token}/send-text`, cabeçalho
  `Client-Token`). Credenciais no Secret Manager. Usa o `User.telefone`, que já existe com
  máscara, normalizado para `55DDDNÚMERO`.
  - Sugestão: preferência por usuário (opt-in de WhatsApp) e um envio fire-and-forget fora da
    transação, para não atrasar a abertura do chamado.
- **SMS:** ⚠️ **a Z-API não envia SMS.** SMS exige outro provedor (por exemplo, Zenvia ou
  Twilio), com outro contrato e custo por mensagem. Recomendação: entregar e-mail + WhatsApp
  agora e tratar SMS como item separado, se o cliente ainda quiser.

**Riscos da Z-API:** a integração depende de um número de WhatsApp conectado por QR Code (não é a
API oficial da Meta). Há risco de desconexão ou de bloqueio do número em caso de volume. Os
cuidados:

- usar um **número dedicado** do Instituto;
- prever um monitoramento simples da instância (status desconectado ⇒ alerta ao Admin);
- a assinatura mensal da instância fica por conta do cliente.

### MEL-13: redesign da logo

Fora do escopo de implementação nesta leva. A entrega é a listagem de sugestões em
`proposta-logomarca.md`, para aprovação do cliente.

## 3. Decisões pendentes com o cliente

Enviar junto com o cronograma. Os itens marcados com ★ bloqueiam o início da sua etapa.

1. ★ **BUG-02:** confirmar os parâmetros (sugestão: 5 falhas em 15 min ⇒ bloqueio de 5 min,
   com aviso das tentativas restantes e desbloqueio manual pela gestão).
2. ★ **MEL-01:** o chamado do Solicitante nasce "A classificar" (recomendado) ou com "Média"?
   Quem pode reclassificar: o Técnico atribuído, o Gestor, o Diretor e o Admin?
3. ★ **MEL-04:** quem pode transferir (só Gestor, Diretor e Admin, ou também o Técnico)? A
   transferência para outra unidade fica liberada para qualquer unidade ou só para uma lista de
   "parcerias"? O chamado transferido volta para a fila do destino ou vai direto para um técnico?
4. **MEL-05/anexos:** aprovar a mudança para anexos privados com link temporário (LGPD).
5. **MEL-08:** o Solicitante pode informar um local fora do cadastro ("Outro")?
6. **MEL-10:** as novas visões também entram no PDF?
7. **MEL-11:** enviar o timbrado em alta resolução.
8. ★ **MEL-12:** contratar a instância Z-API com número dedicado. Confirmar que **SMS sai desta
   leva**, ou aprovar um provedor de SMS à parte. Quem recebe o aviso de "novo chamado": todos
   os técnicos do setor ou só o Gestor?

## 4. Cronograma (dias úteis, uma pessoa, uma change OpenSpec por etapa)

A ordem segue a prioridade do cliente (críticos primeiro) e as dependências técnicas.

```
Semana        1     2     3     4     5     6     7     8
            ├─────┼─────┼─────┼─────┼─────┼─────┼─────┼─────┤
E0 Hotfix   ██                                               BUG-01, BUG-02
E1 Abertura   ████████                                       MEL-01, MEL-06
E2 Anexos           ████████                                 MEL-02, MEL-05 (+URL assinada)
E3 Resolução             ███                                 MEL-03
E4 Cadastros                ███████                          MEL-07, MEL-08, MEL-09
E5 Transfer.                       ██████                    MEL-04
E6 Relatórios                            ████████            MEL-10, MEL-11
E7 Notific.                                      ████████    MEL-12 (e-mail + WhatsApp)
MEL-13      ▒ (listagem enviada na sem. 1 → retorno do cliente)
Homologação     ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒  (contínua, por etapa)
```

| Etapa | Change OpenSpec sugerida | Itens | Dias | Depende de |
|---|---|---|---|---|
| E0 | `hotfix-login-primeiro-acesso-e-bloqueio` | BUG-01, BUG-02 | 1,5 | decisão 1 |
| E1 | `abertura-urgencia-triagem-e-todos-perfis` | MEL-01, MEL-06 | 3,5 | decisão 2 |
| E2 | `anexos-multiplos-e-comprovacao` | MEL-02, MEL-05 | 5,5 | decisão 4 |
| E3 | `resolucao-data-hora-real` | MEL-03 | 1,5 | — |
| E4 | `cadastros-funcao-locais-busca-usuarios` | MEL-07, MEL-08, MEL-09 | 5,5 | decisão 5 |
| E5 | `transferencia-entre-setores-unidades` | MEL-04 | 3,5 | decisão 3, E1 |
| E6 | `relatorios-causa-raiz-e-timbrado` | MEL-10, MEL-11 | 6 | E4, decisões 6-7 |
| E7 | `notificacoes-externas-whatsapp` | MEL-12 | 4,5 | decisão 8, conta Z-API |
| — | (documento) `proposta-logomarca.md` | MEL-13 | 0,5 | — |

**Notas do cronograma**

- Cada etapa inclui a atualização de `docs/manual/` (regra do projeto) e a verificação manual. O
  deploy é por merge em `main`, então cada etapa pode ir para produção e homologação sozinha.
- **O E0 deve sair o quanto antes, de forma isolada**: os dois bugs impedem a abertura de
  chamados num ambiente de urgência e emergência.
- O E3 é curto e não tem dependências: dá para adiantá-lo se o E2 esperar a decisão de LGPD.
- O E7 pode começar em paralelo assim que a instância Z-API estiver contratada. O cadastro e a
  conexão do número dependem do cliente e costumam ser o caminho crítico desse item.
- O E5 vem depois do E1 porque os dois mexem em `rbac.ts`. Em sequência, cada um tem a sua
  revisão de isolamento.
- As migrações rodam na subida do container (Cloud Run). As migrações do E2 (anexos → tabela) e do
  E4 (locais → cadastro) precisam ser compatíveis com a versão anterior: primeiro copiar os dados,
  e só remover as colunas antigas numa etapa posterior.
- Considerar o recesso de fim de ano: com início em janeiro de 2027, a previsão de conclusão fica
  em ~8 semanas, contando a homologação.
