# Listagem e filtros de chamados

A tela **Chamados** lista os chamados dentro do seu escopo — os seus próprios, para o Solicitante; os da sua Unidade (e, para Técnico e Gestor, do seu Tipo de Ocorrência) para os demais perfis; todos, para o Administrador.

Técnico, Gestor, Diretor e Administrador têm também **Meus Chamados**, com os chamados que eles mesmos abriram, de qualquer área. Os filtros abaixo valem nas duas telas; a coluna Solicitante e o seletor de Unidade não aparecem em Meus Chamados.

## Filtros disponíveis

- **Busca** por título, descrição, local, nome do solicitante ou nome da Unidade. Buscar por "Recepção", por exemplo, traz todos os chamados daquele local; buscar por uma palavra que aparece só na descrição também encontra o chamado.
- **Tipo de Ocorrência.**
- **Urgência** — A classificar, Baixa, Média, Alta ou Crítica. **A classificar** mostra os chamados cuja urgência ainda não foi definida pela equipe; na lista, eles aparecem com um selo tracejado.
- **Status** — clique em um ou mais status para combiná-los; a listagem mostra os chamados que estejam em **qualquer** um dos status marcados. Nenhum status marcado equivale a "todos". O botão **Limpar** desmarca todos de uma vez.
- **Unidade** — apenas para o Administrador.

Os filtros se combinam entre si: por exemplo, urgência Crítica com os status Aberto e Reaberto mostra só os chamados críticos em um desses dois status. O total de chamados encontrados, logo acima da lista, reflete todos os filtros aplicados.

## Colunas da listagem

A tabela traz o número do chamado, o **Local**, o Tipo de Ocorrência, o Tipo de Problema, o
Solicitante (exceto para o próprio Solicitante), o status, a urgência, a quantidade de anexos (📎), a data de abertura
e o tempo em aberto. Em telas estreitas, a tabela dá lugar a cards com as mesmas informações.

Chamados abertos antes da existência do campo de local exibem um traço na coluna **Local**.

## Filtros no endereço da página

Os filtros ativos ficam gravados no endereço da página. Isso permite:

- **Recarregar** a página sem perder os filtros.
- **Voltar** com o botão do navegador para o filtro anterior.
- **Compartilhar** o endereço com um colega para que ele veja a mesma listagem filtrada.

Quem abre um endereço compartilhado continua vendo apenas o que o seu perfil permite. Um filtro de Unidade que venha no endereço só é considerado para o Administrador; para os demais perfis ele é ignorado e vale sempre a própria Unidade (e, para Técnico e Gestor, o próprio Tipo de Ocorrência).

## Chegando pelo Dashboard

Os cartões do [Dashboard](relatorios-dashboard.md#dashboard) levam direto a esta tela, já filtrada pelo mesmo critério usado na contagem do cartão — a quantidade de chamados encontrados é igual ao número exibido no cartão.
