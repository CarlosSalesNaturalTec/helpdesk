# Solicitante

O Solicitante é quem abre chamados de suporte e acompanha o atendimento até a resolução. Um Solicitante só vê os próprios chamados — nunca os de outro usuário, mesmo da mesma Unidade.

## Abrir um chamado

Em **Abrir Chamado**, preencha:

- **Onde está o problema?** (2 a 60 caracteres) — o local físico da ocorrência, como "Recepção" ou "Sala de Medicação". Ao clicar no campo, o sistema sugere os locais já usados em chamados da sua Unidade; você pode escolher um deles ou digitar um local novo, que passa a valer como sugestão nas próximas aberturas.
- **Descrição** (10 a 2000 caracteres) do problema.
- **Tipo de Ocorrência** e **Tipo de Problema** — escolha primeiro o Tipo de Ocorrência; a lista de Tipos de Problema é filtrada de acordo.
- **Anexos** (opcional) — até 10 arquivos JPG, PNG, PDF, DOC, DOCX, XLS ou XLSX, até 5 MB cada. Veja [Anexos](../funcionalidades/anexos.md).

O chamado é criado no status **Aberto**, aguardando um Técnico assumir.

!!! info "Você não escolhe a urgência"
    O formulário não pergunta a urgência. O chamado nasce **A classificar**, e quem atende define a urgência depois de entender o problema: o Técnico que assumiu o chamado, o Gestor ou o Diretor da área. Assim a urgência fica comparável entre todos os chamados, em vez de depender de quem abriu. Você acompanha a classificação na tela do chamado e no histórico.

!!! info "O título é montado pelo sistema"
    Não é mais preciso escrever um título: o sistema o monta sozinho, no formato **Tipo de Problema — Local** (por exemplo, "Impressora travada — Recepção"). Ele aparece no cabeçalho do chamado, nas notificações e nos e-mails. Nas listas e nos relatórios, que já trazem colunas próprias de Tipo de Ocorrência e Tipo de Problema, o que aparece é a coluna **Local**.

!!! tip "Escreva o local do mesmo jeito que os colegas"
    Prefira uma sugestão da lista quando ela existir. O sistema já ignora diferenças de maiúsculas e de espaços — " recepção " é gravado como "Recepção" se esse local já existir na Unidade —, mas variações de grafia ("Sala Medicação" e "Sala de Medicação") viram dois locais diferentes.

!!! tip "Se um seletor não carregar"
    Se **Tipo de Ocorrência** ou **Tipo de Problema** exibir a mensagem "Não foi possível carregar a lista", clique em **Tentar novamente** logo ao lado — não é preciso recarregar a página nem perder o que já foi digitado. Enquanto alguma dessas listas estiver indisponível, o botão **Enviar Chamado** fica desabilitado, para que você não descubra a falha só depois de escrever a descrição inteira.
    Quando a conexão cai por um instante, o sistema já tenta de novo sozinho e as listas costumam aparecer sem que você precise fazer nada. Se a mensagem continuar depois de **Tentar novamente**, avise a T.I. informando o **código de 6 letras e números** que aparece na mensagem — é com ele que a T.I. encontra o que aconteceu.

## Acompanhar o chamado

Em **Meus Chamados**, veja a lista com status, urgência ("A classificar" até que a equipe a defina) e data. Abra um chamado para ver o histórico completo de mudanças de status e a troca de mensagens com o Técnico responsável.

## Corrigir o local do chamado

Errou a sala ao abrir o chamado? Na tela do chamado, clique no lápis ao lado de **Local**, informe o local correto e clique em **Salvar**. As sugestões são as mesmas da abertura.

O título do chamado é recomposto automaticamente com o novo local, e a correção fica registrada no histórico, com quem corrigiu, quando, e de qual local para qual. Se já houver um Técnico responsável, ele é avisado — por notificação e por e-mail — de que o lugar mudou, para não se deslocar até o endereço errado.

A correção é possível enquanto o chamado não estiver **Fechado**. Num chamado fechado o lápis não aparece: para alterar qualquer coisa, é preciso reabri-lo antes.

## Acrescentar ou remover anexos

Lembrou de outra foto depois de abrir o chamado? Na tela do chamado, use **+ Adicionar anexos**. Um arquivo enviado por engano pode ser tirado com **🗑 Remover**, que só aparece nos arquivos que você enviou. As duas ações valem até o chamado ser fechado. Veja [Anexos](../funcionalidades/anexos.md).

A seção **Comprovação**, quando aparece, traz os arquivos que a equipe anexou para comprovar o serviço (foto do reparo, laudo, ordem de serviço).

## Responder mensagens

Quando um Técnico coloca o chamado em **Pendente**, você recebe uma notificação e um e-mail com a **Razão da Pendência** — o que o atendimento está esperando (um material, um laudo, um fornecedor, ou uma informação sua). A razão também fica visível no topo da tela do chamado.

Se a razão pede algo de você, responda por mensagem na tela do chamado. O Técnico responsável é avisado da sua resposta por notificação e por e-mail.

**A sua mensagem não muda o status do chamado.** Ele continua **Pendente** até que o Técnico confirme que a pendência foi resolvida e retome o atendimento — muitas pendências não dependem de você (a peça que não chegou, o orçamento que não saiu), e responder não as desfaz.

## Fechar com avaliação

Quando o Técnico marca o chamado como **Resolvido**, você recebe uma notificação e pode:

- **Finalizar e avaliar**, dando uma nota de satisfação de 1 a 5; ou
- **Reabri-lo**, se o problema não foi de fato resolvido.

## Reabrir um chamado

Um chamado **Fechado** pode ser reaberto a qualquer momento pelo Solicitante, informando um motivo com pelo menos 10 caracteres. O chamado volta ao status **Reaberto** e os Técnicos da Unidade são notificados para assumi-lo novamente.

Veja o fluxo completo de estados em [Ciclo de vida do chamado](../funcionalidades/ciclo-de-vida.md).

## O que fazer se…

**…a tela de login aparecer de repente.** Por segurança, a sessão vence depois de um tempo. Se você deixou a aba aberta e voltou mais tarde, o sistema leva você direto ao login; entre de novo e ele devolve você à tela em que estava. Nada do que já foi gravado se perde, mas um formulário que estava pela metade precisa ser preenchido outra vez.

**…for o seu primeiro acesso (ou a T.I. redefiniu a sua senha).** O sistema pede uma senha nova logo depois do login. Ao confirmar a troca, você já entra com ela e pode usar todas as telas normalmente, sem precisar sair e entrar de novo.

**…errar a senha várias vezes.** A cada erro o sistema avisa quantas tentativas restam. Depois de 5 erros seguidos, o acesso fica bloqueado por 5 minutos; espere e tente de novo, ou peça ao seu Gestor ou à T.I. que desbloqueie a conta. Veja [Acesso e segurança](../operacao/acesso-e-seguranca.md).
