# Anexos

Um chamado pode reunir vários arquivos, separados em duas seções na tela do chamado:

- **Anexos**: as evidências enviadas por quem abriu o chamado (fotos do problema, prints,
  documentos).
- **Comprovação**: os arquivos que comprovam o serviço feito, enviados pela equipe que atende
  (foto do reparo concluído, laudo técnico, planilha, ordem de serviço assinada).

Cada arquivo mostra o nome, o tamanho e quem o enviou.

## Formatos e limites

- **Formatos aceitos:** JPG, PNG, PDF, DOC, DOCX, XLS e XLSX.
- **Tamanho máximo:** 5 MB por arquivo.
- **Quantidade:** até **10 arquivos por envio**. Não há limite total por chamado: depois de
  enviar 10, é possível enviar mais.

Um arquivo fora desses formatos ou acima de 5 MB é recusado já na seleção, com o motivo ao lado
do nome. Os demais arquivos selecionados continuam valendo.

!!! info "Envios grandes vão em partes"
    Quando os arquivos somados passam de 25 MB (por exemplo, 10 arquivos de 4 MB), o sistema os
    envia em mais de uma parte, sem nenhuma ação sua. Se uma das partes falhar na abertura do
    chamado, o chamado é registrado mesmo assim, e a tela de confirmação lista os arquivos que não
    foram enviados. Abra o chamado e use **+ Adicionar anexos** para enviá-los de novo.

## Na abertura do chamado

O campo **Anexos** é opcional. Clique na área tracejada e selecione um ou mais arquivos; para
juntar arquivos de pastas diferentes, clique de novo e eles são somados à lista. Use o **✕** ao
lado de um arquivo para tirá-lo antes de enviar.

## Depois de aberto

Quem abriu o chamado pode, enquanto ele não estiver **Fechado**:

- **+ Adicionar anexos** — enviar mais arquivos para a seção Anexos;
- **🗑 Remover** — tirar um arquivo que **ele mesmo** enviou (o sistema pede confirmação).

A antiga opção "Substituir" não existe mais: para trocar um arquivo, remova o errado e adicione o
certo.

## Comprovação do serviço

Ao clicar em **✓ Marcar como Resolvido**, o modal traz, além da solução, o campo
**Comprovação (opcional)**. Os arquivos escolhidos são enviados antes de o chamado mudar para
Resolvido. Se o envio falhar, o chamado **não** é resolvido: o modal continua aberto, com a
solução digitada, e mostra o erro para você tentar de novo.

A comprovação também pode ser anexada depois, pelo botão **+ Anexar comprovação**, enquanto o
chamado estiver **Em Andamento**, **Pendente** ou **Resolvido**. Isso serve, por exemplo, para a
ordem de serviço que volta assinada no dia seguinte.

Quem pode anexar comprovação: o **Técnico atribuído** ao chamado, e o **Gestor**, o **Diretor** e
o **Administrador** dentro do escopo do chamado. Quem abriu o chamado não anexa comprovação, e um
Técnico que não atende o chamado também não.

## Quem remove o quê

Cada arquivo só pode ser removido por **quem o enviou**, e só enquanto o chamado não estiver
Fechado. A gestão não remove fotos do Solicitante, e o Solicitante não remove a comprovação do
Técnico. Num chamado Fechado, os anexos ficam só para consulta.

## Na tela do chamado e na listagem

- **Imagens** aparecem como miniaturas; clique para abrir no tamanho original, em nova aba.
- **PDF** abre em nova aba.
- **DOC, DOCX, XLS e XLSX** são baixados.
- Na listagem e nos cards, a coluna **Anexo** mostra **📎** com a quantidade de arquivos do
  chamado (Anexos e Comprovação somados). O clique leva à tela do chamado.

## Histórico

Arquivos acrescentados ou removidos depois da abertura aparecem na linha do tempo com o ícone 📎
("Anexos adicionados", "Comprovação anexada", "Anexo removido"), com quem fez e os nomes dos
arquivos. Os arquivos enviados na abertura são listados no próprio evento de abertura.

## Onde fica armazenado

Os anexos ficam em um bucket do Google Cloud Storage, acessíveis por uma URL pública única por
arquivo: quem tiver o link consegue abrir o arquivo sem entrar no sistema. Essa forma de acesso
foi mantida por decisão do Instituto. Evite anexar documentos com dados de pacientes que não
sejam necessários para o atendimento.
