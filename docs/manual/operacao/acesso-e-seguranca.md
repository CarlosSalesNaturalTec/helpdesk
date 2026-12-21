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

Ao concluir a troca, o sistema já entrega uma sessão nova, sem a pendência: o usuário segue usando todas as telas sem precisar sair e entrar de novo.

## Sessão vencida e falhas de conexão

- Ao abrir o sistema ou voltar a uma aba deixada aberta, se a sessão já venceu, o usuário vai direto ao Login, sem telas com erro; depois de entrar, volta à página em que estava.
- Os dados exibidos de uma sessão nunca aparecem na sessão seguinte, mesmo no mesmo navegador.
- Leituras que falham por queda de rede ou erro do servidor são repetidas sozinhas por cerca de 30 segundos, e de novo quando a conexão volta ou a aba volta ao primeiro plano. Recusas do servidor (sessão vencida, falta de permissão) não são repetidas.

### Código de ocorrência (para a T.I.)

Quando uma das listas de **Abrir Chamado** (Tipo de Ocorrência, Tipo de Problema ou Urgência) não carrega, a mensagem mostra um código de 6 caracteres, por exemplo **K7PQ2M**. O mesmo código é gravado no log do servidor com o tipo de falha, o número de tentativas, o tempo decorrido, se o navegador estava conectado, se a sessão já havia vencido, o usuário e a versão da aplicação. Nenhuma senha, token ou conteúdo de chamado é registrado.

Para localizar a ocorrência no Google Cloud: **Logging → Logs Explorer**, serviço `helpdesk-backend`, com o filtro:

```
jsonPayload.tipo="falha_referencia"
jsonPayload.codigo="K7PQ2M"
```

Sem a segunda linha, a consulta lista todas as falhas do período. Se o usuário relatar a falha **sem** código, isso também é uma informação: o problema aconteceu antes de a tela de abertura conseguir exibir a mensagem.

## Anexos

Os arquivos anexados a chamados são validados por tipo (JPG, PNG, PDF, DOC, DOCX, XLS, XLSX), tamanho (até 5 MB por arquivo) e quantidade (até 10 por envio) antes do upload — veja [Anexos](../funcionalidades/anexos.md). Os objetos ficam em um bucket do Google Cloud Storage com acesso público por URL, da mesma forma que o próprio frontend.
