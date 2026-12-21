## ADDED Requirements

### Requirement: Urgência "A classificar" nos relatórios
O sistema SHALL tratar a urgência ainda não definida como a categoria "A classificar" nos relatórios: na distribuição por urgência da tela de relatórios e na coluna de urgência da lista de chamados do PDF. O sistema NÃO DEVE exibir valor vazio nem o valor interno do enum nessas superfícies.

#### Scenario: Distribuição por urgência com chamados não classificados
- **WHEN** um Gestor gera a distribuição por urgência de um período com 3 chamados ainda não classificados
- **THEN** o gráfico apresenta a categoria "A classificar" com 3 chamados, ao lado dos níveis definidos

#### Scenario: PDF com chamado não classificado
- **WHEN** o PDF de relatório lista um chamado sem urgência definida
- **THEN** a coluna de urgência desse chamado exibe "A classificar"
