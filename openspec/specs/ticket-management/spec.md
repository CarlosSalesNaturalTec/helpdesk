# Spec: ticket-management

## Purpose
Listagem de chamados: colunas, filtros e apresentação dos dados para cada perfil.

## Requirements

### Requirement: Coluna dedicada de anexo na listagem de chamados
O sistema SHALL exibir uma coluna dedicada "Anexo" na tabela de listagem de chamados — e a informação equivalente nos cards — para todos os perfis de usuário, com um ícone de clipe e a quantidade de anexos do chamado, somadas as origens abertura e conclusão. O ícone DEVE levar aos detalhes do chamado. Para chamados sem anexo, a coluna DEVE exibir um traço (—).

#### Scenario: Chamado com anexo de imagem na lista
- **WHEN** um chamado com duas fotos anexadas aparece na listagem
- **THEN** a coluna "Anexo" exibe "📎 2", que ao ser clicado abre os detalhes do chamado

#### Scenario: Chamado com anexo de documento na lista
- **WHEN** um chamado com um PDF anexado aparece na listagem
- **THEN** a coluna "Anexo" exibe "📎 1", que ao ser clicado abre os detalhes do chamado

#### Scenario: Chamado sem anexo na lista
- **WHEN** um chamado sem anexo aparece na listagem
- **THEN** a coluna "Anexo" exibe "—"

### Requirement: Exibição de anexo em tamanho original nos detalhes
O sistema SHALL exibir os anexos na página de detalhes do chamado separados em "Anexos" (abertura) e "Comprovação" (conclusão). Para imagens, o sistema DEVE renderizar uma miniatura que abre a imagem em tamanho original em nova aba. Para PDF, o sistema DEVE disponibilizar link para abrir em nova aba. Para DOC, DOCX, XLS e XLSX, o sistema DEVE disponibilizar link para download. A seção "Comprovação" DEVE ser exibida quando houver comprovação ou quando o usuário puder anexá-la.

#### Scenario: Imagem exibida nos detalhes
- **WHEN** um usuário acessa os detalhes de um chamado com anexo PNG
- **THEN** a imagem é exibida como miniatura, e o clique a abre em tamanho original em nova aba

#### Scenario: PDF exibido nos detalhes
- **WHEN** um usuário acessa os detalhes de um chamado com anexo PDF
- **THEN** um link com o nome do arquivo é exibido e abre o documento em nova aba do navegador

#### Scenario: DOCX exibido nos detalhes
- **WHEN** um usuário acessa os detalhes de um chamado com anexo DOCX ou XLSX
- **THEN** um link com o nome do arquivo é exibido e inicia o download

#### Scenario: Comprovação exibida em seção própria
- **WHEN** um usuário acessa os detalhes de um chamado resolvido com foto do reparo anexada pelo Técnico
- **THEN** a foto aparece na seção "Comprovação", separada dos anexos da abertura, com o nome de quem a enviou

### Requirement: Gerenciamento de anexo restrito ao solicitante
O sistema SHALL exibir a ação de remover apenas nos anexos enviados pelo próprio usuário, e somente enquanto o chamado não estiver Fechado. A ação "+ Adicionar anexos" (origem abertura) DEVE ser exibida apenas para quem abriu o chamado; a ação "+ Anexar comprovação" (origem conclusão) DEVE ser exibida apenas para quem pode anexar comprovação — o Técnico atribuído, e Gestor, Diretor e Administrador no escopo do chamado —, nos status Em Andamento, Pendente e Resolvido. A ação "Substituir Anexo" deixa de existir.

#### Scenario: Solicitante vê botões de gerenciamento
- **WHEN** o Solicitante acessa os detalhes do seu chamado não fechado com anexos que enviou
- **THEN** são exibidas a ação "+ Adicionar anexos" e a ação de remover em cada anexo enviado por ele

#### Scenario: Outros perfis não veem botões de gerenciamento
- **WHEN** um Técnico, Gestor, Diretor ou Admin acessa os detalhes de um chamado com anexos enviados pelo Solicitante
- **THEN** esses anexos são exibidos apenas para visualização, sem ação de remoção, e a ação "+ Adicionar anexos" não aparece

#### Scenario: Técnico atribuído vê a ação de comprovação
- **WHEN** o Técnico atribuído acessa os detalhes de um chamado Em Andamento
- **THEN** a seção "Comprovação" exibe a ação "+ Anexar comprovação"

#### Scenario: Chamado fechado não oferece ações de anexo
- **WHEN** qualquer usuário acessa os detalhes de um chamado Fechado
- **THEN** os anexos são exibidos sem as ações de adicionar, anexar comprovação ou remover

### Requirement: Colunas separadas para Tipo de Ocorrência e Tipo de Problema
O sistema SHALL exibir explicitamente as informações de "Tipo de Ocorrência" (Setor) e "Tipo de Problema" em colunas separadas na tabela de listagem de chamados ("Meus Chamados" / "Chamados") para todos os perfis. A informação NÃO DEVE ser exibida concatenada ou aglutinada junto ao título do chamado.

#### Scenario: Visualização da listagem de chamados
- **WHEN** um usuário (qualquer perfil) acessa a tela de listagem de chamados
- **THEN** a tabela exibe uma coluna dedicada para "Tipo de Ocorrência"
- **THEN** a tabela exibe uma coluna dedicada para "Tipo de Problema"
- **THEN** o título do chamado é exibido sozinho na sua respectiva coluna, sem conter o tipo de ocorrência ou problema concatenado

### Requirement: Coluna de Local na listagem e nos cards de chamado
A listagem de chamados SHALL apresentar uma coluna **"Local"**, no lugar da antiga coluna "Título", exibindo a localidade do problema. Os cards de chamado SHALL apresentar a localidade na posição antes ocupada pelo título, mantendo a linha de meta com Tipo de Ocorrência e Tipo de Problema. Para chamados sem localidade registrada, ambas as superfícies SHALL exibir um traço.

O título composto do chamado (`Tipo de Problema — Local`) NÃO DEVE ser apresentado na listagem nem nos cards: como ambas as superfícies já exibem Tipo de Ocorrência e Tipo de Problema em elementos próprios, apresentá-lo ali repetiria o Tipo de Problema na mesma linha — exatamente a concatenação que a separação de colunas eliminou a pedido do cliente.

#### Scenario: Listagem apresenta o local
- **WHEN** um usuário de qualquer perfil acessa a listagem de chamados
- **THEN** a tabela exibe uma coluna "Local" com a localidade de cada chamado
- **AND** as colunas "Tipo de Ocorrência" e "Tipo de Problema" permanecem separadas e preenchidas

#### Scenario: Tipo de Problema não é repetido na coluna Local
- **WHEN** um chamado de Tipo de Problema "Impressora travada" no local "Recepção" aparece na listagem
- **THEN** a coluna "Local" exibe apenas "Recepção", sem conter o Tipo de Ocorrência ou o Tipo de Problema concatenado

#### Scenario: Card exibe o local
- **WHEN** a listagem é apresentada em formato de cards
- **THEN** o card exibe a localidade na posição de destaque e mantém a linha com Tipo de Ocorrência e Tipo de Problema

#### Scenario: Chamado sem local registrado
- **WHEN** um chamado aberto antes da existência do campo aparece na listagem ou em card
- **THEN** a posição do local exibe um traço, sem erro

### Requirement: Local apresentado nos detalhes do chamado
A tela de detalhes do chamado SHALL apresentar a localidade do problema como informação própria, junto aos demais dados do chamado, e SHALL manter o título composto no cabeçalho.

#### Scenario: Detalhes apresentam local e título
- **WHEN** um usuário com acesso abre os detalhes de um chamado aberto com local
- **THEN** o cabeçalho apresenta o título composto e a localidade aparece identificada entre os dados do chamado

#### Scenario: Detalhes de chamado sem local
- **WHEN** um usuário abre os detalhes de um chamado anterior à existência do campo
- **THEN** o cabeçalho apresenta o título originalmente informado e a localidade é omitida ou exibida como não informada

### Requirement: Correção da localidade do chamado
O sistema SHALL permitir corrigir a localidade de um chamado já aberto através de `PATCH /api/tickets/:id/local`, enquanto o chamado não estiver Fechado.

Podem corrigir: o Solicitante dono do chamado, o Técnico atribuído a ele, o Gestor e o Diretor dentro do seu escopo de Unidade e Tipo de Ocorrência, e o Administrador. Quando o chamado estiver fora do escopo de visão do solicitante da operação, o sistema SHALL responder **HTTP 404**, sem revelar a existência do chamado. Quando o chamado estiver dentro do escopo de visão mas o usuário não tiver direito de corrigi-lo, o sistema SHALL responder **HTTP 403** — devolver 404 seria incoerente com um chamado que o usuário já consulta nas demais rotas.

A nova localidade SHALL ser escolhida do cadastro de Locais ou descrita como "Outro", com a mesma resolução e normalização aplicadas na abertura, tomando como referência a Unidade **do chamado**, e não a do usuário que corrige.

#### Scenario: Solicitante corrige o próprio chamado
- **WHEN** o Solicitante dono de um chamado Aberto informa uma nova localidade e confirma
- **THEN** a localidade do chamado é atualizada e a alteração passa a constar da linha do tempo

#### Scenario: Técnico atribuído corrige ao constatar divergência
- **WHEN** o Técnico atribuído a um chamado Em Andamento informa a localidade correta
- **THEN** a localidade é atualizada

#### Scenario: Técnico não atribuído é recusado com 403
- **WHEN** um Técnico da mesma Unidade e do mesmo Tipo de Ocorrência do chamado, porém não atribuído a ele, tenta corrigir a localidade
- **THEN** o sistema retorna HTTP 403 e a localidade permanece inalterada

#### Scenario: Chamado fora do escopo é recusado com 404
- **WHEN** um Técnico ou Gestor de outro Tipo de Ocorrência ou de outra Unidade tenta corrigir a localidade
- **THEN** o sistema retorna HTTP 404 e nada é alterado

#### Scenario: Gestor padroniza a grafia
- **WHEN** um Gestor corrige um chamado do seu escopo, aberto como "Outro", escolhendo o local cadastrado correspondente
- **THEN** o chamado passa a apontar para o local do cadastro, com a grafia dele

#### Scenario: Chamado fechado não aceita correção
- **WHEN** qualquer usuário tenta corrigir a localidade de um chamado Fechado
- **THEN** o sistema recusa a operação, informando que o chamado está fechado, e nada é alterado

#### Scenario: Chamado resolvido ainda aceita correção
- **WHEN** o Solicitante dono corrige a localidade de um chamado Resolvido, ainda não fechado
- **THEN** a localidade é atualizada

#### Scenario: Normalização usa a Unidade do chamado
- **WHEN** o Administrador corrige um chamado de outra Unidade
- **THEN** a lista oferecida e a resolução do texto usam os locais **daquela** Unidade, e um local de outra Unidade é recusado

### Requirement: Título recomposto ao corrigir a localidade
Ao corrigir a localidade de um chamado, o sistema SHALL recompor e persistir o título derivado a partir do Tipo de Problema e da nova localidade, de modo que o título nunca aponte uma localidade que o chamado não possui mais. A recomposição SHALL respeitar o mesmo limite de tamanho e a mesma regra de truncagem aplicados na criação.

#### Scenario: Título acompanha a correção
- **WHEN** um chamado com título "Impressora travada — Recepção" tem a localidade corrigida para "Sala de Medicação"
- **THEN** o título passa a ser "Impressora travada — Sala de Medicação" na listagem, nos detalhes e nas notificações subsequentes

#### Scenario: Recomposição respeita o limite
- **WHEN** a nova localidade faz a composição ultrapassar o limite de caracteres do título
- **THEN** o título recomposto preserva o nome do Tipo de Problema por inteiro e apresenta a localidade encurtada com marca de corte

#### Scenario: Chamado anterior ao campo de local passa a ter título derivado
- **WHEN** um chamado aberto antes da existência do campo, cujo título foi digitado por uma pessoa, recebe uma localidade pela correção
- **THEN** o título passa a ser o composto a partir do Tipo de Problema e da localidade

### Requirement: Ação de correção do local na tela de detalhes
A tela de detalhes do chamado SHALL apresentar uma ação de edição junto à localidade, visível apenas para os usuários autorizados a corrigi-la e apenas enquanto o chamado não estiver Fechado. O campo de edição SHALL oferecer a mesma lista pesquisável da abertura, com os locais ativos da Unidade do chamado e a opção "Outro". Chamados cujo local não está vinculado ao cadastro SHALL exibir a indicação "não cadastrado". Recusas do servidor SHALL ser apresentadas junto ao campo.

#### Scenario: Ação visível para quem pode corrigir
- **WHEN** o Solicitante dono, o Técnico atribuído ou um Gestor do escopo abre os detalhes de um chamado não fechado
- **THEN** a ação de edição é apresentada junto à localidade

#### Scenario: Ação oculta para quem não pode corrigir
- **WHEN** um Técnico não atribuído do mesmo escopo abre os detalhes do chamado
- **THEN** a localidade é apresentada somente para leitura, sem ação de edição

#### Scenario: Ação oculta em chamado fechado
- **WHEN** o Solicitante dono abre os detalhes de um chamado Fechado
- **THEN** nenhuma ação de edição da localidade é apresentada

#### Scenario: Recusa do servidor é apresentada no campo
- **WHEN** a correção é recusada pelo servidor
- **THEN** a mensagem é apresentada junto ao campo e a localidade exibida permanece a anterior

#### Scenario: Local "Outro" é sinalizado
- **WHEN** a gestão abre os detalhes de um chamado aberto como "Outro"
- **THEN** o local aparece com a indicação "não cadastrado"

### Requirement: Urgência "A classificar" destacada
O sistema SHALL exibir a urgência de um chamado ainda não classificado como "A classificar", com um selo visualmente distinto dos níveis de urgência, na listagem, nos cards, nos detalhes do chamado e na linha do tempo. Os níveis definidos SHALL ser exibidos pelos seus rótulos (Baixa, Média, Alta, Crítica), nunca pelo valor interno.

#### Scenario: Chamado novo do Solicitante na fila
- **WHEN** um Técnico abre a listagem com um chamado recém-aberto por um Solicitante
- **THEN** a coluna de urgência mostra o selo "A classificar"

#### Scenario: Rótulo do nível definido
- **WHEN** um chamado tem urgência "CRITICA"
- **THEN** a listagem e os detalhes exibem "Crítica"

### Requirement: Ação de classificar a urgência nos detalhes
O sistema SHALL oferecer na tela de detalhes, a quem tem o direito de classificar a urgência, um controle para escolher Baixa, Média, Alta ou Crítica enquanto o chamado não estiver fechado. Para quem não tem o direito, a urgência SHALL ser exibida apenas como informação.

#### Scenario: Técnico atribuído classifica pela tela
- **WHEN** o técnico atribuído abre um chamado "A classificar" e escolhe "Média"
- **THEN** a urgência exibida passa a "Média" e o evento de edição aparece na linha do tempo

#### Scenario: Solicitante vê a urgência sem poder alterá-la
- **WHEN** o Solicitante abre o próprio chamado
- **THEN** a urgência aparece como informação, sem controle de alteração

### Requirement: Comprovação no modal de resolução
O modal "Marcar como Resolvido" SHALL oferecer um campo opcional para selecionar até 10 arquivos de comprovação, com a mesma validação de tipo e tamanho da abertura. Ao confirmar, os arquivos DEVEM ser enviados antes da mudança de status; se o envio falhar, o modal DEVE permanecer aberto com a mensagem de erro e o chamado NÃO DEVE mudar de status.

#### Scenario: Seleção de comprovação no modal
- **WHEN** o Técnico atribuído abre o modal "Marcar como Resolvido"
- **THEN** o modal apresenta, além do campo de solução, um campo "Comprovação (opcional)" que aceita até 10 arquivos

#### Scenario: Erro no envio mantém o modal
- **WHEN** o envio da comprovação é recusado pelo servidor
- **THEN** o modal continua aberto com a mensagem de erro, com a solução digitada preservada, e o chamado não muda de status
