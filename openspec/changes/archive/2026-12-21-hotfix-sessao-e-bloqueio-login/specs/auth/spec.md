## MODIFIED Requirements

### Requirement: Proteção contra força bruta
O sistema SHALL contar, por e-mail, as tentativas de login com senha incorreta dentro de uma
janela deslizante de 15 minutos. A contagem é contínua enquanto cada falha ocorre a menos de
15 minutos da anterior. Uma falha ocorrida 15 minutos ou mais depois da anterior SHALL reiniciar a
contagem em 1.

Ao atingir 5 falhas na janela, o acesso por aquele e-mail SHALL ficar bloqueado por 5 minutos.
Durante o bloqueio, o sistema SHALL responder HTTP 429 com a mensagem "Muitas tentativas falhas.
Tente novamente em 5 minutos.", inclusive quando a senha informada estiver correta.

Enquanto o bloqueio não é atingido, a resposta de credencial inválida SHALL informar quantas
tentativas restam antes do bloqueio.

As respostas — mensagem, contagem de tentativas restantes e bloqueio — NÃO DEVEM permitir
distinguir um e-mail cadastrado de um inexistente.

Um login bem-sucedido, o desbloqueio manual e a reativação do usuário SHALL zerar a contagem. O fim
do bloqueio também reinicia a contagem: a primeira falha depois dele conta como a 1ª.

#### Scenario: Falhas antigas não se acumulam
- **WHEN** um usuário erra a senha 4 vezes ao longo de um dia, com mais de 15 minutos entre cada erro, e erra mais uma vez
- **THEN** o sistema responde 401 informando que restam 4 tentativas, e nenhum bloqueio é aplicado

#### Scenario: Bloqueio após 5 falhas
- **WHEN** um usuário erra a senha 5 vezes em menos de 15 minutos
- **THEN** a 5ª resposta é HTTP 429 com "Muitas tentativas falhas. Tente novamente em 5 minutos." e o acesso fica bloqueado por 5 minutos

#### Scenario: Tentativas restantes informadas
- **WHEN** um usuário erra a senha pela 3ª vez dentro da janela
- **THEN** o sistema responde 401 com "E-mail ou senha inválidos" e a informação de que restam 2 tentativas

#### Scenario: Senha correta durante o bloqueio
- **WHEN** um usuário bloqueado informa a senha correta antes de o bloqueio expirar
- **THEN** o sistema responde HTTP 429 e não emite sessão

#### Scenario: Bloqueio expira
- **WHEN** o período de 5 minutos de bloqueio expira e o usuário informa a senha correta
- **THEN** o sistema permite o login normalmente e zera a contagem de tentativas

#### Scenario: Nova falha depois do bloqueio expirar
- **WHEN** o bloqueio de 5 minutos expira e o usuário erra a senha mais uma vez
- **THEN** o sistema responde 401 informando que restam 4 tentativas, sem novo bloqueio imediato

#### Scenario: E-mail inexistente é indistinguível
- **WHEN** alguém tenta 5 vezes, em menos de 15 minutos, um e-mail que não está cadastrado
- **THEN** as respostas trazem as mesmas mensagens, a mesma contagem de tentativas restantes e o mesmo bloqueio que um e-mail cadastrado receberia

### Requirement: Primeiro login com senha temporária
O sistema SHALL forçar o usuário a alterar a senha no primeiro acesso realizado com senha
temporária. O usuário NÃO DEVE conseguir acessar nenhuma outra funcionalidade do sistema até que
defina uma nova senha pessoal.

Concluída a alteração, o sistema SHALL emitir uma sessão nova, sem a marca de alteração
obrigatória, que dá acesso imediato a todas as funcionalidades do perfil, sem exigir que o
usuário saia e entre novamente.

#### Scenario: Login com senha temporária força alteração
- **WHEN** um usuário realiza login com senha temporária definida pelo gestor
- **THEN** o sistema retorna um token JWT com flag `mustChangePassword: true` e o frontend redireciona obrigatoriamente para a tela de "Alteração de Senha"

#### Scenario: Tentativa de acessar funcionalidades sem alterar senha
- **WHEN** um usuário autenticado com flag `mustChangePassword: true` tenta acessar qualquer rota que não seja a de alteração de senha
- **THEN** o sistema redireciona para a tela de "Alteração de Senha" e impede o acesso

#### Scenario: Senha alterada com sucesso
- **WHEN** o usuário define uma nova senha que atende aos critérios (mínimo 6 caracteres) e confirma
- **THEN** o sistema atualiza o hash da senha, remove a flag `mustChangePassword`, emite uma sessão nova e redireciona o usuário para a tela inicial de seu perfil

#### Scenario: Primeira abertura de chamado logo após a troca de senha
- **WHEN** um Solicitante acaba de alterar a senha temporária e abre a tela "Abrir Novo Chamado" sem sair do sistema
- **THEN** os Tipos de Ocorrência, os Tipos de Problema e os níveis de urgência carregam normalmente

## ADDED Requirements

### Requirement: Sessão vencida detectada ao abrir ou retomar a aplicação
Ao abrir a aplicação e sempre que o usuário retornar a uma aba que estava oculta, o frontend SHALL
verificar a validade da sessão armazenada. Se a sessão estiver vencida, o sistema SHALL encerrá-la
e apresentar a tela de Login antes de disparar consultas que dependam dela, preservando o destino
para depois do login.

#### Scenario: Retorno à aba no dia seguinte
- **WHEN** o usuário deixa o sistema aberto na tela "Abrir Novo Chamado" durante a noite e volta à aba pela manhã
- **THEN** a tela de Login é apresentada sem que nenhuma lista de referência exiba mensagem de falha
- **AND** após o login o usuário retorna a "Abrir Novo Chamado" com as listas carregadas

#### Scenario: Sessão ainda válida
- **WHEN** o usuário retorna à aba antes de a sessão vencer
- **THEN** nenhuma navegação ocorre e o usuário continua onde estava

### Requirement: Dados em cache não atravessam sessões
O sistema SHALL descartar todos os dados e estados de consulta mantidos no navegador quando uma
sessão é iniciada ou encerrada. Nenhum dado, resultado de erro ou lista carregada numa sessão
DEVE ser exibido em outra sessão, do mesmo usuário ou de outro.

#### Scenario: Troca de usuário no mesmo computador
- **WHEN** o usuário A sai do sistema e o usuário B entra no mesmo navegador
- **THEN** nenhuma informação carregada para o usuário A é exibida ao usuário B, nem momentaneamente

#### Scenario: Erro de carregamento não sobrevive ao novo login
- **WHEN** uma lista falhou ao carregar, o usuário sai e entra novamente
- **THEN** a lista é buscada de novo no novo login, sem reaproveitar o estado de falha anterior
