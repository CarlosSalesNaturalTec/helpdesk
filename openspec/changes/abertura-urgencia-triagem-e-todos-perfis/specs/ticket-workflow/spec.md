## MODIFIED Requirements

### Requirement: Fechamento com pesquisa de satisfação
O sistema SHALL exigir que quem abriu o chamado avalie o atendimento antes de concluir o fechamento, qualquer que seja o seu perfil. Ao acionar "Fechar Chamado" em um chamado "Resolvido", o sistema DEVE apresentar a tela de pesquisa de satisfação (1 a 5 estrelas). O fechamento só DEVE ser concluído após a seleção de uma nota. Para quem abriu o chamado, a interface NÃO DEVE oferecer o fechamento sem avaliação.

#### Scenario: Solicitante fecha com avaliação
- **WHEN** o Solicitante acessa um chamado "Resolvido", aciona "Fechar Chamado", seleciona 4 estrelas e confirma
- **THEN** o chamado transita para "Fechado", a nota é registrada, e o chamado não pode mais ser alterado diretamente

#### Scenario: Fechamento administrativo por Gestor ou Diretor
- **WHEN** um Gestor de TI ou Diretor aciona "Fechar Chamado" em um chamado "Resolvido" de sua Unidade, aberto por outra pessoa
- **THEN** o chamado transita para "Fechado" sem acionar a pesquisa de satisfação, e a ação é registrada no histórico

#### Scenario: Gestor fecha e avalia o chamado que abriu
- **WHEN** um Gestor acessa um chamado "Resolvido" que ele mesmo abriu
- **THEN** a interface oferece "Fechar Chamado" com a pesquisa de satisfação e não oferece o fechamento sem avaliação

### Requirement: Registro de edição de campo no histórico
O sistema SHALL registrar na linha do tempo do chamado um evento do tipo `EDICAO` sempre que um campo do chamado for alterado fora das transições de status, contendo o campo alterado, o valor anterior, o valor novo, o autor e a data/hora.

O tipo `EDICAO` SHALL existir de forma consistente no enum do banco de dados, no enum compartilhado de validação e na apresentação da linha do tempo, e SHALL ser apresentado com rótulo e ícone próprios — nunca no tratamento padrão de tipo desconhecido.

Nesta capacidade, os campos que produzem evento de edição são a localidade e a urgência do chamado. Uma urgência anterior vazia SHALL ser apresentada como "A classificar".

#### Scenario: Correção de localidade registrada
- **WHEN** a localidade de um chamado é corrigida de "Recepção" para "Sala de Medicação"
- **THEN** a linha do tempo passa a apresentar um evento de edição informando o autor, a data/hora, o valor anterior e o valor novo

#### Scenario: Evento apresentado com identidade própria
- **WHEN** um chamado com evento de edição tem sua linha do tempo exibida
- **THEN** o evento aparece com rótulo e ícone próprios, em ordem cronológica junto aos demais eventos

#### Scenario: Paridade do enum entre as camadas
- **WHEN** o tipo `EDICAO` é acrescentado ao enum de tipos de histórico
- **THEN** ele consta igualmente do schema do banco de dados, do enum compartilhado de validação e do tratamento de apresentação

#### Scenario: Classificação da urgência registrada
- **WHEN** a urgência de um chamado "A classificar" é definida como "Alta"
- **THEN** a linha do tempo apresenta um evento de edição da urgência de "A classificar" para "Alta", com o autor e a data/hora

## ADDED Requirements

### Requirement: Classificação da urgência pela equipe
O sistema SHALL permitir definir ou alterar a urgência (Baixa, Média, Alta ou Crítica) de um chamado ainda não fechado ao técnico atribuído ao chamado e, dentro do seu escopo, ao Gestor, ao Diretor e ao Administrador. O sistema NÃO DEVE permitir voltar uma urgência definida para "A classificar".

O servidor SHALL responder 404 a quem não enxerga o chamado, 403 a quem o enxerga sem ter o direito de classificá-lo (o Solicitante, o Técnico não atribuído ou o autor fora do escopo de atendimento) e recusar a alteração em chamado fechado. Informar a urgência que o chamado já tem NÃO DEVE gerar evento no histórico.

#### Scenario: Técnico atribuído classifica
- **WHEN** o técnico atribuído define a urgência "Crítica" num chamado "A classificar"
- **THEN** a urgência passa a "Crítica" e o histórico registra a edição

#### Scenario: Gestor reclassifica no seu escopo
- **WHEN** um Gestor altera de "Baixa" para "Alta" a urgência de um chamado da sua Unidade e Tipo de Ocorrência
- **THEN** a urgência passa a "Alta" e o histórico registra a edição

#### Scenario: Técnico não atribuído é recusado
- **WHEN** um Técnico do escopo do chamado, mas não atribuído a ele, tenta classificar a urgência
- **THEN** o sistema responde 403 e a urgência não muda

#### Scenario: Solicitante não classifica
- **WHEN** o Solicitante tenta alterar a urgência do próprio chamado
- **THEN** o sistema responde 403 e a urgência não muda

#### Scenario: Chamado fechado
- **WHEN** alguém com o direito tenta alterar a urgência de um chamado "Fechado"
- **THEN** o sistema recusa a alteração e orienta a reabrir o chamado
