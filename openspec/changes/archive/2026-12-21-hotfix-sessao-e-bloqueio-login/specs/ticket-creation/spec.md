## MODIFIED Requirements

### Requirement: Falha ao carregar dados de referência do formulário é visível e recuperável
O formulário de abertura de chamado depende de três conjuntos de dados de referência carregados do
servidor: Tipos de Ocorrência, Tipos de Problema e níveis de urgência.

Quando o carregamento de qualquer um deles falhar, o sistema SHALL exibir no lugar do seletor
correspondente:

- uma mensagem indicando que a lista não pôde ser carregada;
- um **código de ocorrência** curto, que o usuário pode informar à equipe de T.I.;
- uma ação "Tentar novamente", que refaz a busca sem recarregar a página.

O sistema NÃO DEVE, em nenhuma hipótese, apresentar um seletor habilitado e vazio como se não
houvesse opções cadastradas.

Enquanto qualquer um dos conjuntos de referência estiver ausente, o sistema SHALL manter a ação de
envio do chamado desabilitada, informando o motivo.

#### Scenario: Lista de Tipos de Ocorrência falha ao carregar
- **WHEN** a requisição dos Tipos de Ocorrência falha ao abrir a tela "Abrir Novo Chamado"
- **THEN** no lugar do seletor são exibidos a mensagem de falha, o código de ocorrência e a ação "Tentar novamente"
- **AND** a ação "Enviar Chamado" permanece desabilitada

#### Scenario: Recuperação sem recarregar a página
- **WHEN** o Solicitante aciona "Tentar novamente" e o servidor responde com sucesso
- **THEN** o seletor é preenchido com as opções, a mensagem de falha desaparece e o envio é liberado, sem que a página seja recarregada

#### Scenario: Falha isolada identifica qual lista quebrou
- **WHEN** apenas a lista de níveis de urgência falha e as demais carregam
- **THEN** somente o seletor de urgência exibe a mensagem de falha, enquanto Tipo de Ocorrência e Tipo de Problema seguem operáveis

#### Scenario: Instabilidade momentânea é absorvida sem erro
- **WHEN** a primeira requisição de um conjunto de referência falha por indisponibilidade momentânea do servidor e uma repetição subsequente tem sucesso
- **THEN** a lista é preenchida normalmente e nenhuma mensagem de falha chega a ser exibida ao Solicitante

## ADDED Requirements

### Requirement: Registro diagnóstico de falha ao carregar dados de referência
Quando o carregamento de um conjunto de referência do formulário de abertura terminar em falha
exibida ao usuário, o sistema SHALL registrar no log do servidor uma ocorrência identificada pelo
mesmo código exibido na tela. O registro contém:

- o conjunto que falhou;
- o tipo de falha (rede, tempo esgotado ou resposta HTTP, com o status);
- o número de tentativas e o tempo decorrido;
- se o navegador se declarava conectado;
- há quanto tempo a sessão local havia vencido, quando for o caso;
- o identificador do usuário, quando conhecido;
- a versão da aplicação.

O registro NÃO DEVE conter senha, token ou conteúdo de chamados.

O envio do registro NÃO DEVE exigir sessão válida, porque a falha pode decorrer justamente da
sessão. O servidor SHALL limitar o tamanho e a frequência dos registros aceitos. A falha no envio
do registro NÃO DEVE afetar a tela.

#### Scenario: T.I. localiza a ocorrência informada pelo usuário
- **WHEN** um Solicitante informa à T.I. o código exibido na falha de carregamento
- **THEN** a T.I. encontra no log do servidor um registro com esse código e os dados da falha

#### Scenario: Registro sem sessão válida
- **WHEN** a falha ocorre com a sessão local já vencida
- **THEN** o registro é aceito pelo servidor e informa há quanto tempo a sessão havia vencido

#### Scenario: Envio em excesso
- **WHEN** um mesmo endereço envia registros acima do limite de frequência
- **THEN** o servidor recusa os excedentes sem registrá-los
