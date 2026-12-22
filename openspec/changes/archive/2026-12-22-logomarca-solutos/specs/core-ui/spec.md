## ADDED Requirements

### Requirement: Logomarca legível em cada superfície
O sistema SHALL exibir a logomarca com contraste adequado sobre a interface clara, diretamente sobre o fundo da tela, sem superfície escura de apoio.

#### Scenario: Marca legível na barra superior
- **WHEN** a barra superior é exibida
- **THEN** a logomarca aparece legível sobre o fundo claro, sem cápsula escura

#### Scenario: Ícone da aba
- **WHEN** o sistema é aberto no navegador
- **THEN** a aba exibe o símbolo da marca, reconhecível em 16 pixels

### Requirement: Nome do produto na logomarca
A logomarca exibida na barra superior e na tela de Login NÃO DEVE conter um nome de produto ou de
cliente diferente do nome configurado. Quando o nome do produto configurado não for o desenhado na
logomarca, o sistema SHALL exibir apenas o símbolo da marca, acompanhado do nome em texto.

#### Scenario: Barra superior
- **WHEN** um usuário logado vê a barra superior, com a identidade "SOLUTOS — ISETES"
- **THEN** a barra exibe a logomarca com o nome "SOLUTOS", seguida do texto "ISETES"

#### Scenario: Tela de Login
- **WHEN** a tela de Login é aberta
- **THEN** ela exibe a logomarca vertical com o nome "SOLUTOS" e, abaixo, o nome do cliente

#### Scenario: Outro nome de produto
- **WHEN** o nome do produto configurado não é "SOLUTOS"
- **THEN** as telas exibem o símbolo e o nome configurado em texto

## REMOVED Requirements

### Requirement: Legibilidade da logomarca sobre fundo claro
**Reason**: descrevia a cápsula escura da logo antiga.
**Migration**: substituído por "Logomarca legível em cada superfície".

### Requirement: Logomarca coerente com o nome configurado
**Reason**: descrevia a fase provisória, sem uma logomarca com o nome "SOLUTOS".
**Migration**: substituído por "Nome do produto na logomarca".
