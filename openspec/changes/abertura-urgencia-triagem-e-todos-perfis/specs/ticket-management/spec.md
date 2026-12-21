## ADDED Requirements

### Requirement: Urgência "A classificar" destacada
O sistema SHALL exibir a urgência de um chamado ainda não classificado como "A classificar", com um selo visualmente distinto dos níveis de urgência, na listagem, nos cards, nos detalhes do chamado e na linha do tempo. Os níveis definidos SHALL ser exibidos pelos seus rótulos (Baixa, Média, Alta, Crítica), nunca pelo valor interno.

#### Scenario: Chamado novo do Solicitante na fila
- **WHEN** um Técnico abre a listagem com um chamado recém-aberto por um Solicitante
- **THEN** a coluna de urgência mostra o selo "A classificar"

#### Scenario: Rótulo do nível definido
- **WHEN** um chamado tem urgência "CRITICA"
- **THEN** a listagem e os detalhes exibem "Crítica"

### Requirement: Ação de classificar a urgência nos detalhes
O sistema SHALL oferecer na tela de detalhes, a quem tem o direito de classificar a urgência, um controle para escolher Baixa, Média, Alta ou Crítica enquanto o chamado não estiver fechado. Para quem não tem o direito, a urgência SHALL ser exibida apenas como informação.

#### Scenario: Técnico atribuído classifica pela tela
- **WHEN** o técnico atribuído abre um chamado "A classificar" e escolhe "Média"
- **THEN** a urgência exibida passa a "Média" e o evento de edição aparece na linha do tempo

#### Scenario: Solicitante vê a urgência sem poder alterá-la
- **WHEN** o Solicitante abre o próprio chamado
- **THEN** a urgência aparece como informação, sem controle de alteração
