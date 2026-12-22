## Context

`resolveReportScope()` deriva período, Unidade e Tipo de Ocorrência, e é comum à tela e ao PDF. O chamado
guarda o local como texto (`local`), com vínculo opcional ao cadastro (`localId`) e a Unidade do local
quando difere da sua (`localUnidadeId`). A função fica em `User.cargo`, texto livre com grafia
reaproveitada. O PDF usa PDFKit com `bufferPages`.

## Goals / Non-Goals

**Goals:** números que fechem com o cartão "Total de Chamados" e um PDF em papel timbrado sem código por
cliente. **Non-Goals:** ver a proposta.

## Decisions

### D1. Rota própria, escopo único

`GET /api/reports/causa-raiz` recebe os filtros de `/metrics`, exceto `dimensao`, e passa por
`resolveReportScope()`. Separada, não é recalculada a cada troca da dimensão do gráfico, e uma falha nela
não derruba os cartões.

### D2. O que é "o mesmo local"

A chave é a **Unidade do local** (`COALESCE(localUnidadeId, unidadeId)`) mais o **nome sem diferença de
caixa**; o nome é o atual do cadastro (`Local.nome`), ou o texto do chamado quando não há vínculo.

- "Recepção" de duas Unidades são dois lugares. A Unidade aparece ao lado do nome sempre que difere da
  Unidade do filtro.
- Renomear um local não divide o histórico, porque vale o nome atual.
- Um "Outro" com o nome de um local desativado soma-se a ele: é o mesmo lugar. Os locais fora do cadastro
  são marcados como "não cadastrado".

*Alternativa descartada*: agrupar por `localId`. Deixaria de fora os "Outros", que são justamente os que
a gestão precisa enxergar para cadastrar.

### D3. Solicitante é a pessoa; função é a atual

Solicitantes são agrupados por id (homônimos não se somam). A função é a do cadastro **hoje**: o chamado
não guarda a função de quem o abriu. O ranking de funções traz também quantas pessoas distintas abriram
chamados, para separar "uma pessoa abre muito" de "a função toda tem o problema".

### D4. Nada some em silêncio

Chamados sem local e autores sem função não entram no ranking, mas a tela informa quantos são. Cada
ranking traz os 10 primeiros e o total de itens. Na matriz, 10 locais × 8 Tipos de Problema; os demais
tipos somam-se em "Outros tipos", de modo que a linha feche com o total do local no ranking.

Tipos de Problema de mesmo nome em Tipos de Ocorrência diferentes são distintos (agrupados por id), e o
Tipo de Ocorrência só aparece no cabeçalho quando há repetição.

### D5. Agregação

Duas consultas agrupadas no banco (local × tipo de problema; solicitante); a junção por nome sem
diferença de caixa, a ordenação e os cortes são feitos por funções puras em `lib/causa-raiz.ts`. O empate
é desfeito pelo nome, para a ordem não mudar entre uma consulta e outra.

### D6. Apresentação

Barras horizontais de uma cor, com o valor escrito em cada linha. A matriz é uma tabela HTML de fato, com
um tom de azul mais escuro para mais chamados **e** o número na célula: a informação não depende da cor e
é lida por leitor de tela. "Outros tipos" não entra na escala de cor: por somar vários tipos, apagaria a
dos demais. No celular, só a matriz rola na horizontal.

### D7. Timbrado

`LETTERHEAD_PATH` é absoluto ou relativo a `backend/src/assets/` (que a imagem Docker já copia).
Produção: `_LETTERHEAD_PATH: timbrado-isetes.jpg`. **O código não tem padrão**: ausente ou vazio, vale o
layout atual. Um padrão com o timbrado do ISETES faria um fork desatento emitir documentos com o papel
de outra instituição.

A imagem é o fundo de cada página, desenhada no evento `pageAdded`, e entra no arquivo uma única vez. Com
timbrado, as margens são de 130 pt em cima e 182 pt embaixo, e a linha "Gerado por…" fica logo acima do
rodapé institucional. As medidas servem ao desenho atual; um timbrado de outra proporção de
cabeçalho/rodapé pede ajuste nessas constantes.

Arquivo ausente ou ilegível: registra no log e gera o PDF no layout atual. Um relatório sem timbrado é
melhor do que nenhum.

## Risks / Trade-offs

- **Resolução**: a imagem tem ~128 ppi e sai levemente borrada na impressão. Trocar o arquivo resolve.
- **Mais páginas**: a área útil por página cai cerca de um quarto.
- **Exposição de nomes**: o ranking de solicitantes mostra a Gestor e Diretor nomes que a listagem e o
  PDF do mesmo escopo já mostram.
- **Forks** precisam trocar ou esvaziar `_LETTERHEAD_PATH`; está no guia de deploy.
