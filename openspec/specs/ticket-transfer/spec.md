# ticket-transfer Specification

## Purpose

Transferência de chamados entre Tipos de Ocorrência e Unidades: quem pode, o que muda no chamado, o registro no histórico e os avisos antes de confirmar.

## Requirements

### Requirement: Transferência de chamado entre áreas e Unidades
O sistema SHALL permitir transferir um chamado para qualquer Tipo de Ocorrência ativo de qualquer Unidade, por `PATCH /api/tickets/:id/transfer`, com um Tipo de Problema ativo do Tipo de Ocorrência de destino e uma observação opcional. O destino DEVE diferir do atual na Unidade ou no Tipo de Ocorrência.

#### Scenario: Troca só de área na mesma Unidade
- **WHEN** um Diretor transfere um chamado de "Tecnologia" para "Manutenção" na mesma Unidade
- **THEN** a transferência é realizada

#### Scenario: Tipo de Problema de outra área é recusado
- **WHEN** a transferência para "Manutenção" informa um Tipo de Problema de "Tecnologia"
- **THEN** o sistema retorna HTTP 400 e o chamado não muda

#### Scenario: Destino igual ao atual é recusado
- **WHEN** a transferência informa a Unidade e o Tipo de Ocorrência em que o chamado já está
- **THEN** o sistema retorna HTTP 400 e o chamado não muda

#### Scenario: Chamado alterado durante a transferência
- **WHEN** o chamado é resolvido por outra pessoa entre a leitura e a gravação da transferência
- **THEN** o sistema retorna HTTP 409 e a transferência não ocorre

### Requirement: Estado do chamado transferido
O chamado transferido SHALL pertencer à Unidade e ao Tipo de Ocorrência de destino, no status "Aberto", sem Técnico e sem Razão da Pendência, com o título recomposto. A urgência, as mensagens e os anexos SHALL ser preservados.

#### Scenario: Transferência para outra Unidade
- **WHEN** um Gestor de "Tecnologia" da "Unidade A" transfere um chamado Em Andamento para "Manutenção" da "Unidade B"
- **THEN** o chamado fica "Aberto" e sem Técnico na fila de "Manutenção" da "Unidade B"
- **AND** a equipe da "Unidade A" recebe HTTP 404 ao acessá-lo

#### Scenario: Solicitante continua acompanhando
- **WHEN** o chamado de um Solicitante da "Unidade A" é transferido para a "Unidade B"
- **THEN** o Solicitante continua a vê-lo, a trocar mensagens e a poder fechá-lo com avaliação quando resolvido

### Requirement: Quem pode transferir
Gestor, Diretor e Administrador SHALL transferir os chamados do seu escopo de atendimento. O Técnico SHALL transferir os chamados do seu escopo de que é o responsável e os que estão "Aberto" ou "Reaberto". Quem não vê o chamado SHALL receber HTTP 404; quem o vê sem esse direito, HTTP 403. Chamados "Resolvido" ou "Fechado" NÃO DEVEM ser transferidos (HTTP 422).

#### Scenario: Técnico devolve chamado aberto na área errada
- **WHEN** um Técnico de "Tecnologia" transfere para "Manutenção" um chamado "Aberto" da sua fila
- **THEN** a transferência é realizada sem que ele precise assumir o chamado

#### Scenario: Técnico não transfere chamado de um colega
- **WHEN** um Técnico tenta transferir um chamado Em Andamento atribuído a outro Técnico da mesma área
- **THEN** o sistema retorna HTTP 403

#### Scenario: Autor fora do escopo não transfere
- **WHEN** um Solicitante, ou um Técnico que abriu um chamado para outra área, tenta transferi-lo
- **THEN** o sistema retorna HTTP 403

#### Scenario: Gestor não transfere chamado de outra área
- **WHEN** um Gestor de "Manutenção" tenta transferir um chamado de "Tecnologia" aberto por outra pessoa
- **THEN** o sistema retorna HTTP 404

#### Scenario: Chamado resolvido não é transferido
- **WHEN** um Diretor tenta transferir um chamado "Resolvido"
- **THEN** o sistema retorna HTTP 422

### Requirement: Registro da transferência no histórico
Cada transferência SHALL gravar no histórico um evento com a Unidade, o Tipo de Ocorrência e o Tipo de Problema de origem e de destino, o autor, o Técnico anterior e a observação, quando houver, e a mudança de status, quando ocorrer. O evento de abertura SHALL continuar a exibir o Tipo de Ocorrência e o Tipo de Problema originais.

#### Scenario: Linha do tempo da transferência
- **WHEN** a equipe de destino abre um chamado transferido
- **THEN** a linha do tempo mostra de onde ele veio, para onde foi, quem o transferiu e a observação

#### Scenario: Pendência termina na transferência
- **WHEN** um chamado "Pendente" é transferido
- **THEN** o tempo em "Pendente" descontado do TMA vai só até o momento da transferência

### Requirement: Confirmação informada da transferência
Antes de confirmar, a tela SHALL avisar que a equipe atual deixará de ver o chamado. Quando nenhum Técnico ou Gestor ativo atender a combinação de Unidade e Tipo de Ocorrência escolhida, a tela SHALL avisar, sem impedir a transferência. Quem perder o acesso ao transferir SHALL ser levado à lista de chamados com uma confirmação.

#### Scenario: Destino sem equipe
- **WHEN** o usuário escolhe "Manutenção" da "Unidade B", que não tem Técnico nem Gestor ativo nessa área
- **THEN** a tela avisa que ninguém da área verá o chamado até haver equipe e permite confirmar mesmo assim

#### Scenario: Técnico transfere e perde o acesso
- **WHEN** um Técnico confirma a transferência para outra área
- **THEN** ele volta à lista de chamados com a mensagem de que o chamado foi transferido
