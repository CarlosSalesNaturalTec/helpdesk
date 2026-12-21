# Capability: core-ui

## Purpose
TBD

## Requirements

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

### Requirement: Link para o manual do usuário na navbar
A navbar DEVE exibir um link "Manual" que abre o manual do sistema em uma nova aba, visível a todas as personas. O link DEVE ser o **último** item da lista de navegação, depois dos itens administrativos (Usuários, Unidades, Tipos de Ocorrência, Tipos de Problema quando visíveis ao perfil do usuário) — o manual é referência auxiliar, não área de trabalho, e não deve interromper o agrupamento desses itens.

#### Scenario: Usuário clica em Manual
- **WHEN** qualquer usuário autenticado clica no link "Manual" na navbar
- **THEN** o manual abre em uma nova aba, em `/manual/index.html`, e a aba original permanece na tela atual da aplicação

#### Scenario: Posição do link para um Administrador
- **WHEN** um Administrador (que vê todos os itens da navbar, incluindo Usuários, Unidades, Tipos de Ocorrência e Tipos de Problema) visualiza a navbar
- **THEN** "Manual" aparece depois de "Tipos de Problema", como o último item da lista

#### Scenario: Posição do link para um Solicitante
- **WHEN** um Solicitante (que não vê os itens administrativos) visualiza a navbar
- **THEN** "Manual" ainda aparece como o último item, depois de "Abrir Chamado"

### Requirement: Paleta clara como tema único
O sistema SHALL apresentar toda a interface sobre superfícies claras, com texto escuro. O tema SHALL ser fixo: não há alternador, preferência persistida nem resposta a `prefers-color-scheme`.

O fundo da aplicação SHALL ser um claro suave capaz de servir de substrato ao efeito de vidro dos painéis, e NÃO um branco chapado — sem substrato, o `backdrop-filter` não produz efeito algum.

#### Scenario: Aplicação carrega em tema claro
- **WHEN** um usuário autenticado acessa qualquer tela do sistema
- **THEN** o fundo da página é claro e o texto principal é escuro
- **AND** nenhuma superfície escura remanescente aparece fora dos elementos deliberadamente escuros

#### Scenario: Preferência de sistema é ignorada
- **WHEN** um usuário com o sistema operacional configurado em modo escuro acessa a aplicação
- **THEN** a interface permanece clara

### Requirement: Efeito de vidro preservado em versão clara
O sistema SHALL manter o tratamento de vidro (`backdrop-filter`) nos painéis, com fundo branco translúcido, borda de baixo contraste e sombra suave.

#### Scenario: Painel exibe translucidez sobre o fundo
- **WHEN** um painel é renderizado sobre a área de conteúdo
- **THEN** o painel apresenta fundo branco translúcido com desfoque do que está atrás
- **AND** a borda e a sombra permanecem sutis, sem o peso de sombras escuras herdadas do tema anterior

### Requirement: Contraste conforme WCAG AA
O sistema SHALL garantir razão de contraste mínima de 4.5:1 para texto normal e 3:1 para texto grande e elementos de interface, sobre as superfícies claras.

O token de texto secundário SHALL ser escurecido: o valor atual reprova sobre fundo claro.

#### Scenario: Texto secundário é legível
- **WHEN** um rótulo de formulário ou texto auxiliar é exibido sobre um painel claro
- **THEN** a razão de contraste com o fundo é de no mínimo 4.5:1

#### Scenario: Badges de papel e status permanecem legíveis
- **WHEN** badges de papel de usuário e de status de chamado são exibidos
- **THEN** cada combinação de texto e fundo atinge no mínimo 4.5:1
- **AND** os matizes semânticos de status permanecem distinguíveis entre si

#### Scenario: Campo desabilitado continua perceptível
- **WHEN** um campo de formulário desabilitado é exibido
- **THEN** seu conteúdo permanece legível e seu estado desabilitado permanece visualmente distinto

### Requirement: Cores definidas exclusivamente por tokens
O sistema SHALL definir todas as cores da interface por meio de variáveis CSS no `:root`. Nenhum componente SHALL declarar cor por literal hexadecimal ou `rgba()` fora dessa camada, seja na folha de estilo, seja em estilo inline de componentes React.

#### Scenario: Componente não declara cor literal
- **WHEN** o código-fonte do frontend é inspecionado em busca de literais de cor fora das definições de token
- **THEN** nenhuma ocorrência é encontrada em estilos inline de componentes nem em regras da folha de estilo

### Requirement: Gráficos calibrados para fundo claro
O sistema SHALL renderizar os gráficos com grade, eixos, dica de contexto (tooltip) e preenchimento de pontos adequados a fundo claro, mantendo as séries distinguíveis entre si.

#### Scenario: Gráfico de tendência é legível
- **WHEN** o dashboard exibe a série temporal de 30 dias
- **THEN** a grade, os rótulos de eixo e o tooltip são legíveis sobre o fundo claro
- **AND** as séries permanecem distinguíveis uma da outra

#### Scenario: Gráfico embutido no PDF fica coerente
- **WHEN** um gestor gera o relatório em PDF, cuja imagem do gráfico é capturada do cliente e inserida numa página branca
- **THEN** o gráfico impresso é legível e coerente com a página, sem fundo escuro

### Requirement: Legibilidade da logomarca sobre fundo claro
O sistema SHALL exibir a logomarca com contraste adequado sobre a interface clara. Como o ativo atual é desenhado para fundo escuro, o sistema SHALL acomodá-lo numa superfície escura contida, sem alterar o ativo.

#### Scenario: Marca permanece legível na navbar
- **WHEN** a navbar é exibida no tema claro
- **THEN** a logomarca aparece sobre uma superfície que preserva seu contraste original

#### Scenario: Acomodação não impede uma variante clara futura
- **WHEN** um ativo claro da marca for adicionado ao mapa de variantes do componente de logomarca
- **THEN** passar a usá-lo é uma alteração aditiva, sem exigir mudança de layout

### Requirement: Política de repetição das requisições de leitura
O sistema SHALL repetir automaticamente as requisições de leitura que falharem por falha de rede,
por ausência de resposta ou por erro do servidor (HTTP 5xx). As repetições usam intervalo
crescente e cobrem pelo menos 30 segundos a partir da primeira tentativa, de modo a absorver a
partida de uma instância fria do backend e a reconexão de rede de um aparelho que sai do repouso,
sem expor erro ao usuário.

Respostas de cliente (HTTP 4xx) NÃO DEVEM ser repetidas, porque uma nova tentativa idêntica não
muda o resultado.

Uma leitura que terminou em falha SHALL ser refeita automaticamente quando o navegador recuperar a
conexão de rede e quando o usuário voltar a uma aba que estava oculta.

Operações de escrita NÃO DEVEM ser repetidas automaticamente, para não produzir efeitos duplicados.

#### Scenario: Leitura durante inicialização do backend
- **WHEN** uma tela consulta o backend enquanto uma instância está subindo e a primeira tentativa falha
- **THEN** o sistema repete a requisição com intervalo crescente e apresenta os dados assim que uma tentativa tiver sucesso

#### Scenario: Rede ainda reconectando
- **WHEN** o aparelho sai do repouso e as primeiras requisições falham por falta de rede durante 20 segundos
- **THEN** os dados são apresentados assim que a rede volta, sem mensagem de falha

#### Scenario: Erro de cliente não é repetido
- **WHEN** uma leitura recebe HTTP 403 ou 404
- **THEN** o sistema não repete a requisição e trata o resultado imediatamente

#### Scenario: Retomada depois de uma falha
- **WHEN** uma lista exibe a mensagem de falha e, depois, o navegador recupera a conexão ou o usuário volta à aba
- **THEN** a lista é buscada novamente sem ação do usuário

#### Scenario: Criação de chamado não é repetida
- **WHEN** o envio de um novo chamado falha
- **THEN** o sistema não reenvia a requisição automaticamente e nenhum chamado duplicado é criado

### Requirement: Chave de cache distinta por recorte de dados
Quando duas telas consomem o mesmo recurso com recortes diferentes, o sistema SHALL usar chaves de cache distintas, de modo que o resultado de um recorte nunca seja servido no lugar do outro.

#### Scenario: Filtro de listagem e seletor de abertura não compartilham cache
- **WHEN** o filtro por Tipo de Ocorrência da listagem (que apresenta todos os tipos, inclusive inativos) e um seletor que apresenta apenas os tipos ativos são usados na mesma sessão
- **THEN** cada um exibe o seu próprio recorte, independentemente de qual tela foi aberta primeiro

### Requirement: Rótulos de status derivados de fonte única
O sistema SHALL apresentar o status de um chamado por um rótulo legível em português, nunca pelo identificador interno do status. Essa correspondência entre identificador e rótulo SHALL ter uma única definição compartilhada entre frontend e backend, de modo que o rótulo exibido seja idêntico em todas as superfícies: etiquetas na listagem, nos cartões de chamado e na tela de detalhes, eventos de mudança de status na linha do tempo, filtro de status da listagem e relatório em PDF.

Um rótulo novo ou alterado SHALL exigir uma única edição para valer em todas essas superfícies.

#### Scenario: Mesmo rótulo em todas as superfícies
- **WHEN** um usuário vê um chamado no desvio de pendência na listagem, no cartão, na tela de detalhes, na linha do tempo, no filtro de status e no relatório em PDF
- **THEN** todas as seis superfícies exibem "Pendente"

#### Scenario: Identificador interno nunca aparece
- **WHEN** qualquer status é apresentado ao usuário
- **THEN** o texto exibido é o rótulo em português, sem os identificadores internos em maiúsculas e sem sublinhados

#### Scenario: Alteração de rótulo em um único ponto
- **WHEN** o rótulo de um status é alterado na definição compartilhada
- **THEN** todas as superfícies passam a exibir o novo rótulo, sem edição adicional em cada tela

### Requirement: Aquecimento do backend na tela de Login
Ao exibir a tela de Login, o sistema SHALL acionar o backend com uma requisição leve, sem
autenticação e sem efeitos. Assim, a partida de uma instância fria ocorre enquanto o usuário
digita as credenciais. A falha dessa requisição NÃO DEVE ser exibida ao usuário nem impedir o
login.

#### Scenario: Primeiro acesso do dia
- **WHEN** o usuário abre a tela de Login com o backend sem instâncias ativas
- **THEN** o backend começa a subir no momento da abertura da tela, e não só no envio do formulário

#### Scenario: Backend indisponível
- **WHEN** a requisição de aquecimento falha
- **THEN** nenhuma mensagem é exibida e o formulário de Login funciona normalmente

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
