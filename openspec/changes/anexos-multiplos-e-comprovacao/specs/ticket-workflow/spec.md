## MODIFIED Requirements

### Requirement: Registro de edição de campo no histórico
O sistema SHALL registrar na linha do tempo do chamado um evento do tipo `EDICAO` sempre que um campo do chamado for alterado fora das transições de status, contendo o campo alterado, o valor anterior, o valor novo, o autor e a data/hora.

O tipo `EDICAO` SHALL existir de forma consistente no enum do banco de dados, no enum compartilhado de validação e na apresentação da linha do tempo, e SHALL ser apresentado com rótulo e ícone próprios — nunca no tratamento padrão de tipo desconhecido.

Nesta capacidade, os campos que produzem evento de edição são a localidade, a urgência e os anexos do chamado. Uma urgência anterior vazia SHALL ser apresentada como "A classificar". Para anexos acrescentados ou removidos depois da abertura, o evento SHALL informar a origem (abertura ou comprovação) e os nomes dos arquivos: no acréscimo, sem valor anterior; na remoção, sem valor novo.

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


#### Scenario: Comprovação anexada registrada
- **WHEN** o Técnico atribuído anexa "foto-reparo.jpg" e "os-assinada.pdf" como comprovação
- **THEN** a linha do tempo apresenta um evento de edição "Comprovação anexada" com os nomes dos dois arquivos, o autor e a data/hora

#### Scenario: Remoção de anexo registrada
- **WHEN** o Solicitante remove o anexo "foto-errada.jpg" que havia enviado
- **THEN** a linha do tempo apresenta um evento de edição "Anexo removido" com o nome do arquivo, o autor e a data/hora
