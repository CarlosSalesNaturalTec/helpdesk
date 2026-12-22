## ADDED Requirements

### Requirement: Função/Cargo do usuário
O cadastro e a edição de usuários SHALL oferecer o campo opcional "Função / Cargo" (até 60 caracteres), de texto livre, com sugestões dos cargos já usados. Na gravação, o sistema SHALL aparar e colapsar espaços e, quando o valor coincidir sem diferença de caixa com um cargo já usado em qualquer Unidade, SHALL gravar a grafia existente. Só quem pode gerenciar o usuário SHALL editar o cargo. O cargo SHALL aparecer na listagem de usuários e, nos detalhes do chamado, junto ao nome de quem o abriu.

#### Scenario: Gestor informa o cargo
- **WHEN** um Gestor cadastra um Solicitante com a função "Enfermeiro"
- **THEN** o usuário é salvo com o cargo "Enfermeiro", que aparece na listagem

#### Scenario: Grafia existente é reaproveitada
- **WHEN** já existe um usuário com o cargo "Técnico de Enfermagem" e outro é salvo com "técnico de enfermagem  "
- **THEN** o cargo gravado é "Técnico de Enfermagem"

#### Scenario: Cargo é opcional
- **WHEN** um usuário é salvo sem cargo
- **THEN** o cadastro é aceito e a listagem exibe um traço na coluna Função

#### Scenario: Cargo visível no atendimento
- **WHEN** o Técnico abre os detalhes de um chamado aberto por uma Enfermeira
- **THEN** o nome de quem abriu aparece acompanhado do cargo "Enfermeira"

#### Scenario: Auto-edição não altera o cargo
- **WHEN** um Técnico edita os próprios dados pessoais
- **THEN** o cargo não é oferecido para edição e não pode ser alterado por essa via

### Requirement: Busca e filtros na listagem de usuários
A tela de Usuários SHALL oferecer busca por nome, e-mail ou CPF e filtros por Tipo de Ocorrência, Função, Papel e Situação (ativo, inativo, bloqueado); o Administrador SHALL também filtrar por Unidade. A listagem SHALL ser paginada no servidor, ordenada por nome, com o total de resultados. Busca e filtros SHALL ser aplicados dentro do escopo de listagem do papel e NÃO DEVEM ampliá-lo. Os filtros SHALL ficar na URL, preservados ao recarregar a página.

#### Scenario: Busca por parte do nome
- **WHEN** o Admin digita "silva" na busca
- **THEN** a lista apresenta os usuários cujo nome ou e-mail contém "silva", sem diferença de caixa

#### Scenario: Busca por CPF
- **WHEN** a gestão digita "123.456" na busca
- **THEN** a lista apresenta os usuários cujo CPF contém os dígitos "123456"

#### Scenario: Filtros combinados
- **WHEN** um Diretor filtra por Função "Enfermeiro" e Situação "Ativo"
- **THEN** a lista apresenta apenas os enfermeiros ativos da sua Unidade

#### Scenario: Filtro de bloqueados
- **WHEN** a gestão filtra por Situação "Bloqueado"
- **THEN** a lista apresenta apenas os usuários com bloqueio de login em vigor

#### Scenario: Filtro não amplia o escopo
- **WHEN** um Gestor envia diretamente o filtro de Unidade ou de Tipo de Ocorrência de outra área
- **THEN** o resultado continua restrito ao seu escopo de listagem

#### Scenario: Paginação
- **WHEN** o resultado tem 45 usuários
- **THEN** a lista apresenta 20 por página, o total de 45 e a navegação entre as páginas
