## ADDED Requirements

### Requirement: Desbloqueio manual de conta
O sistema SHALL permitir ao Administrador, ao Diretor e ao Gestor desbloquear a conta de um usuário
bloqueado por tentativas de login. O desbloqueio vale imediatamente e zera a contagem de
tentativas.

A ação SHALL respeitar a matriz de papéis gerenciáveis:

- um alvo fora do escopo de quem desbloqueia SHALL ser tratado como inexistente (HTTP 404);
- um alvo que não está bloqueado SHALL ser aceito sem efeito.

Na listagem de usuários, a interface SHALL indicar quais contas estão bloqueadas no momento e
oferecer a ação "Desbloquear" apenas para elas.

#### Scenario: Gestor desbloqueia um Solicitante da própria Unidade
- **WHEN** um Solicitante da "Unidade A" está bloqueado e um Gestor da "Unidade A" aciona "Desbloquear"
- **THEN** o Solicitante consegue entrar imediatamente com a senha correta

#### Scenario: Conta bloqueada sinalizada na listagem
- **WHEN** um Diretor abre a listagem de usuários e um dos usuários está bloqueado
- **THEN** a linha desse usuário indica o bloqueio e exibe a ação "Desbloquear"

#### Scenario: Alvo fora do escopo
- **WHEN** um Gestor de "Manutenção" tenta desbloquear, via API, um Técnico de "Tecnologia"
- **THEN** o sistema retorna HTTP 404 e o bloqueio permanece

#### Scenario: Solicitante não desbloqueia ninguém
- **WHEN** um Solicitante chama a rota de desbloqueio
- **THEN** o sistema retorna HTTP 403
