# Notificações

Cada evento relevante do ciclo de vida de um chamado gera uma notificação **in-app** (visível no sino de notificações da barra superior) e, quando possível, um **e-mail** para o destinatário. Os avisos à equipe, de chamado que chega à fila ou é atribuído a alguém, também saem por **WhatsApp**.

## Eventos e destinatários

| Evento | Quem é notificado |
| --- | --- |
| Novo chamado aberto | Técnicos e Gestores ativos da Unidade e do Tipo de Ocorrência do chamado, exceto quem o abriu (in-app, e-mail e WhatsApp) |
| Chamado assumido por um Técnico | Solicitante |
| Chamado colocado em Pendente (com a Razão da Pendência) | Solicitante |
| Nova mensagem do Solicitante em um chamado Pendente | Técnico responsável |
| Chamado marcado como Resolvido | Solicitante |
| Chamado fechado administrativamente | Solicitante |
| Chamado reaberto | Técnico(s) responsável(is), ou todos os Técnicos da Unidade se não houver um Técnico atribuído |
| Chamado reatribuído | Novo Técnico responsável (in-app, e-mail e WhatsApp, este último só se outra pessoa o atribuiu) **e** Solicitante (in-app e e-mail) |
| Chamado transferido para outra área ou Unidade | Solicitante e Técnico anterior (in-app e e-mail); Técnicos e Gestores do destino (in-app, e-mail e WhatsApp) |

Quem faz a transferência não é notificado dela. O e-mail ao Técnico anterior não traz link, porque ele deixa de ter acesso ao chamado; pelo mesmo motivo, notificações antigas de um chamado transferido deixam de abri-lo para a equipe de origem.

## Notificações in-app

O sino na barra superior mostra a contagem de notificações não lidas. Clique em uma notificação para marcá-la como lida e ir direto ao chamado relacionado; há também a opção de marcar todas como lidas de uma vez.

## E-mails

Os e-mails são enviados via SendGrid e incluem um link direto para o chamado. Se o servidor de e-mail não estiver configurado, o sistema continua funcionando normalmente — apenas a notificação in-app é gerada.

## WhatsApp

Técnicos e Gestores recebem uma mensagem de WhatsApp quando um chamado entra na sua fila, aberto ou transferido de outra equipe, e quando outra pessoa lhes atribui um chamado. Ela traz o número, os tipos, o local, a urgência, quem abriu e o link. **A descrição do chamado não é enviada**, nem por WhatsApp nem no e-mail de novo chamado, porque pode conter dados de pacientes.

- **Telefone:** a mensagem vai para o telefone do cadastro. Se estiver errado, peça a correção a quem gerencia o seu usuário.
- **Desligar:** abra o sino e desmarque **Receber avisos de chamados por WhatsApp**. Vale só para você; o e-mail e as notificações in-app continuam. Marque de novo para voltar a receber.
- **Não responda à mensagem:** o sistema não lê respostas. Use o link para agir no chamado.

A opção só aparece no sino depois que o WhatsApp é ativado na instalação. Se o número que envia os avisos se desconectar, os Administradores são avisados por e-mail.

Uma falha ao enviar e-mail ou WhatsApp, ou ao criar a notificação in-app **nunca** impede a ação no chamado (assumir, resolver, fechar etc.) — o erro é registrado internamente, mas a operação principal é concluída normalmente.
