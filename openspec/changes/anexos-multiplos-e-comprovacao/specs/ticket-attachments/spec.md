## ADDED Requirements

### Requirement: Origem dos anexos e registro de quem enviou
Cada anexo SHALL ser registrado individualmente, com a sua origem — **abertura** (evidências do problema) ou **conclusão** (comprovação do serviço) —, o usuário que o enviou e a data do envio. Um chamado PODE ter qualquer quantidade de anexos de cada origem.

#### Scenario: Anexo de abertura registrado com autor
- **WHEN** um Solicitante abre um chamado com duas fotos
- **THEN** o chamado passa a ter dois anexos de origem abertura, cada um registrado com o Solicitante como autor e a data do envio

#### Scenario: Anexo de conclusão registrado com autor
- **WHEN** o Técnico atribuído anexa um laudo ao resolver o chamado
- **THEN** o laudo é registrado como anexo de origem conclusão, com o Técnico como autor

### Requirement: Inclusão de anexos depois da abertura
O sistema SHALL permitir que quem abriu o chamado acrescente anexos de origem abertura, por `POST /api/tickets/:id/anexos`, enquanto o chamado não estiver Fechado, respeitando o limite por envio. Usuários que veem o chamado sem tê-lo aberto DEVEM receber HTTP 403; usuários que não veem o chamado DEVEM receber HTTP 404.

#### Scenario: Autor acrescenta fotos
- **WHEN** o Solicitante que abriu um chamado Em Andamento envia mais duas fotos
- **THEN** os arquivos são armazenados como anexos de abertura e a inclusão fica registrada no histórico com os nomes dos arquivos

#### Scenario: Técnico não anexa na origem de abertura
- **WHEN** o Técnico atribuído tenta enviar um arquivo com origem abertura
- **THEN** o sistema retorna HTTP 403 e nenhum arquivo é armazenado

#### Scenario: Chamado fechado não recebe anexos
- **WHEN** o autor tenta acrescentar um anexo a um chamado Fechado
- **THEN** o sistema retorna HTTP 422 e nenhum arquivo é armazenado

### Requirement: Comprovação do serviço na conclusão
O sistema SHALL permitir anexar arquivos de comprovação (origem conclusão) no mesmo ato de marcar o chamado como Resolvido e também depois, enquanto o chamado estiver Em Andamento, Pendente ou Resolvido. Podem anexar comprovação: o Técnico atribuído ao chamado, e Gestor, Diretor e Administrador dentro do escopo do chamado. A comprovação é opcional: o chamado PODE ser resolvido sem ela.

Quando a comprovação é enviada junto com a resolução e o envio falha, o chamado NÃO DEVE ser marcado como Resolvido.

#### Scenario: Técnico resolve com comprovação
- **WHEN** o Técnico atribuído preenche a solução, seleciona uma foto do reparo e uma ordem de serviço em PDF e confirma a resolução
- **THEN** os dois arquivos ficam registrados como comprovação, o chamado passa a Resolvido e a seção "Comprovação" do detalhe exibe os dois arquivos

#### Scenario: Comprovação anexada depois da resolução
- **WHEN** o Gestor da área anexa a ordem de serviço assinada a um chamado Resolvido
- **THEN** o arquivo é registrado como comprovação e a inclusão aparece no histórico

#### Scenario: Técnico não atribuído não anexa comprovação
- **WHEN** um Técnico da mesma área, mas não atribuído, tenta anexar comprovação
- **THEN** o sistema retorna HTTP 403

#### Scenario: Autor fora da equipe não anexa comprovação
- **WHEN** o Solicitante que abriu o chamado tenta enviar um arquivo com origem conclusão
- **THEN** o sistema retorna HTTP 403

#### Scenario: Falha no envio impede a resolução
- **WHEN** o envio da comprovação falha ao confirmar "Marcar como Resolvido"
- **THEN** o chamado permanece no status anterior e o modal exibe o erro

#### Scenario: Resolução sem comprovação
- **WHEN** o Técnico atribuído confirma a resolução sem selecionar arquivos
- **THEN** o chamado passa a Resolvido normalmente

### Requirement: Migração dos anexos existentes
A introdução do registro individual de anexos SHALL preservar todos os anexos já existentes, que passam a constar como anexos de origem abertura, enviados por quem abriu o chamado, na data de abertura. A migração NÃO DEVE remover os dados de anexo da estrutura anterior, para que a versão anterior do sistema continue operando durante a troca de versão.

#### Scenario: Anexo antigo continua visível
- **WHEN** um usuário abre, depois da atualização, um chamado que tinha um anexo antes dela
- **THEN** o anexo aparece na seção "Anexos" do detalhe, atribuído a quem abriu o chamado

#### Scenario: Contagem preservada
- **WHEN** a migração termina
- **THEN** a quantidade de anexos de origem abertura é igual à quantidade de chamados que possuíam anexo

## MODIFIED Requirements

### Requirement: Upload opcional de anexo na abertura do chamado
O sistema SHALL permitir que quem abre um chamado anexe opcionalmente até 10 arquivos, enviados junto com os demais dados do chamado. Quando o tamanho somado exceder o que cabe numa única requisição, a interface DEVE dividir o envio em lotes: o primeiro lote acompanha a criação do chamado e os demais são acrescentados em seguida, informando ao usuário os arquivos que não puderam ser enviados. O chamado DEVE ser criado normalmente caso nenhum anexo seja fornecido. Se o armazenamento de qualquer arquivo da requisição de criação falhar, nenhum arquivo dela DEVE permanecer armazenado e o chamado NÃO DEVE ser criado.

#### Scenario: Abertura com anexo
- **WHEN** um Solicitante preenche o formulário de abertura com todos os campos obrigatórios e seleciona três arquivos válidos
- **THEN** o chamado é criado com status "Aberto" e os três arquivos são armazenados no Google Cloud Storage como anexos de abertura, cada um com a sua URL pública e os seus metadados

#### Scenario: Abertura com arquivos que exigem mais de um lote
- **WHEN** um usuário abre um chamado com 10 arquivos de 4 MB cada
- **THEN** o chamado é criado e os 10 arquivos passam a constar como anexos de abertura, enviados em mais de uma requisição sem ação adicional do usuário

#### Scenario: Abertura sem anexo
- **WHEN** um Solicitante preenche o formulário de abertura sem selecionar nenhum arquivo
- **THEN** o chamado é criado normalmente, sem anexos

### Requirement: Restrição de tipos de arquivo permitidos
O sistema SHALL aceitar apenas arquivos dos tipos: JPEG (image/jpeg), PNG (image/png), PDF (application/pdf), DOC (application/msword), DOCX (application/vnd.openxmlformats-officedocument.wordprocessingml.document), XLS (application/vnd.ms-excel) e XLSX (application/vnd.openxmlformats-officedocument.spreadsheetml.sheet), em qualquer origem. Qualquer outro tipo DEVE ser rejeitado com mensagem de erro clara, e nenhum arquivo do mesmo envio DEVE ser armazenado.

#### Scenario: Arquivo com tipo permitido
- **WHEN** um usuário envia um arquivo PNG de 2 MB ou uma planilha XLSX de 1 MB
- **THEN** o arquivo é aceito e processado normalmente

#### Scenario: Arquivo com tipo não permitido
- **WHEN** um usuário seleciona um arquivo .exe ou .zip
- **THEN** o sistema rejeita o arquivo com a mensagem "Tipo de arquivo não permitido. Tipos aceitos: JPG, PNG, PDF, DOC, DOCX, XLS, XLSX"

### Requirement: Tamanho máximo de 5 MB por anexo
O sistema SHALL rejeitar arquivos que excedam 5 MB de tamanho. A validação DEVE ocorrer tanto no frontend (antes do envio) quanto no backend (antes do armazenamento), e o limite vale para cada arquivo de um envio.

#### Scenario: Arquivo dentro do limite
- **WHEN** um usuário seleciona um arquivo de 4.5 MB
- **THEN** o arquivo é aceito e processado normalmente

#### Scenario: Arquivo excede o limite
- **WHEN** um usuário seleciona um arquivo de 6 MB
- **THEN** o sistema rejeita com a mensagem "O arquivo excede o tamanho máximo de 5 MB"

### Requirement: Remoção de anexo pelo solicitante
O sistema SHALL permitir que quem enviou um anexo o remova, por `DELETE /api/tickets/:id/anexos/:anexoId`, enquanto o chamado não estiver Fechado. O arquivo DEVE ser deletado do Google Cloud Storage, o registro do anexo DEVE ser removido e a remoção DEVE constar do histórico. Anexos enviados por outra pessoa NÃO DEVEM poder ser removidos.

#### Scenario: Remoção com sucesso
- **WHEN** o Solicitante do chamado #42 remove uma foto que ele mesmo enviou
- **THEN** o arquivo é removido do GCS, o anexo deixa de constar do chamado e o histórico registra a remoção com o nome do arquivo

#### Scenario: Remoção de chamado sem anexo
- **WHEN** um usuário tenta remover um anexo que não existe ou não pertence ao chamado informado
- **THEN** o sistema retorna erro 404 "Anexo não encontrado"

#### Scenario: Remoção de anexo de outra pessoa
- **WHEN** o Gestor da área tenta remover a foto enviada pelo Solicitante
- **THEN** o sistema retorna HTTP 403 e o anexo permanece

### Requirement: Armazenamento no Google Cloud Storage com acesso público
O sistema SHALL armazenar os arquivos no Google Cloud Storage sob o path `tickets/{ticketId}/{uuid}-{nomeOriginal}`. Cada arquivo armazenado DEVE ser tornado público individualmente via `makePublic()`, permitindo que qualquer pessoa com a URL acesse o arquivo diretamente. A URL pública e os metadados DEVEM ser gravados no registro do anexo.

#### Scenario: Arquivo armazenado com URL pública
- **WHEN** um anexo "relatorio.pdf" é enviado para o chamado #42
- **THEN** o arquivo é salvo no GCS em `tickets/42/{uuid}-relatorio.pdf` e a URL pública `https://storage.googleapis.com/{bucket}/tickets/42/{uuid}-relatorio.pdf` é gravada no registro do anexo

### Requirement: Visualização de anexo na listagem de chamados
O sistema SHALL exibir uma coluna dedicada "Anexo" na tabela de listagem de chamados para todos os perfis de usuário, com a quantidade de anexos do chamado (somadas as duas origens) e um ícone de clipe que leva aos detalhes do chamado. Para chamados sem anexo, a coluna DEVE exibir um traço (—).

#### Scenario: Chamado com anexo de imagem na lista
- **WHEN** um chamado com uma foto anexada aparece na listagem
- **THEN** a coluna "Anexo" exibe "📎 1", que ao ser clicado abre os detalhes do chamado

#### Scenario: Chamado com anexo de documento na lista
- **WHEN** um chamado com um PDF na abertura e duas fotos de comprovação aparece na listagem
- **THEN** a coluna "Anexo" exibe "📎 3"

#### Scenario: Chamado sem anexo na lista
- **WHEN** um chamado sem anexo aparece na listagem
- **THEN** a coluna "Anexo" exibe "—"

### Requirement: Visualização em tamanho original nos detalhes do chamado
O sistema SHALL apresentar os anexos na página de detalhes do chamado em duas seções: "Anexos" (origem abertura) e "Comprovação" (origem conclusão). Para imagens (JPG/PNG), o sistema DEVE exibir uma miniatura que abre a imagem em tamanho original em nova aba. Para PDF, o sistema DEVE disponibilizar link para abrir em nova aba. Para DOC, DOCX, XLS e XLSX, o sistema DEVE disponibilizar link para download. Cada anexo DEVE indicar quem o enviou.

#### Scenario: Imagem exibida nos detalhes
- **WHEN** um usuário acessa os detalhes de um chamado com anexo PNG
- **THEN** a imagem é exibida como miniatura na seção correspondente à sua origem, e o clique abre a imagem em tamanho original em nova aba

#### Scenario: PDF exibido nos detalhes
- **WHEN** um usuário acessa os detalhes de um chamado com anexo PDF
- **THEN** um link com o nome do arquivo é exibido e abre o documento em nova aba do navegador

#### Scenario: DOCX exibido nos detalhes
- **WHEN** um usuário acessa os detalhes de um chamado com anexo DOCX ou XLSX
- **THEN** um link com o nome do arquivo é exibido e inicia o download

#### Scenario: Solicitante vê botões de gerenciamento
- **WHEN** quem abriu o chamado acessa os detalhes de um chamado não fechado
- **THEN** é exibida a ação "+ Adicionar anexos" na seção "Anexos" e a ação de remover em cada anexo que ele enviou

#### Scenario: Outros perfis não veem botões de gerenciamento
- **WHEN** um Técnico, Gestor, Diretor ou Admin acessa os detalhes de um chamado com anexos de abertura enviados por outra pessoa
- **THEN** esses anexos são exibidos apenas para visualização, sem ação de remoção

### Requirement: Retorno de dados de anexo nas APIs de consulta
A API de chamados SHALL retornar, na listagem (`GET /api/tickets`), a quantidade de anexos de cada chamado em `anexosCount`, e, no detalhe (`GET /api/tickets/:id`), a lista `anexos`, em ordem de envio, com `id`, `origem`, `url`, `nome`, `tipo`, `tamanho`, `criadoEm` e `enviadoPor` (`id` e `nome`).

#### Scenario: Listagem retorna dados de anexo
- **WHEN** o frontend consulta `GET /api/tickets`
- **THEN** cada ticket no array inclui `anexosCount` (0 se sem anexo)

#### Scenario: Detalhes retorna dados de anexo
- **WHEN** o frontend consulta `GET /api/tickets/:id`
- **THEN** o payload inclui a lista `anexos` com a origem, a URL, os metadados e o autor de cada arquivo

## REMOVED Requirements

### Requirement: Máximo de 1 anexo por chamado
**Reason**: MEL-02 — o cliente pediu vários anexos por chamado; o limite aprovado é de até 10 arquivos por envio.
**Migration**: substituído por "Upload opcional de anexo na abertura do chamado" (até 10 por envio) e "Inclusão de anexos depois da abertura".

### Requirement: Substituição de anexo pelo solicitante
**Reason**: com vários anexos por chamado, substituir equivale a remover o arquivo errado e acrescentar o certo; a rota `PATCH /api/tickets/:id/anexo` deixa de existir.
**Migration**: usar `DELETE /api/tickets/:id/anexos/:anexoId` seguido de `POST /api/tickets/:id/anexos`.
