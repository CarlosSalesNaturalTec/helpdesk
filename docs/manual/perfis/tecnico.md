# Técnico

O Técnico atende os chamados de suporte. O que um Técnico enxerga é **duplamente restrito**: apenas chamados da sua própria Unidade **e** do seu Tipo de Ocorrência (por exemplo, um técnico de "Tecnologia" não vê chamados de outro Tipo de Ocorrência, mesmo na mesma Unidade). Um Técnico sem Tipo de Ocorrência definido no cadastro vê todos os chamados da sua Unidade.

## Fila de chamados

Em **Chamados**, a lista mostra os chamados dentro do seu escopo, com filtros por status (um ou mais), urgência e Tipo de Ocorrência — veja [Listagem e filtros de chamados](../funcionalidades/listagem-chamados.md). O **Dashboard** resume os chamados abertos, em andamento, resolvidos e os críticos ainda não fechados, além de uma tendência de 30 dias; clicar em um cartão abre a listagem com esses chamados.

O **Local** informado pelo Solicitante aparece em coluna própria na listagem, nos cards e na tela do chamado — não é preciso ler a descrição inteira para saber aonde ir. Chamados abertos antes da existência desse campo exibem um traço. A etiqueta **não cadastrado**, na tela do chamado, indica um local descrito como "Outro", fora da lista da Unidade. Junto ao nome do Solicitante aparece a **função** dele (Enfermeiro, Médico…), quando informada no cadastro.

## Abrir chamados e "Meus Chamados"

Você também pode abrir chamados, para qualquer Tipo de Ocorrência — por exemplo, um técnico de Tecnologia que precisa da Manutenção. Use **Abrir Chamado** no menu. O formulário é o mesmo do Solicitante, com um campo a mais: **Urgência (opcional)**. Deixe em **A classificar** para que a equipe que vai atender decida, ou já informe o nível se você conhece a gravidade.

Os chamados que você abriu ficam em **Meus Chamados**, separados da fila de **Chamados**, que continua mostrando só o que você atende. Neles você é o autor, com os mesmos direitos de um Solicitante: acompanha o histórico, troca mensagens, corrige o local, **finaliza e avalia** quando o chamado é resolvido, e o reabre se o problema voltar.

Abrir um chamado para outra área não dá acesso à fila dessa área. Você vê os chamados que abriu, mas não assume, não muda status nem classifica a urgência de chamados fora do seu escopo. Esses chamados também não entram no seu Dashboard nem nos seus relatórios.

## Classificar a urgência

Chamados abertos por Solicitantes chegam com a urgência **A classificar**, destacada na fila com um selo tracejado. Use o filtro **Urgência → A classificar** para ver os que ainda esperam triagem.

Depois de assumir o chamado, defina a urgência na tela do chamado, no seletor **Classificar urgência…** ao lado do selo de urgência. Você pode corrigi-la depois (**Alterar urgência…**) enquanto o chamado não estiver **Fechado**. Cada classificação entra no histórico, com quem classificou e o valor anterior e o novo. Só o Técnico atribuído classifica; a gestão da área também pode classificar ou corrigir.

## Assumir um chamado

Um chamado nos status **Aberto** ou **Reaberto** pode ser assumido por qualquer Técnico da mesma Unidade — o primeiro a assumir se torna o responsável, e o chamado passa a **Em Andamento**. Chamados fechados não podem ser assumidos; é preciso reabri-los primeiro.

## Colocar em Pendente

Quando o atendimento depende de algo que não está na sua mão — material, equipamento, laudo, fornecedor, verba, ou uma informação que só o Solicitante tem —, mude o status para **Pendente** e informe a **Razão da Pendência**. A razão é obrigatória (de 2 a 100 caracteres) e vai por notificação (in-app e e-mail) ao Solicitante.

O campo oferece as razões já registradas em chamados do seu Tipo de Ocorrência como sugestões: comece a digitar e escolha uma da lista, ou escreva uma razão nova — ela passa a ser sugerida nas pendências seguintes. Reaproveitar a mesma redação é o que mantém a lista curta e torna possível reconhecer padrões ("de novo falta de material"). Diferenças de maiúsculas e de espaços não criam entradas novas: "aguardando  material" é gravado com a grafia já registrada, "Aguardando material".

As sugestões são uma conveniência. Se a lista não carregar, o campo continua aceitando texto livre e a pendência pode ser concluída normalmente.

Enquanto o chamado estiver Pendente, a razão aparece no topo da tela do chamado, de modo que qualquer pessoa com acesso saiba o que se está esperando.

## Retomar o atendimento

**O chamado não sai de Pendente por conta própria.** Uma mensagem do Solicitante não retoma o atendimento — você é avisado da resposta por notificação e por e-mail, e decide se a pendência está resolvida.

Quando estiver, clique em **▶ Retomar Atendimento** na tela do chamado: o status volta para **Em Andamento**, a transição entra no histórico e a razão deixa de ser exibida (o registro histórico dela permanece na linha do tempo).

Essa decisão é sua de propósito: o tempo em Pendente é descontado do Tempo Médio de Atendimento, e uma retomada automática por conversa reiniciaria essa contagem sem que nada tivesse se resolvido.

## Resolver um chamado

Para marcar como **Resolvido**, descreva a solução aplicada (mínimo de 10 caracteres) e, se quiser, anexe a **comprovação** do serviço — foto do reparo, laudo, planilha ou ordem de serviço, até 10 arquivos. Se o envio da comprovação falhar, o chamado não é resolvido e o modal continua aberto para nova tentativa. A comprovação também pode ser anexada depois, com **+ Anexar comprovação**, até o chamado ser fechado (veja [Anexos](../funcionalidades/anexos.md)). Quem abriu o chamado é notificado e pode finalizá-lo com uma avaliação ou reabri-lo se o problema persistir.

**Data/Hora de Resolução.** O modal traz a hora atual já preenchida. Se você concluiu o serviço antes de registrar — por exemplo, terminou o reparo às 10:40 e só voltou ao sistema às 15:12 —, ajuste o campo para a hora real do fim do serviço. É essa hora que entra no Tempo Médio de Atendimento. O valor aceito vai do **início do atendimento atual** (quando você assumiu o chamado ou o retomou de Pendente; a tela mostra esse limite logo abaixo do campo) até o momento do registro: horários antes disso ou no futuro são recusados com a explicação. O histórico guarda as duas horas — "Atendimento concluído às 10:40 (registrado às 15:12)" — e o detalhe do chamado passa a exibir **Resolvido em**. Depois de resolvido, a hora não é editada; se estiver errada, o caminho é reabrir o chamado e resolvê-lo de novo.

## Corrigir o local do chamado

Chegou ao lugar indicado e o problema não é ali? Você, como Técnico **atribuído** ao chamado, pode corrigir o local: na tela do chamado, clique no lápis ao lado de **Local**, escolha o lugar certo na lista (ou **Outro**, descrevendo-o) e salve. É a informação mais útil que você traz do campo — corrigi-la evita que outra pessoa repita o deslocamento errado.

O título do chamado é recomposto com o novo local e a correção entra no histórico, com seu nome, a data e o local anterior. Como a correção partiu de você, nenhuma notificação é enviada a você mesmo.

Só o Técnico atribuído corrige: um colega do mesmo Tipo de Ocorrência que enxergue o chamado mas não o atenda verá o local apenas para leitura. E nenhum chamado **Fechado** aceita correção — é preciso reabri-lo antes.

Quando outra pessoa (o Solicitante ou a gestão) corrige o local de um chamado seu, você recebe notificação e e-mail com o local anterior e o novo.

## Avisos de novo chamado

Quando um chamado entra na sua fila, ou é atribuído a você por outra pessoa, você é avisado no sino, por e-mail e, se ativado na instalação, por WhatsApp. Para parar de receber no WhatsApp, abra o sino e desmarque **Receber avisos de chamados por WhatsApp**. Veja [Notificações](../funcionalidades/notificacoes.md#whatsapp).

## Reatribuição

Um Gestor, Diretor ou Administrador pode reatribuir um chamado para outro Técnico (ou Gestor) da mesma Unidade e do mesmo Tipo de Ocorrência — você será notificado se um chamado for atribuído a você por reatribuição, ou se um chamado seu for movido para outro colega.

## Transferir para outra área ou Unidade

O chamado chegou à equipe errada, ou precisa ser atendido por outra Unidade? Use **🔀 Transferir Chamado**, na tela do chamado. Escolha a Unidade, o **Tipo de Ocorrência** e o **Tipo de Problema** de destino e, se quiser, deixe uma observação para quem vai receber — quem abriu o chamado também a lê.

Você pode transferir:

- o chamado que está **com você**, Em Andamento ou Pendente;
- qualquer chamado **Aberto** ou **Reaberto** da sua fila, sem precisar assumi-lo antes.

O chamado que um colega atende só é transferido por ele ou pela gestão, e chamados **Resolvidos** ou **Fechados** não são transferidos.

!!! warning "Depois de transferir, você deixa de ver o chamado"
    Ele passa a pertencer à equipe de destino, em **Aberto** e sem técnico, e sai da sua fila. Só quem o abriu continua acompanhando. Se foi engano, peça à equipe de destino que o transfira de volta.

Se a tela avisar que nenhum Técnico ou Gestor atende a combinação escolhida, confira o destino: a transferência é possível, mas só o Diretor de lá e o Administrador verão o chamado.

**Recebeu um chamado de outra Unidade?** O campo **Local** mostra **Fica em:** com a Unidade onde está o ambiente. "Recepção" ali é a recepção daquela Unidade, não a da sua. Para corrigir o local de um chamado assim, use **Outro** e descreva o lugar.

Veja o fluxo completo de estados em [Ciclo de vida do chamado](../funcionalidades/ciclo-de-vida.md).
