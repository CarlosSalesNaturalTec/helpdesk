# Acesso e segurança

## Perfis

O sistema tem 5 perfis (`role`): **Solicitante**, **Técnico**, **Gestor**, **Diretor** e **Administrador**. Cada endpoint da API é restrito a um subconjunto de perfis; a interface esconde o que o usuário não tem permissão de usar, mas a validação real acontece sempre no backend.

## Isolamento por Unidade e Tipo de Ocorrência

- **Solicitante** só vê os próprios chamados.
- **Técnico, Gestor e Diretor** só veem dados da própria Unidade. **Técnico e Gestor** são ainda mais restritos: apenas chamados do seu Tipo de Ocorrência dentro da Unidade — o Gestor não é mais um "Gestor de TI" genérico, sua área é definida pelo Tipo de Ocorrência associado ao seu cadastro (ex.: "Gestor de Manutenção").
- **Diretor** vê todos os Tipos de Ocorrência da própria Unidade, sem essa restrição adicional.
- **Administrador** não tem restrição — enxerga todas as Unidades.

Essa regra é aplicada em toda consulta relevante do backend (listagem de chamados, dashboard, relatórios, gestão de usuários) — nunca apenas na interface.

## Autenticação

- Login com e-mail e senha, protegido por hash **bcrypt**.
- Sessão via **JWT** com expiração de **15 minutos**.
- **Bloqueio por tentativas:** contam apenas as senhas incorretas dos **últimos 15 minutos**. Na 5ª
  falha dentro desse intervalo, o acesso por aquele e-mail fica bloqueado por **5 minutos**.
  - A cada erro, a tela de Login informa quantas tentativas restam.
  - Erros antigos não se acumulam: uma falha mais de 15 minutos depois da anterior recomeça a
    contagem. O fim do bloqueio também recomeça a contagem.
  - Um e-mail que não existe recebe exatamente as mesmas mensagens e o mesmo bloqueio, para que a
    tela não revele quais e-mails têm conta.
  - Um login correto, a reativação do usuário e o **Desbloquear** (ver abaixo) zeram a contagem.

## Troca de senha obrigatória

Usuários criados com a flag de redefinição de senha pendente (por exemplo, o usuário Administrador padrão no primeiro uso) são bloqueados em **toda** rota da API, exceto a de troca de senha, até definirem uma nova senha. O mesmo bloqueio é replicado na interface, redirecionando automaticamente para a tela de troca de senha.

## Anexos

Os arquivos anexados a chamados são validados por tipo (JPG, PNG, PDF, DOCX) e tamanho (até 5 MB) antes do upload — veja [Anexos](../funcionalidades/anexos.md). Os objetos ficam em um bucket do Google Cloud Storage com acesso público por URL, da mesma forma que o próprio frontend.
