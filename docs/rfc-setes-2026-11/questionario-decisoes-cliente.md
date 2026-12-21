# Questionário de decisões: relatório de 11/11/2026

**Para:** Setor de T.I. do Instituto SETES / UPA 24h
**Assunto:** pontos a confirmar antes de iniciarmos as correções e melhorias

Analisamos os 2 erros e as 13 melhorias do relatório. Todos podem ser feitos. Alguns pedem uma
escolha do Instituto antes de começarmos, porque existe mais de um jeito razoável de fazer.

Em cada pergunta indicamos a opção que recomendamos (★). Basta marcar a escolha, ou escrever outra,
e devolver este documento. As perguntas marcadas como **[urgente]** travam o início da etapa
correspondente.

---

## 1. Bloqueio por tentativas de login (BUG-02) [urgente]

Encontramos a causa: o sistema somava os erros de senha **de todos os dias**, sem nunca zerar a
contagem, a não ser num login bem-sucedido. Quatro erros ao longo do mês e mais um hoje já
bloqueavam a conta. Vamos corrigir isso. Precisamos só confirmar as novas regras:

- [ ] ★ Contar apenas os erros dos **últimos 15 minutos**; após **5 erros** nesse intervalo,
      bloquear por **5 minutos**. A tela avisa quantas tentativas restam.
- [ ] Outra regra: ______________________________________________

Também sugerimos:

- [ ] ★ Um botão **"Desbloquear"** na tela de Usuários, para o Gestor, o Diretor ou o
      Administrador liberarem a conta na hora, sem esperar.

> Observação: mantemos algum bloqueio porque ele impede que alguém fique "chutando" senhas de
> outras pessoas.

## 2. Urgência definida pela equipe técnica (MEL-01) [urgente]

O usuário comum deixa de escolher a urgência. Como o chamado deve aparecer até a equipe técnica
classificá-lo?

- [ ] ★ Com a urgência **"A classificar"**, destacado na fila para a triagem.
- [ ] Com a urgência **"Média"** já preenchida.

Quem pode definir ou alterar a urgência?

- [ ] ★ O técnico responsável pelo chamado, o Gestor, o Diretor e o Administrador.
- [ ] Só o Gestor, o Diretor e o Administrador.

## 3. Transferência de chamados para outros setores e unidades (MEL-04) [urgente]

Quando um chamado é transferido, ele **passa a pertencer ao setor/unidade de destino**: a equipe
de destino passa a vê-lo, e a equipe de origem deixa de vê-lo. O solicitante continua
acompanhando normalmente, e tudo fica registrado no histórico do chamado.

Quem pode transferir?

- [ ] ★ O Gestor, o Diretor e o Administrador.
- [ ] Também o próprio técnico.

Para onde pode transferir?

- [ ] ★ Para qualquer setor e qualquer unidade do Instituto.
- [ ] Só para uma lista de unidades parceiras. Quais? ______________________________

Ao chegar no destino, o chamado:

- [ ] ★ Entra na fila do setor de destino, para que um técnico de lá o assuma.
- [ ] Vai direto para um técnico escolhido no momento da transferência.

## 4. Privacidade dos anexos (MEL-02 e MEL-05)

Hoje quem tiver o link de um anexo consegue abri-lo **sem fazer login**. Com as fotos de reparo e
as ordens de serviço assinadas, isso pode expor pessoas e informações da unidade (LGPD).

- [ ] ★ Aprovar a mudança: os anexos só abrem para quem está logado e tem acesso ao chamado. O
      link passa a valer por poucos minutos.
- [ ] Manter como está.

Limites sugeridos para os anexos: **até 5 arquivos por envio, 5 MB cada**.

- [ ] ★ De acordo.
- [ ] Outros limites: ______________________________

## 5. Cadastro de Locais (MEL-08)

Com o cadastro de locais, o usuário passa a escolher o local numa lista. Se o local não estiver
na lista:

- [ ] ★ Ele escolhe **"Outro"** e descreve o local. A gestão pode depois incluí-lo no cadastro.
- [ ] Ele só pode escolher locais já cadastrados.

Quem mantém o cadastro de locais de cada unidade?

- [ ] ★ O Administrador, o Diretor e o Gestor da unidade.
- [ ] Somente o Administrador.

## 6. Função / Cargo (MEL-07)

- [ ] ★ As funções ficam numa **lista cadastrável** (Médico, Enfermeiro, Técnico de Enfermagem,
      Recepcionista, Administrativo…), mantida pelo Administrador. Isso deixa os relatórios
      consistentes.
- [ ] O cargo é digitado livremente no cadastro de cada usuário.

Quais funções devem vir cadastradas desde o início?
_____________________________________________________________________

## 7. Novo painel de análise na aba Relatórios (MEL-10)

As novas análises (locais com mais chamados, ranking de usuários e funções, e problemas mais
frequentes por local) também devem sair no **PDF** exportado?

- [ ] ★ Primeiro só na tela; o PDF entra numa segunda etapa.
- [ ] Já na tela e no PDF.

## 8. Papel timbrado nos PDFs (MEL-11)

Vamos usar o papel timbrado do próprio relatório de 11/11 como modelo. A imagem que existe dentro
daquele PDF tem resolução baixa para impressão.

- [ ] Enviaremos o arquivo original do papel timbrado em alta qualidade (PDF ou PNG).
- [ ] Podem usar o que já têm.

## 9. Avisos por WhatsApp, e-mail e SMS (MEL-12) [urgente]

**WhatsApp:** usaremos o serviço **Z-API**. Para isso, o Instituto precisa de:

- [ ] Contratar a instância da Z-API (assinatura mensal por conta do Instituto).
- [ ] Ter um **número de celular dedicado** para os avisos. Não usar o número pessoal de ninguém:
      um número que envia mensagens automáticas pode ser restringido pelo WhatsApp.
- [ ] Manter o **celular de cada técnico atualizado** no cadastro de usuários.

**SMS:** a Z-API **não envia SMS**. Para SMS seria necessário contratar outro serviço, cobrado por
mensagem.

- [ ] ★ Nesta etapa, só **e-mail + WhatsApp**. Avaliar o SMS depois, se ainda fizer falta.
- [ ] Queremos SMS também nesta etapa (orçamento à parte).

Quem recebe o aviso de **novo chamado aberto**?

- [ ] ★ Todos os técnicos e o Gestor do setor e da unidade do chamado.
- [ ] Só o Gestor do setor, que distribui os chamados.

Cada pessoa pode **desligar** os avisos de WhatsApp para si?

- [ ] ★ Sim.
- [ ] Não, os avisos são obrigatórios.

## 10. Chamados abertos por Gestores, Diretores e Técnicos (MEL-06)

Quando um técnico, gestor ou diretor abre um chamado, ele passa a acompanhá-lo numa aba
**"Meus chamados"**. Ao final, ele também confirma o fechamento e faz a avaliação, como qualquer
solicitante.

- [ ] ★ De acordo.
- [ ] Comentários: ______________________________

---

**Logomarca (item 2.4.1):** enviada num documento à parte, "Proposta de mudanças na logomarca".

Assim que recebermos as respostas, confirmamos o cronograma final de entregas.
