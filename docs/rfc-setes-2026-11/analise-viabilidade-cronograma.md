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

> **Situação em 22/12/2026: implementação encerrada.** Os 2 bugs e as 13 melhorias estão em `main` e
> publicados. O WhatsApp (MEL-12) está pronto, mas desligado. O que falta depende do cliente e está em
> "Encerramento", no fim deste documento.

## 1. Veredito geral

Todos os itens são viáveis na arquitetura atual. Nenhum exige trocar de stack. O cliente
respondeu ao questionário de decisões e à proposta de logomarca em 21/12/2026 (§3), e nenhuma
decisão bloqueia mais o início das etapas. O que segue pendente:

- as credenciais da Z-API e o número dedicado, para ligar o WhatsApp já implementado (MEL-12);
- o arquivo original do timbrado (MEL-11), que tem plano B em uso.

Em 21/12/2026 o cliente também definiu a identidade do sistema: o **produto passa a se chamar
SOLUTOS** (antes SOLUTUS) e o **cliente é ISETES**. Isso gera a etapa curta E8 (§4).

O cliente optou por **manter os anexos públicos**. O risco de LGPD do MEL-05 foi informado e
aceito, e fica registrado.

| Cód. | Item | Viável? | Esforço | Risco | Bloqueio |
|---|---|---|---|---|---|
| BUG-01 | Erro ao carregar os tipos no 1º acesso do dia | ✅ causa confirmada nos logs (H1) | M (2 d) | médio | — |
| BUG-02 | Bloqueio indevido de login (15 min) | ✅ causa achada | P (1 d) | baixo | — |
| MEL-01 | Tirar a urgência do Solicitante | ✅ | P (1,5 d) | baixo | — |
| MEL-02 | Vários anexos na abertura | ✅ | M (3 d) | médio (migração) | — |
| MEL-03 | Data/hora de resolução editável | ✅ | P (1,5 d) | médio (afeta TMR) | — |
| MEL-04 | Reatribuir para outro setor/unidade | ✅ | M (3 d) | **alto** (isolamento) | — |
| MEL-05 | Anexo de comprovação na conclusão | ✅ | P (1,5 d) | LGPD (aceito pelo cliente) | depende do MEL-02 |
| MEL-06 | Gestor/Diretor/Técnico abrem chamado | ✅ | P (1,5 d) | médio (escopo) | — |
| MEL-07 | Função/Cargo no usuário (texto livre) | ✅ | P (1 d) | baixo | — |
| MEL-08 | Cadastro de Locais | ✅ | M (3 d) | médio (migração) | — |
| MEL-09 | Busca e filtros em Usuários | ✅ | P (1 d) | baixo | MEL-07 (filtro Função) |
| MEL-10 | Dashboard de causa-raiz | ✅ | G (4 d) | baixo | MEL-07, MEL-08 |
| MEL-11 | Papel timbrado no PDF | ✅ | P (1,5 d) | baixo | original em alta (plano B: imagem atual) |
| MEL-12 | Alertas por e-mail / WhatsApp (SMS fora) | ✅ | G (4 d) | médio (Z-API) | contrato Z-API + número |
| MEL-13 | Redesign da logo | ✅ esboço 3 aplicado | P (0,5 d) | — | — |

**Total estimado:** ~32,5 dias úteis de desenvolvimento (inclui manual do usuário e verificação de
cada mudança), mais homologação do cliente. Cerca de 6 a 7 semanas com uma pessoa. A arte da
logomarca não entra nessa conta.

## 2. Análise item a item

### BUG-01: erro ao carregar os tipos no primeiro acesso do dia. Causa confirmada (H1).

> **Atualização 21/12/2026, logs do Cloud Run (19/out a 21/dez):**
>
> - **Partida a frio descartada.** Nenhuma resposta 5xx e nenhuma falha de partida em 2 meses;
>   cada partida leva 7 a 8,5 s e termina bem; nenhuma partida simultânea.
> - **H1 confirmada.** Há rajadas de **403** em `/api/sectors`, `/api/problem-types`,
>   `/api/tickets/niveis-urgencia`, `/api/tickets/locais` e `/api/notifications/unread-count`.
>   Exemplos: 24/11 09:32 (logo depois de um `POST /api/auth/login`) e 02/12 07:49. Cada rajada
>   se repete a cada 1-2 s (as repetições do React Query).
> - Nessas rotas de leitura, o único 403 possível é o `PASSWORD_CHANGE_REQUIRED` de
>   `requirePasswordChange`. Ou seja, é a sessão marcada que sobrevive à troca de senha.
> - **Por que parece "o primeiro acesso do dia":** o problema surge sempre que o usuário entra
>   com uma senha definida pela T.I.: o 1º acesso de um usuário novo, ou qualquer redefinição de
>   senha pela edição de usuário (`usuarios.ts` marca `passwordResetRequired`). É plausível que o
>   BUG-02 alimente o BUG-01: bloqueado, o usuário pede uma senha nova à T.I. e, ao trocá-la, cai
>   no 403.
> - **Também apareceram 401 em rajada** (ex.: 18/12 15:11): é a tela montada com sessão vencida,
>   tratada pelo item 3 da proposta abaixo.
>
> A correção principal é a 1 abaixo. As demais seguem como endurecimento e instrumentação.

**Esclarecimento do cliente (21/12/2026):** "primeiro login" quer dizer o **primeiro acesso do
dia**, ou o acesso depois de a plataforma ficar algum tempo sem uso. Não é só o primeiro acesso do
usuário.

**Hipóteses e evidências**

| # | Hipótese | Situação | Evidência |
|---|---|---|---|
| H1 | A troca de senha não emite token novo; o token antigo segue marcado e as rotas respondem `403 PASSWORD_CHANGE_REQUIRED` | **Bug real, mas não explica o relato** | Código (`auth.ts`, `ChangePassword.tsx`). Só afeta o 1º acesso de cada usuário. |
| H2 | A partida a frio do Cloud Run (`min-instances=0` + `prisma migrate deploy` no `CMD`) faz as requisições falharem | **Descartada como causa de erro** | Sonda de 21/12: depois de 25 min parada, a API levou **8,5 s**, mas respondeu certo, consultando o banco. A partida a frio atrasa, não falha. |
| H3 | Conexões com o banco que caem durante a ociosidade (CPU reduzida pelo Cloud Run) e travam ou derrubam a primeira consulta | **Não reproduzida** | Sonda depois de 8 min (instância viva e ociosa) e de 25 min (instância nova): ambas consultaram o banco sem erro. Uma amostra só. |
| H4 | A falha é do lado do navegador ou da rede, e as 3 repetições (~7 s) se esgotam. Exemplos: rede do celular ou do Wi-Fi ainda reconectando ao sair do repouso; sessão vencida | **Mais provável, falta prova** | Sobra por eliminação. Bate com "Tentar novamente"/novo login resolvendo, e com o print feito no celular. |

Achados no caminho, que valem ser corrigidos de qualquer forma:

- O **cache do React Query nunca é limpo no logout ou no login** (nenhum `queryClient.clear()`).
  Um estado de erro, ou os dados de outro usuário, pode sobreviver à troca de sessão. Isso também
  é um ponto de isolamento em computadores compartilhados (recepção, posto de enfermagem).
- O token vale só **15 min**, sem renovação. Quem volta à aba depois disso depende de cada tela
  tratar o 401.
- Os 8,5 s de partida a frio caem justamente na primeira tela de quem chega de manhã.

**Proposta para o E0 (cobre as hipóteses que sobraram, sem depender de achar "a" causa):**

1. **H1:** a troca de senha devolve um token novo e o frontend o grava.
2. **Instrumentar:** quando um dado de referência falhar no navegador, registrar no backend o
   status, o tipo de erro (rede/HTTP), o tempo, se o navegador estava online e há quanto tempo o
   token tinha vencido. A tela mostra um código curto, que o usuário pode informar à T.I. Com
   isso, a próxima ocorrência vira evidência, e não só um relato.
3. **Robustez:**
   - repetir automaticamente ao voltar a rede (`online`) ou à aba (`visibilitychange`);
   - janela de repetição maior para erro de rede/5xx (~30 s) e nenhuma repetição para 4xx;
   - limpar o cache de queries no login e no logout;
   - checar a validade do token ao abrir a aplicação e ao voltar à aba: se venceu, ir direto ao
     login, sem disparar consultas.
4. **Aquecer a API:** um `GET /api/health` ao abrir a tela de login absorve a partida a frio
   enquanto o usuário digita.
5. **Opcional, decisão do cliente (custo):** `--min-instances=1` em horário de expediente, ou
   tirar `prisma migrate deploy` do `CMD` (vai para um passo da pipeline). Isso reduz a partida a
   frio de vez.

**Para fechar o diagnóstico:** consultar os logs do Cloud Run (Logs Explorer, serviço
`helpdesk-backend`) num dia de ocorrência, filtrando `/api/sectors` e `/api/problem-types`.

- Se não houver requisição registrada no horário, a falha ocorreu **antes de chegar ao servidor**
  (H4).
- Se houver 401 ou 403, a falha é de **sessão** (H1/H4).
- Se houver 5xx, **reabrir a H3**.

O print do cliente ("Não foi possível carregar…") é a mensagem da change
`abrir-chamado-dropdowns-resilientes` (25/09), que tratou o caso como partida a frio. O sintoma
continuou, o que é consistente com a H2 descartada acima.

### BUG-02: bloqueio indevido. Causa confirmada.

Em `auth.ts`, `failedLoginAttempts` **só volta a zero num login bem-sucedido**. Não existe janela
de tempo. Quatro erros espalhados por semanas mais um erro hoje somam cinco, e a conta fica
bloqueada por 15 minutos. Isso explica as "pouquíssimas tentativas". Há mais dois agravantes:

1. O contador é por e-mail, então qualquer pessoa que digite o e-mail de outra bloqueia essa conta.
2. Durante o bloqueio, **nem a senha correta entra**, porque a checagem de `lockedUntil` vem antes
   da checagem da senha.

**Proposta (aprovada pelo cliente: 5 falhas em 15 min ⇒ bloqueio de 5 min):** contar só as falhas de uma janela deslizante (por exemplo, 15 min), mostrar as
tentativas restantes, reduzir o bloqueio e dar ao Admin, ao Gestor e ao Diretor um botão
"Desbloquear" na tela de Usuários. A proteção contra força bruta continua.

### MEL-01: urgência fora do Solicitante

`Ticket.urgencia` é **NOT NULL** e obrigatória no schema compartilhado. Hoje **não existe rota
para alterar a urgência depois da abertura**, então a triagem precisa de um
`PATCH /:id/urgencia` novo, com histórico `EDICAO`. O tipo `EDICAO` já é genérico e foi pensado
para isso. A urgência continua visível para quem abre chamados como Técnico, Gestor ou Diretor
(MEL-06).

Decisão do cliente (§3): o chamado nasce **"A classificar"**, com a coluna anulável e o filtro
e o relatório tratando o vazio. Reclassificam o técnico responsável, o Gestor, o Diretor e o
Admin.

### MEL-02 e MEL-05: vários anexos e comprovação na conclusão

Hoje o anexo fica em 4 colunas do próprio `Ticket`. O desenho proposto é uma tabela
`TicketAttachment` com `origem` (ABERTURA, CONCLUSAO), `enviadoPorId` e os metadados. Uma migração
copia os anexos já existentes para a tabela nova. Os dois itens compartilham essa base, então
entram juntos.

- MEL-05 acrescenta XLS/XLSX à lista branca (`lib/attachment.ts`), o upload no modal de
  "Resolver" e a exibição em uma seção "Comprovação" no detalhe do chamado.
- Limites: 5 MB por arquivo e até 10 arquivos por envio (revisado pelo cliente; a sugestão era 5).
  Como 10 × 5 MB passa do limite de 32 MiB por requisição do Cloud Run, o navegador envia em lotes.

> ⚠️ **Risco LGPD (já existe hoje, e o MEL-05 o agrava). Decisão do cliente em 21/12/2026:
> manter como está. Risco informado e aceito; a URL assinada sai do escopo.** Os objetos no GCS são **públicos**:
> quem tiver a URL baixa o arquivo, sem login. Numa UPA, fotos de reparo e ordens de serviço
> assinadas podem expor pessoas e dados de pacientes. A recomendação é tornar o bucket privado e
> servir os anexos por **URL assinada de curta duração**, gerada depois da checagem de escopo.
> Isso poderia ser feito nesta mesma etapa, por ~1 dia a mais.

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

Regras decididas pelo cliente (§3): transferem o **Gestor, o Diretor, o Admin e também o
Técnico**, para **qualquer setor e qualquer unidade**. O chamado entra na **fila do destino**
(ABERTO, sem técnico). Ao transferir, o Técnico perde a visibilidade do chamado, como qualquer
pessoa da origem; a tela deve avisar isso antes de confirmar. O histórico
`REATRIBUICAO` passa a registrar de/para unidade e setor. Os testes de isolamento precisam cobrir
esse caso.

> **Como ficou na E5 (22/12/2026).** Pontos que as decisões do cliente não cobriam:
>
> - O Técnico transfere o chamado que atende e os que estão na fila (Aberto/Reaberto), sem precisar
>   assumi-los; não transfere o que um colega atende. Resolvidos e Fechados não são transferidos.
> - A observação ao transferir é opcional.
> - O **local** continua sendo o da Unidade de origem, e a tela informa isso. Sem essa indicação, a
>   equipe de destino leria "Recepção" como a dela.
> - A tela avisa quando o destino não tem Técnico nem Gestor ativo, sem impedir a transferência.
> - Nos relatórios, o chamado conta inteiro para onde está, inclusive o tempo anterior.
> - A equipe de destino é avisada só dentro do sistema; e-mail e WhatsApp ficam para a E7.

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
`PATCH /:id/close` já checa só a autoria, então basta alinhar a tela à regra "quem abriu fecha".
As notificações ao solicitante (RESOLVIDO, PENDENTE) também precisam chegar a quem abriu, mesmo quando não tem o
papel de Solicitante.

### MEL-07: Função/Cargo

Decisão do cliente (§3): **cargo digitado livremente** no cadastro do usuário (`User.cargo`,
opcional, até 60 caracteres). Para conter a fragmentação nas métricas do MEL-10 ("Enfermeiro",
"enfermeiro ", "Enf."), aplicar o mesmo padrão já usado em Locais:

- normalizar espaços;
- reaproveitar a grafia já cadastrada quando o valor bate sem diferença de maiúsculas;
- sugerir os cargos existentes num `<datalist>`.

O padrão vem de `normalizeLocal()` e `resolveLocal()` em `lib/local.ts`. O esforço cai de 1,5 para
1 dia.

### MEL-08: cadastro de Locais

Hoje `Ticket.local` é texto livre por unidade, com sugestões (`GET /api/tickets/locais` e
`resolveLocal()`). A proposta é criar a entidade `Local` (por Unidade, com `ativo`), com CRUD para
Admin, Gestor e Diretor no escopo de cada um. A abertura passa a usar um select pesquisável.

- **Migração:** os locais distintos já gravados viram o cadastro inicial. O chamado guarda
  `localId` e mantém o texto como cópia histórica.
- `buildTicketTitulo()` e `PATCH /:id/local` continuam sendo a fonte única da regra do título.

Decisões do cliente (§3): um local fora da lista entra como **"Outro" + descrição**, que a gestão
pode depois incluir no cadastro. O cadastro é mantido pelo **Admin, pelo Diretor e pelo Gestor**
da unidade.

### MEL-09: busca e filtros em Usuários

Busca por nome, e-mail ou CPF e filtros por Tipo de Ocorrência, Função, Status e Papel, com
paginação no servidor. A lista deve continuar respeitando o escopo da change
`usuarios-permissoes-por-papel`.

### MEL-10: dashboard de causa-raiz na aba Relatórios

Três visões novas, reaproveitando `resolveReportScope()` (escopo único entre a tela e o PDF):

- (a) ranking de Locais;
- (b) ranking de Solicitantes e de Funções;
- (c) matriz Local × Tipo de Problema (mapa de calor).

Depende do MEL-07 e do MEL-08 para ter dados limpos, por isso entra depois deles. Decisão do
cliente (§3): **só na tela** nesta leva; o PDF fica para uma segunda etapa.

> **Como ficou na E6 (22/12/2026).** Pontos que as decisões do cliente não cobriam:
>
> - Cada ranking traz os 10 primeiros; a matriz, até 10 locais × 8 tipos, com o resto em "Outros tipos".
> - Locais de mesmo nome em Unidades diferentes contam separados. Os informados como "Outro" entram no
>   ranking, marcados como "não cadastrado".
> - A função considerada é a atual do cadastro. Quem não tem função preenchida fica fora do ranking de
>   funções, e a tela informa quantos chamados são. **Vale pedir ao cliente que preencha as funções**.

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

⚠️ A imagem tem só ~128 ppi e fica levemente borrada na impressão. O cliente está buscando o
original em alta resolução. Se não chegar a tempo, usamos `timbrado-referencia.jpg`; trocar o
arquivo depois não exige mudar código.

Decisão do cliente sobre a logomarca (§3, item 4.4): **o PDF leva só o timbrado do Instituto**.
Hoje o cabeçalho do relatório desenha a logo do sistema (`LOGO_PRINT_PATH` em `reports.ts`); com
o timbrado configurado, essa logo sai.

> **Como ficou na E6 (22/12/2026).** Entrou o plano B: `backend/src/assets/timbrado-isetes.jpg` é a
> imagem deste diretório. Quando o original chegar, basta substituir esse arquivo e publicar; se o
> desenho mudar, rever as margens em `backend/src/lib/timbrado.ts`.

### MEL-12: notificações externas (e-mail, WhatsApp via Z-API, SMS)

- **E-mail:** a infraestrutura já existe (SendGrid, fail-soft com timeout de 3 s). Falta um evento
  **"novo chamado aberto"**. Hoje só a atribuição notifica o técnico. Os destinatários são
  **todos os Técnicos e Gestores ativos** da unidade + setor do chamado (decisão do cliente).
- **WhatsApp (Z-API):** um novo `WhatsAppService` no mesmo padrão do `EmailService` (mock quando
  não está configurado, timeout, nunca derruba a operação do chamado). Envio por REST
  (`POST https://api.z-api.io/instances/{instância}/token/{token}/send-text`, cabeçalho
  `Client-Token`). Credenciais no Secret Manager. Usa o `User.telefone`, que já existe com
  máscara, normalizado para `55DDDNÚMERO`.
  - Cada usuário pode **desligar** os próprios avisos de WhatsApp (decisão do cliente), com o
    campo `User.avisosWhatsApp`, padrão ligado.
  - O envio é fire-and-forget, fora da transação, para não atrasar a abertura do chamado.
- **SMS:** **fora do escopo** (decisão do cliente). A Z-API não envia SMS.

**Riscos da Z-API:** a integração depende de um número de WhatsApp conectado por QR Code (não é a
API oficial da Meta). Há risco de desconexão ou de bloqueio do número em caso de volume. Os
cuidados:

- usar um **número dedicado** do Instituto;
- prever um monitoramento simples da instância (status desconectado ⇒ alerta ao Admin);
- a assinatura mensal da instância fica por conta do cliente.

> **Como ficou na E7 (22/12/2026).** O WhatsApp está pronto, mas **desligado** até chegarem as
> credenciais; o passo a passo para ligá-lo está em `docs/Deploy_GCP.md`, seção 16. O e-mail e o aviso
> no sistema valem assim que a etapa for publicada. Pontos que as decisões do cliente não cobriam:
>
> - Um chamado que chega por **transferência** avisa a equipe de destino como um chamado novo.
> - A **descrição** do chamado não vai no WhatsApp nem no e-mail da equipe: pode citar pacientes, e a
>   Z-API é um terceiro.
> - O envio **não** ficou "fire-and-forget": o Cloud Run corta a CPU depois da resposta, e o aviso se
>   perderia. A abertura espera os envios em paralelo, no pior caso ~4,5 s (com a Z-API fora do ar).
> - Com o número desconectado, nada é enviado nem represado, e o Admin recebe um e-mail por dia.
>   A verificação ocorre quando há um chamado a avisar.
> - A **atribuição** a um técnico também avisa por WhatsApp (o item 2.3.3 do relatório pede "aberto ou
>   atribuído"). Incluído depois da E7, na change `whatsapp-atribuicao`.
> - O Diretor não recebe os avisos. **Vale pedir ao cliente que confira os celulares da equipe**.

### MEL-13: redesign da logo

A proposta em `proposta-logomarca.md` foi aprovada (§3). O caminho visual combina as opções
**B + D**: um símbolo de atendimento (balão de conversa + ✓) desenhado com as curvas e as cores
da marca SETES. Não há manual de marca, então as cores saem do papel timbrado (azul-petróleo,
azul-claro e verde). Quem aprova a arte é a **T.I.**

Próximo passo: 2 a 3 esboços → 1 rodada de ajustes → aplicação no sistema. **Os esboços estão em `logomarca/`** (22/12/2026). A troca dos arquivos
em `frontend/src/assets/brand/` é pequena (~0,5 d). A aplicação inclui o ícone
da aba e do celular, a logo do manual e a do PDF sem timbrado, e retira a cápsula escura da logo atual.

## 3. Decisões do cliente (respostas de 21/12/2026)

Respostas ao `questionario-decisoes-cliente.md` e à `proposta-logomarca.md`.

| # | Tema | Decisão |
|---|---|---|
| 1 | BUG-02 | Aprovado: 5 falhas em 15 min ⇒ bloqueio de 5 min, aviso das tentativas restantes e botão "Desbloquear" (Gestor, Diretor, Admin). |
| 2 | MEL-01 | Aprovado: o chamado nasce "A classificar". Reclassificam o técnico responsável, o Gestor, o Diretor e o Admin. |
| 3 | MEL-04 | Transferem o Gestor, o Diretor, o Admin **e o Técnico**. Destino: qualquer setor e qualquer unidade. Entra na fila do destino. |
| 4 | Anexos | **Manter públicos** (risco LGPD aceito). Limite: até 10 arquivos por envio, 5 MB cada (revisado pelo cliente; antes eram 5). |
| 5 | MEL-08 | Aprovado: "Outro" + descrição. O cadastro é mantido pelo Admin, pelo Diretor e pelo Gestor da unidade. |
| 6 | MEL-07 | **Cargo digitado livremente** (com normalização e sugestões; ver o MEL-07). |
| 7 | MEL-10 | Aprovado: só na tela nesta leva. |
| 8 | MEL-11 | O cliente vai enviar o original; se não chegar a tempo, usar a imagem disponível. |
| 9 | MEL-12 | WhatsApp aprovado (Z-API); **SMS fora**. **Todos os técnicos e o Gestor** do setor recebem o aviso de novo chamado; cada pessoa pode desligar os próprios avisos. A conta Z-API já está sendo criada pelo cliente. |
| 10 | MEL-06 | De acordo: "Meus chamados" e "quem abriu fecha e avalia". |
| L1-L2 | Logo | Diagnóstico e mudanças sugeridas aprovados. |
| L3 | Logo | Caminhos **B (símbolo de atendimento) + D (alinhada à marca SETES)**. |
| L4.1 | Logo | Nome na logo: **SOLUTOS**, o nome do produto. |
| L4.2 | Logo | Não há manual de marca do Instituto. |
| L4.3 | Logo | Aprovação pela **T.I.** |
| L4.4 | Logo | O PDF leva **só o timbrado** do Instituto. |

| N1 | Identidade | **Produto: SOLUTOS** (fixo, com O; substitui SOLUTUS). **Cliente: ISETES.** Para atender outro cliente, faz-se um fork do repositório e troca-se só o nome do cliente; o nome do produto não muda. |

**Efeito da decisão N1 na marca configurável (Branding)**

- O mecanismo atual já atende: `APP_NAME` = produto e `CLIENT_NAME` = cliente, compostos como
  `SOLUTOS — ISETES`.
- O deploy de produção hoje usa o contrário: `_APP_NAME=ISETES` e `_CLIENT_NAME` vazio (change
  `status-pendente-e-isetes`), justamente para esconder o nome do produto. A decisão N1 reverte
  isso: `_APP_NAME=SOLUTOS` e `_CLIENT_NAME=ISETES`.
- O padrão `SOLUTUS` no código (`backend/src/lib/branding.ts`, `frontend/src/config.ts`,
  `mkdocs.yml`, `frontend/vite.config.ts`, `.env.example`) passa a ser `SOLUTOS`, assim como as
  citações em `CLAUDE.md`, `openspec/config.yaml` e na spec `core-ui`.
- O nome dos PDFs baixados muda junto, porque o slug é derivado do nome.
- O **modelo por fork** troca o que o `CLAUDE.md` descreve hoje ("novo cliente = novo deploy com
  outras substituições"). Continua sem código por cliente: o fork só muda as substituições
  `_CLIENT_NAME` (e o timbrado, MEL-11) no `cloudbuild.yaml`. O `CLAUDE.md` deve registrar isso.
- ⚠️ A logo horizontal (barra superior) e a vertical (tela de login) são imagens com a palavra
  "SOLUTUS" desenhada. Até a logo nova (MEL-13) ficar pronta, essas telas mostrariam "SOLUTUS"
  ao lado do título "SOLUTOS — ISETES". Recomendação: na etapa E8, usar provisoriamente só o
  símbolo (`mark`), que não tem texto.

**Pontos ainda em aberto**

- **MEL-12:** a conta Z-API e o número dedicado estão sendo criados pelo cliente. O código
  está pronto (E7); para ligar, precisamos das credenciais (instância, token e Client-Token) para o
  Secret Manager.
- **MEL-13:** concluído. O esboço 3 (✓ de folhas) foi aprovado e aplicado.

## 4. Cronograma (dias úteis, uma pessoa, uma change OpenSpec por etapa)

### Andamento (atualizado em 22/12/2026)

| Situação | Etapas | Dias estimados |
|---|---|---|
| ✅ Concluídas (em `main`) | E0, E8, E1, E2, E3, E4, E5, E6, E7 (WhatsApp desligado até as credenciais), MEL-13 | 32,5 |
| ⏳ A implementar | nenhuma | — |

Ordem de entrega: E0 (hotfix) → E8 (marca) → E1 (abertura e urgência) → E2 (anexos) → E3 (hora real da resolução) → E4 (cadastros) → E5 (transferência) → E6 (relatórios) → E7 (notificações) → MEL-13 (logomarca). O E8 foi
antecipado, como previsto nas notas abaixo, para a identidade SOLUTOS — ISETES já aparecer na
homologação das etapas seguintes.

A ordem segue a prioridade do cliente (críticos primeiro) e as dependências técnicas.

```
Semana        1     2     3     4     5     6     7     8
            ├─────┼─────┼─────┼─────┼─────┼─────┼─────┼─────┤
E0 Hotfix   ███                                              BUG-01 (sessão + instrumentação), BUG-02  [concluída]
E1 Abertura   ████████                                       MEL-01, MEL-06  [concluída]
E2 Anexos           ███████                                  MEL-02, MEL-05  [concluída]
E3 Resolução             ███                                 MEL-03  [concluída]
E4 Cadastros                ██████                           MEL-07, MEL-08, MEL-09  [concluída]
E5 Transfer.                       ██████                    MEL-04  [concluída]
E6 Relatórios                            ████████            MEL-10, MEL-11  [concluída]
E7 Notific.                                      ████████    MEL-12 (e-mail + WhatsApp)  [concluída]
E8 Marca     █                                              SOLUTOS — ISETES (logo provisória: símbolo)  [concluída]
MEL-13      ✔ proposta aprovada (B + D) → esboço 3 → aplicação  [concluída]
Homologação     ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒▒   ▒▒  (contínua, por etapa)
```

| Etapa | Change OpenSpec | Itens | Dias | Depende de | Situação |
|---|---|---|---|---|---|
| E0 | `hotfix-sessao-e-bloqueio-login` | BUG-01, BUG-02 | 3 | — (os logs refinam, mas não bloqueiam) | ✅ Concluída: PR #28, arquivada em 21/12/2026 |
| E1 | `abertura-urgencia-triagem-e-todos-perfis` | MEL-01, MEL-06 | 3,5 | — | ✅ Concluída: PR #29, arquivada em 21/12/2026 |
| E2 | `anexos-multiplos-e-comprovacao` | MEL-02, MEL-05 | 4,5 | — | ✅ Concluída: PR #30, arquivada em 21/12/2026 |
| E3 | `resolucao-data-hora-real` | MEL-03 | 1,5 | — | ✅ Concluída: PR #31, arquivada em 21/12/2026 |
| E4 | `cadastros-cargo-locais-busca-usuarios` | MEL-07, MEL-08, MEL-09 | 5 | — | ✅ Concluída: PR #32, arquivada em 22/12/2026 |
| E5 | `transferencia-entre-setores-unidades` | MEL-04 | 3,5 | E1 | ✅ Concluída: PR #33, arquivada em 22/12/2026 |
| E6 | `relatorios-causa-raiz-e-timbrado` | MEL-10, MEL-11 | 6 | E4 (timbrado: plano B disponível) | ✅ Concluída: PR #34, arquivada em 22/12/2026 |
| E7 | `notificacoes-externas-whatsapp` | MEL-12 | 4,5 | instância Z-API + número dedicado | ✅ Concluída: PR #35, arquivada em 22/12/2026. O WhatsApp é ligado quando chegarem as credenciais Z-API |
| E8 | `marca-solutos-isetes` | N1 (identidade) | 0,5 | — | ✅ Concluída: em produção, arquivada em 21/12/2026 |
| — | `logomarca-solutos` (aplicação) | MEL-13 | 0,5 + arte | arte aprovada pela T.I. | ✅ Concluída com o esboço 3: PR #36, arquivada em 22/12/2026 |

**Notas do cronograma**

- Cada etapa inclui a atualização de `docs/manual/` (regra do projeto) e a verificação manual. O
  deploy é por merge em `main`, então cada etapa pode ir para produção e homologação sozinha.
- **O E0 deve sair o quanto antes, de forma isolada**: os dois bugs impedem a abertura de
  chamados num ambiente de urgência e emergência.
- O E3 é curto e não tem dependências: dá para encaixá-lo onde houver folga.
- O E8 é só de configuração e textos. Pode sair junto com o E0 ou logo depois, para a identidade
  certa já aparecer na homologação das demais etapas.
- O E7 pode começar em paralelo assim que a instância Z-API estiver contratada. O cadastro e a
  conexão do número dependem do cliente e costumam ser o caminho crítico desse item.
- O E5 vem depois do E1 porque os dois mexem em `rbac.ts`. Em sequência, cada um tem a sua
  revisão de isolamento.
- As migrações rodam na subida do container (Cloud Run). As migrações do E2 (anexos → tabela) e do
  E4 (locais → cadastro) precisam ser compatíveis com a versão anterior: primeiro copiar os dados,
  e só remover as colunas antigas numa etapa posterior.
- Considerar o recesso de fim de ano: com início em janeiro de 2027, a previsão de conclusão fica
  em ~8 semanas, contando a homologação.

## 5. Encerramento (22/12/2026)

**Depende do cliente**

| Item | O que falta | O que fazer quando chegar |
|---|---|---|
| MEL-12 | Número dedicado conectado e credenciais da Z-API (instância, token e Client-Token) | Criar os segredos, mudar `_ZAPI_HABILITADO` para `'true'` e fazer um envio real de teste (`docs/Deploy_GCP.md`, seção 16) |
| MEL-11 | Timbrado original em alta resolução | Substituir `backend/src/assets/timbrado-isetes.jpg`; se o desenho mudar, rever as margens em `timbrado.ts` |
| MEL-10 e MEL-12 | Funções e celulares preenchidos no cadastro de usuários | Nada: os dados valem na hora |
| Todas | Homologação das etapas entregues | Tratar os ajustes que surgirem |

**Sugestões fora do escopo da RFC** (nenhuma foi aprovada)

- Alinhar as cores da interface, ainda roxas, à logomarca nova.
- Eliminar a partida a frio (~8 s) no primeiro acesso, com `--min-instances=1` (custo mensal).
- Restringir o acesso aos anexos, hoje públicos por decisão do cliente (~1 dia).
- Remover as colunas de anexo antigas de `Ticket`, copiando antes o que tiver sobrado.
- SMS, com outro fornecedor.
