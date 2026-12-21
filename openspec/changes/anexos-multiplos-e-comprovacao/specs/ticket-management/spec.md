## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Comprovação no modal de resolução
O modal "Marcar como Resolvido" SHALL oferecer um campo opcional para selecionar até 10 arquivos de comprovação, com a mesma validação de tipo e tamanho da abertura. Ao confirmar, os arquivos DEVEM ser enviados antes da mudança de status; se o envio falhar, o modal DEVE permanecer aberto com a mensagem de erro e o chamado NÃO DEVE mudar de status.

#### Scenario: Seleção de comprovação no modal
- **WHEN** o Técnico atribuído abre o modal "Marcar como Resolvido"
- **THEN** o modal apresenta, além do campo de solução, um campo "Comprovação (opcional)" que aceita até 10 arquivos

#### Scenario: Erro no envio mantém o modal
- **WHEN** o envio da comprovação é recusado pelo servidor
- **THEN** o modal continua aberto com a mensagem de erro, com a solução digitada preservada, e o chamado não muda de status
