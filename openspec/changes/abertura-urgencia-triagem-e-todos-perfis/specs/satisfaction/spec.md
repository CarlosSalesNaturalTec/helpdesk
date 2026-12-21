## MODIFIED Requirements

### Requirement: Avaliação obrigatória no fechamento pelo Solicitante
O sistema SHALL exigir que quem abriu o chamado — o Solicitante ou um usuário de outro perfil que o tenha aberto — avalie o atendimento ao fechá-lo. A tela de avaliação DEVE apresentar 5 estrelas com a pergunta "Como você avalia o atendimento recebido?". O fechamento NÃO DEVE ser concluído até que uma nota de 1 a 5 seja selecionada.

#### Scenario: Solicitante avalia e fecha
- **WHEN** o Solicitante acessa um chamado "Resolvido", aciona "Fechar Chamado", seleciona 4 estrelas e confirma
- **THEN** o chamado transita para "Fechado" e a nota é registrada vinculada ao chamado, Solicitante, Unidade e data de fechamento

#### Scenario: Fechamento bloqueado sem avaliação
- **WHEN** o Solicitante tenta fechar o chamado sem selecionar uma nota de 1 a 5 estrelas
- **THEN** o sistema impede o fechamento e solicita a seleção de uma nota

#### Scenario: Técnico avalia o chamado que abriu
- **WHEN** um Técnico abre um chamado de "Manutenção", ele é resolvido, e o Técnico aciona "Fechar Chamado" com 5 estrelas
- **THEN** o chamado transita para "Fechado" e a nota é registrada como a de qualquer solicitante
