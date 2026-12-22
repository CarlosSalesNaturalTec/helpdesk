# Locais

O cadastro de **Locais** reúne os ambientes de cada Unidade — "Recepção", "Sala de Medicação", "Almoxarifado". É dele que sai a lista do campo **Onde está o problema?**, na abertura e na correção de um chamado.

## Quem mantém

| Perfil | O que faz |
| --- | --- |
| **Administrador** | Mantém os locais de qualquer Unidade, escolhida no seletor da tela |
| **Diretor** e **Gestor** | Mantêm os locais da própria Unidade |
| **Técnico** e **Solicitante** | Não veem a tela; apenas escolhem um local da própria Unidade ao abrir ou corrigir um chamado |

O Gestor mantém os locais da Unidade inteira, e não só os da sua área: um ambiente físico não pertence a um Tipo de Ocorrência.

## Criar, renomear e inativar

Em **Locais**, no menu:

- **Novo Local** — informe o nome (2 a 60 caracteres). O nome é único na Unidade, sem diferença entre maiúsculas e minúsculas: havendo "Recepção", o sistema recusa "recepção". Unidades diferentes podem ter locais com o mesmo nome.
- **Renomear** — os próximos chamados usam o nome novo. Os chamados já abertos **mantêm** o texto e o título com que foram gravados.
- **Inativar** — o local deixa de ser oferecido, e os chamados dele continuam como estão. **Reativar** o devolve à lista.

Locais não são excluídos, para que os chamados não percam a referência.

## Informados como "Outro"

Quando o ambiente não está na lista, quem abre o chamado escolhe **Outro (descrever)** e escreve onde é. Esses textos aparecem na seção **Informados como "Outro"**, com a quantidade de chamados de cada um. Na tela do chamado, o local vem com a etiqueta **não cadastrado**.

A ação ao lado de cada texto depende do cadastro:

- **Incluir no cadastro** — cria o local e passa a apontar para ele todos os chamados da Unidade com o mesmo texto.
- **Reativar no cadastro** — aparece quando já existe um local inativo com esse nome: reativa-o e vincula os chamados.
- **Vincular ao cadastro** — aparece quando já existe um local ativo com esse nome: só vincula os chamados.

Criar o local pelo botão **Novo Local** tem o mesmo efeito sobre os chamados com o mesmo texto.

!!! tip "Texto com erro de digitação? Corrija o chamado"
    Se o "Outro" é um local que já existe, escrito de outro jeito ("Sala Medicação" para "Sala de Medicação"), não o inclua: abra o chamado, clique no lápis ao lado de **Local** e escolha o local certo na lista.

## Chamados transferidos para outra Unidade

A transferência muda quem atende, não o lugar do problema. O local continua pertencendo à Unidade onde fica o ambiente: a tela do chamado mostra **Fica em:** com o nome dela, e um "Outro" desse chamado aparece na lista da Unidade do local, não na de quem o atende.

## De onde vieram os primeiros locais

Na implantação, o cadastro foi montado com os locais já registrados em chamados: um por Unidade e nome, na grafia mais usada, todos ativos. Vale revisar a lista e inativar o que não for um ambiente de verdade.
