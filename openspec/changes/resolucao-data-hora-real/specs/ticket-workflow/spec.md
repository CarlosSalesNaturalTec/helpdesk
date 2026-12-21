## ADDED Requirements

### Requirement: Data/hora real da resolução
Ao resolver um chamado, o sistema SHALL oferecer o campo "Data/Hora de Resolução", preenchido com a hora atual e editável, para registrar quando o serviço realmente terminou. O sistema SHALL gravar a hora informada no chamado e, no histórico, ao lado da hora do registro. Uma resolução sem o campo SHALL valer a hora do registro. A reabertura SHALL limpar a hora de resolução do chamado.

#### Scenario: Resolução com a hora padrão
- **WHEN** o Técnico resolve um chamado sem alterar o campo "Data/Hora de Resolução"
- **THEN** a resolução vale a hora do registro, e o detalhe exibe "Resolvido em" com essa hora

#### Scenario: Resolução com hora anterior ao registro
- **WHEN** o Técnico assumiu o chamado às 09:00, concluiu o serviço às 10:40 e registra a resolução às 15:12 informando 10:40
- **THEN** o chamado é resolvido com hora de resolução 10:40, e a linha do tempo exibe "Atendimento concluído às 10:40 (registrado às 15:12)"

#### Scenario: Reabertura limpa a hora de resolução
- **WHEN** um chamado resolvido e fechado é reaberto
- **THEN** o chamado deixa de exibir "Resolvido em" até a próxima resolução, e o histórico preserva a resolução anterior com as duas horas

### Requirement: Limites da hora de resolução
A hora de resolução informada SHALL ficar entre o início do atendimento atual (a atribuição ou a última retomada para "Em Andamento", comparada em minutos) e o momento do registro. Fora desse intervalo, a resolução DEVE ser recusada com uma mensagem que informe o limite violado.

#### Scenario: Hora antes do início do atendimento é recusada
- **WHEN** o Técnico assumiu o chamado às 09:00 e informa 08:30 como hora de resolução
- **THEN** a resolução é recusada com a mensagem de que ela não pode ser anterior ao início do atendimento, informando a data e a hora desse início, e o chamado permanece "Em Andamento"

#### Scenario: Hora no futuro é recusada
- **WHEN** o Técnico informa uma hora de resolução posterior ao momento do registro
- **THEN** a resolução é recusada com a mensagem de que ela não pode estar no futuro

#### Scenario: Retomada de Pendente move o limite inferior
- **WHEN** um chamado ficou Pendente e foi retomado às 14:00, e o Técnico informa 13:30 como hora de resolução
- **THEN** a resolução é recusada, porque o atendimento atual começou às 14:00
