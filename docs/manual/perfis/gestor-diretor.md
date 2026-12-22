# Gestor e Diretor

Gestor e Diretor têm visão gerencial de uma Unidade, gerenciam os usuários locais e acessam relatórios — mas com escopos diferentes: o **Gestor** é responsável por um único Tipo de Ocorrência (por exemplo, "Gestor de Manutenção" ou "Gestor de Tecnologia"), enquanto o **Diretor** supervisiona todos os Tipos de Ocorrência da Unidade.

## Chamados da Unidade

O **Dashboard** e a lista de **Chamados** do Diretor mostram todos os chamados da sua Unidade, de qualquer Tipo de Ocorrência. Para o Gestor, esses mesmos painéis mostram apenas os chamados da Unidade que pertencem ao seu Tipo de Ocorrência — um Gestor de "Manutenção" não vê chamados de "Tecnologia", mesmo dentro da própria Unidade.

## Abrir chamados e "Meus Chamados"

Você também pode abrir chamados, para qualquer Tipo de Ocorrência — por exemplo, uma Gestora de Tecnologia que precisa da Manutenção. Use **Abrir Chamado** no menu. O formulário é o mesmo do Solicitante, com um campo a mais: **Urgência (opcional)**. Deixe em **A classificar** para que a equipe que vai atender decida, ou já informe o nível se você conhece a gravidade.

Os chamados que você abriu ficam em **Meus Chamados**, separados da fila de **Chamados**, que continua mostrando só o que você atende. Neles você é o autor, com os mesmos direitos de um Solicitante: acompanha o histórico, troca mensagens, corrige o local, **finaliza e avalia** quando o chamado é resolvido, e o reabre se o problema voltar.

Abrir um chamado para outra área não dá acesso à fila dessa área. Você vê os chamados que abriu, mas não assume, não muda status nem classifica a urgência de chamados fora do seu escopo. Esses chamados também não entram no seu Dashboard nem nos seus relatórios.

## Avisos de novo chamado

O Gestor é avisado de cada chamado que entra na fila da sua área, no sino, por e-mail e, se ativado na instalação, por WhatsApp, que pode ser desligado no próprio sino. O Diretor não recebe esses avisos. Mantenha o **telefone** da equipe atualizado em **Usuários**: é para ele que o WhatsApp vai. Veja [Notificações](../funcionalidades/notificacoes.md#whatsapp).

## Classificar a urgência

Chamados abertos por Solicitantes chegam **A classificar**. Na tela do chamado, use o seletor **Classificar urgência…** para definir o nível, ou **Alterar urgência…** para corrigir o que o Técnico definiu. O Gestor classifica chamados da sua área; o Diretor, de qualquer área da Unidade. O chamado não precisa estar atribuído, mas não pode estar **Fechado**. A mudança fica no histórico com autor, data e os valores anterior e novo.

Na listagem, o filtro **Urgência → A classificar** mostra o que ainda espera triagem.

## Reatribuição

Em um chamado que ainda não está fechado, reatribua o Técnico (ou Gestor) responsável — o destino precisa pertencer à mesma Unidade **e** ao mesmo Tipo de Ocorrência do chamado. O Gestor só reatribui chamados da sua própria área; o Diretor reatribui chamados de qualquer área da Unidade. A lista de destinatários é montada a partir do próprio chamado e traz os Técnicos e Gestores ativos da mesma Unidade e do mesmo Tipo de Ocorrência — então um Gestor encontra ali os outros Gestores da sua área, ainda que não possa gerenciá-los na tela de **Usuários**. Isso é útil para redistribuir carga de trabalho ou repassar um chamado para quem tem mais contexto sobre o problema. Técnico e Solicitante são notificados da mudança.

## Transferência para outra área ou Unidade

A reatribuição troca a pessoa dentro da mesma equipe. Para mandar o chamado a **outra equipe**, use **🔀 Transferir Chamado**: escolha a Unidade, o Tipo de Ocorrência e o Tipo de Problema de destino, com uma observação opcional. O destino pode ser qualquer Tipo de Ocorrência ativo de qualquer Unidade.

O Gestor transfere os chamados da sua área; o Diretor, os de qualquer área da Unidade. O Técnico também transfere os que atende e os que estão na fila. Chamados **Resolvidos** ou **Fechados** não são transferidos.

Ao confirmar, o chamado volta a **Aberto**, sem técnico, na fila do destino, com a urgência, as mensagens e os anexos preservados. **A sua equipe deixa de vê-lo**, e ele passa a contar no Dashboard e nos relatórios do destino. O Diretor continua vendo o que foi transferido entre áreas da própria Unidade. Quem abriu o chamado acompanha normalmente.

A tela avisa quando o destino não tem Técnico nem Gestor ativo. A transferência continua possível, mas só o Diretor de lá e o Administrador verão o chamado até haver equipe.

O histórico guarda a origem, o destino, quem transferiu e a observação.

## Corrigir o local do chamado

Em um chamado que ainda não está fechado, clique no lápis ao lado de **Local**, na tela do chamado, para corrigir a localidade. O Gestor corrige chamados da sua própria área; o Diretor, de qualquer área da Unidade.

Além de consertar uma sala trocada, isso serve para **padronizar**: um chamado aberto como "Outro", com a etiqueta **não cadastrado**, pode ser trocado pelo local correspondente da lista. Se o ambiente ainda não existe no cadastro, inclua-o em [Locais](../funcionalidades/locais.md).

O título do chamado é recomposto com o novo local e a alteração fica no histórico, com autor, data e os valores anterior e novo. Havendo Técnico atribuído, ele é notificado (in-app e e-mail) da mudança — o Solicitante não é, para não gerar ruído com uma correção apenas ortográfica.

## Comprovação do serviço

Gestor e Diretor podem anexar a comprovação de um chamado do seu escopo com **+ Anexar comprovação**, na tela do chamado, enquanto ele estiver Em Andamento, Pendente ou Resolvido — por exemplo, a ordem de serviço que chegou assinada depois da resolução. Cada arquivo só pode ser removido por quem o enviou. Veja [Anexos](../funcionalidades/anexos.md).

## Fechamento administrativo

Além do fechamento normal (feito pelo Solicitante com avaliação), Gestor, Diretor e Administrador podem executar um **fechamento administrativo**, que encerra o chamado sem passar pela pesquisa de satisfação — útil quando o Solicitante não responde ou o chamado precisa ser encerrado por outro motivo administrativo. O Gestor só pode fechar chamados da sua própria área. O Solicitante é notificado do encerramento.

Num chamado que **você mesmo abriu**, o fechamento administrativo não aparece: como autor, você usa **✓ Finalizar e Avaliar**, como qualquer Solicitante.

## Locais da Unidade

Em **Locais**, Gestor e Diretor mantêm a lista de ambientes oferecida na abertura de chamados da Unidade: criam, renomeiam, inativam e incluem no cadastro os locais informados como "Outro". Veja [Locais](../funcionalidades/locais.md).

## Gestão de usuários da Unidade

Em **Usuários**, Gestor e Diretor cadastram, editam, desativam, reativam e excluem usuários da própria Unidade — mas cada perfil alcança apenas parte dela. Quem você pode gerenciar depende do seu perfil:

| Seu perfil | Pode gerenciar |
| --- | --- |
| **Gestor** (Unidade A, área "Manutenção") | Solicitantes da Unidade A e Técnicos da Unidade A **da área "Manutenção"** |
| **Diretor** (Unidade A) | Solicitantes, Técnicos e Gestores da Unidade A, de todas as áreas |
| **Administrador** | Todos os perfis, em qualquer Unidade — inclusive Diretores e outros Administradores |

"Gerenciar" vale para todas as operações da tela: **listar, cadastrar, editar, desativar, reativar e excluir**. A listagem de **Usuários** mostra apenas quem você pode gerenciar, mais o seu próprio cadastro (marcado com "Você") — por isso um Gestor de "Manutenção" não encontra na tela os Técnicos de "Tecnologia", os outros Gestores, o Diretor nem o Administrador da Unidade.

O seletor de **Papel** oferece somente os perfis que você pode atribuir: o Gestor vê "Solicitante" e "Técnico"; o Diretor vê também "Gestor". **Criar, editar ou desativar um Diretor ou um Administrador é atribuição exclusiva do Administrador do Sistema** — inclusive para o Diretor, que não cadastra outro Diretor.

O campo de Unidade fica fixo na sua Unidade ao criar ou editar um usuário; somente o Administrador pode criar usuários em outras Unidades. Quando **um Gestor cadastra um Técnico**, a Área de atuação já vem preenchida com a sua própria área e não pode ser alterada.

### Buscar e filtrar

A busca encontra por parte do **nome**, do **e-mail** ou do **CPF** (com ou sem pontuação). Combine-a com os filtros de **Tipo de Ocorrência**, **Função**, **Papel** e **Situação** (ativo, inativo ou bloqueado). Nenhum filtro mostra alguém fora do seu alcance. A lista vem em ordem de nome, 20 por página, com o total encontrado. Os filtros ficam no endereço da página: recarregar ou compartilhar o link mantém o recorte. **Limpar filtros** volta à lista completa.

### Função / Cargo

O campo **Função / Cargo** é opcional e registra a profissão da pessoa: Enfermeiro, Médica, Recepcionista. Ele sugere as funções já usadas; prefira uma delas, para que o filtro reúna todos. Diferenças de maiúsculas e de espaços são ajustadas para a grafia já existente. A função aparece na listagem e, na tela do chamado, junto ao nome de quem o abriu. Não confunda com o **Papel**, que define o que a pessoa pode fazer no sistema.

Ninguém altera a própria função: ela é editada por quem gerencia o usuário.

### O campo "Área de atuação"

Ao cadastrar ou editar um Técnico ou um Gestor, é obrigatório escolher uma **Área de atuação**. O seletor lista os Tipos de Ocorrência cadastrados, e é natural estranhar: "Tipo de Ocorrência" descreve um chamado, não uma pessoa. O que o campo responde é **com qual Tipo de Ocorrência esta pessoa trabalha**:

- Para um **Técnico**, é a área dos chamados que ele atende.
- Para um **Gestor**, é a área que ele gerencia — e é ela que determina quais chamados ele vê, quais indicadores aparecem no seu Dashboard e nos seus relatórios, e quais Técnicos ele pode cadastrar e gerenciar. É também o que compõe o rótulo do perfil na listagem (ex.: "Gestor de Manutenção").

Cada usuário tem **uma** área. Para cobrir outra, é preciso um cadastro com essa área. Solicitantes, Diretores e Administradores não têm o campo: o Solicitante abre chamados de qualquer área e os outros dois enxergam todas as áreas da sua Unidade.

### Desativar, reativar e excluir

Ao **desativar** um usuário, ele perde o acesso na hora, mas segue cadastrado e o histórico dos chamados dele é preservado. É o caminho correto para um desligamento.

Na linha de um usuário **inativo**, "Desativar" dá lugar a duas ações:

- **Reativar** — devolve o acesso. O usuário entra com a **mesma senha** de antes, e um bloqueio por cinco tentativas de login malsucedidas é desfeito junto. Se a senha se perdeu, reative e depois edite o usuário para definir uma nova senha temporária.
- **Excluir** — apaga o cadastro **em definitivo**, sem volta. Só funciona para quem **nunca participou de um chamado** (nunca abriu, nunca atendeu, nunca comentou). Havendo histórico, o sistema recusa e pede que o usuário seja mantido inativo — é o que preserva a rastreabilidade dos chamados. Na prática, use "Excluir" apenas para cadastros feitos por engano.

"Editar" continua indisponível enquanto o usuário estiver inativo: reative-o primeiro. As duas ações respeitam o mesmo escopo da tabela acima — um usuário fora do seu alcance responde como se não existisse.

### Desbloquear após tentativas de login

Depois de 5 senhas incorretas em 15 minutos, a conta fica bloqueada por 5 minutos. Na listagem, a
coluna de status mostra **Bloqueado** em laranja abaixo de "Ativo", e aparece o botão
**Desbloquear**. Um clique devolve o acesso na hora, sem confirmação: o usuário volta a entrar com
a mesma senha. Use quando a pessoa precisa abrir um chamado urgente e não pode esperar.

O desbloqueio respeita o mesmo escopo da tela: você só desbloqueia quem pode gerenciar.

!!! tip "Prefira desbloquear a redefinir a senha"
    Se o usuário só errou a senha algumas vezes, desbloqueie. Uma senha nova obriga a pessoa a
    trocá-la no próximo acesso. Redefina a senha só quando ela realmente foi esquecida.

### Editando o próprio cadastro

O seu usuário sempre aparece na listagem e você pode editar os seus **dados pessoais** — nome, CPF, telefone, e-mail e senha temporária. No CPF e no telefone, digite **apenas números**: a pontuação é aplicada sozinha enquanto você digita. Os campos de **papel, Unidade e Área de atuação aparecem desabilitados**: ninguém altera o próprio perfil ou o próprio escopo, nem mesmo o Administrador. Se precisar mudar isso, peça a alguém que tenha permissão para gerenciar o seu perfil. O botão **Desativar** também não aparece para o seu próprio usuário.

Essas regras valem no servidor, não apenas na tela: a interface esconde o que você não pode fazer, mas a verificação acontece no backend. Uma tentativa de contornar a interface é recusada de qualquer forma — um alvo fora do seu escopo responde como se não existisse, e um papel ou área que você não pode atribuir é recusado com uma mensagem explicando a regra.

## Relatórios

Em **Relatórios**, o Diretor vê métricas de toda a sua Unidade (total de chamados, taxa de fechamento, tempo médio de atendimento, satisfação média) e a distribuição por status, prioridade, categoria ou satisfação, com exportação em PDF. O Gestor vê as mesmas métricas restritas ao seu Tipo de Ocorrência. A seção **Causa-raiz** da mesma tela aponta os locais, as pessoas e as funções com mais chamados, e quais problemas se repetem em cada local. Veja detalhes em [Relatórios e dashboard](../funcionalidades/relatorios-dashboard.md).
