## MODIFIED Requirements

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

## ADDED Requirements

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
