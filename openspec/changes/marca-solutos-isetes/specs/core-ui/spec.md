## MODIFIED Requirements

### Requirement: System Identity
O sistema SHALL derivar sua identidade visível da composição de `APP_NAME` (nome do produto) e
`CLIENT_NAME` (nome do cliente), e seus equivalentes `VITE_` no frontend, definidos em tempo de
build/deploy. Isso vale para todos os identificadores globais voltados ao usuário: título da aba
do navegador, cabeçalho da aplicação, assinatura dos e-mails, cabeçalho e nome do arquivo dos PDFs
e título do manual.

O nome composto SHALL ser `"{APP_NAME} — {CLIENT_NAME}"` quando `CLIENT_NAME` estiver preenchido,
e `"{APP_NAME}"` sozinho quando `CLIENT_NAME` for **vazio**. Uma `CLIENT_NAME` vazia é uma
configuração válida e intencional: o sistema NÃO DEVE substituí-la por um valor padrão.

O nome do produto é **SOLUTOS** em toda publicação, inclusive em forks feitos para outros
clientes. Só o nome do cliente varia entre publicações. Na ausência de configuração, os valores
padrão SHALL ser "SOLUTOS" e "ISETES". Nenhum nome SHALL aparecer em outro ponto do código além
desses valores padrão.

#### Scenario: User views the page
- **WHEN** user loads any page in the browser
- **THEN** the browser tab title MUST display the configured composed name
- **THEN** the main header/logo area MUST display the configured composed name
- **AND** no product or client name is hardcoded in the application outside the configuration defaults

#### Scenario: Cliente preenchido
- **WHEN** o sistema é publicado com `APP_NAME="SOLUTOS"` e `CLIENT_NAME="ISETES"`
- **THEN** o título da aba e o cabeçalho exibem "SOLUTOS — ISETES"

#### Scenario: Cliente vazio exibe apenas o nome da aplicação
- **WHEN** o sistema é publicado com `APP_NAME="SOLUTOS"` e `CLIENT_NAME=""`
- **THEN** o título da aba exibe "SOLUTOS", sem travessão residual nem espaço à direita
- **AND** o cabeçalho da aplicação exibe "SOLUTOS", sem elemento vazio na navbar
- **AND** nenhum valor padrão de cliente é reintroduzido

#### Scenario: Identidade propagada aos artefatos gerados
- **WHEN** o sistema está publicado com `APP_NAME="SOLUTOS"` e `CLIENT_NAME="ISETES"`
- **THEN** o cabeçalho do PDF de relatório exibe "Relatório SOLUTOS — ISETES"
- **AND** o arquivo baixado é nomeado a partir do slug "solutos_isetes"
- **AND** a assinatura dos e-mails de notificação exibe "SOLUTOS — ISETES"
- **AND** o título do manual publicado exibe "SOLUTOS — ISETES"

#### Scenario: Fork para outro cliente
- **WHEN** um fork do repositório é publicado para outro cliente, alterando apenas o nome do cliente nas substituições do deploy
- **THEN** a identidade exibida é "SOLUTOS — {novo cliente}", sem nenhuma mudança de código

## ADDED Requirements

### Requirement: Logomarca coerente com o nome configurado
A logomarca exibida na barra superior e na tela de Login NÃO DEVE conter um nome de produto ou de
cliente diferente do nome configurado. Enquanto não houver um ativo de logomarca com o nome
vigente, o sistema SHALL exibir apenas o símbolo da marca, sem texto, acompanhado do nome
composto em texto.

#### Scenario: Barra superior até a logomarca nova
- **WHEN** um usuário logado vê a barra superior, com a identidade "SOLUTOS — ISETES" e sem ativo de logomarca com o nome "SOLUTOS"
- **THEN** a barra exibe o símbolo da marca seguido do texto "SOLUTOS ISETES", e nenhuma imagem com o nome "SOLUTUS"

#### Scenario: Tela de Login até a logomarca nova
- **WHEN** a tela de Login é aberta
- **THEN** ela exibe o símbolo da marca e o título "SOLUTOS — ISETES", e nenhuma imagem com outro nome
