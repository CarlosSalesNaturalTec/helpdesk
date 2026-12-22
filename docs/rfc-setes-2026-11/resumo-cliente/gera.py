"""Gera resumo-entregas.html (ao lado); o PDF sai com gera.cjs."""
import pathlib
A=pathlib.Path(__file__).parent
logo=(A.parent/'logomarca/svg/esboco-3-horizontal-claro.svg').read_text()
OK='<b class="ok">Pronto</b>'
G=[
('Correções de erros',[
('BUG-01','Erro ao carregar os tipos de ocorrência e de problema no primeiro acesso do dia.',
 'Encontramos a causa: depois de trocar a senha recebida da T.I., o sistema continuava usando o acesso antigo. Isso foi corrigido. Se uma lista não carregar, a tela agora mostra um <b>código de ocorrência</b>, que nos ajuda a localizar o problema.',OK),
('BUG-02','Contas bloqueadas depois de poucas tentativas de senha.',
 'O sistema somava erros de vários dias. Agora só contam os últimos 15 minutos: 5 erros bloqueiam por 5 minutos, e a tela avisa quantas tentativas restam. Gestor, Diretor e Administrador têm o botão <b>Desbloquear</b>.',OK),
]),
('Abertura e atendimento de chamados',[
('MEL-01','Tirar do usuário comum a escolha da urgência.',
 'O chamado entra como <b>“A classificar”</b>. A urgência é definida pelo técnico responsável, pelo Gestor, pelo Diretor ou pelo Administrador.',OK),
('MEL-02','Enviar vários anexos ao abrir o chamado.',
 'Até <b>10 arquivos</b> por envio, de até 5 MB cada: fotos, PDF, Word e Excel. Quem abriu pode incluir outros depois, até o chamado ser fechado.',OK),
('MEL-03','Informar a data e a hora reais da resolução.',
 'Ao concluir, o técnico informa quando o serviço realmente terminou. O tempo médio de atendimento usa essa hora. O histórico guarda também a hora do registro.',OK),
('MEL-04','Passar um chamado para outro setor ou outra unidade.',
 'Novo botão de transferência, para qualquer setor e unidade. O chamado entra na fila do destino, e o solicitante continua acompanhando. Tudo fica no histórico.',OK),
('MEL-05','Anexar a comprovação do serviço na conclusão.',
 'Fotos, laudos e ordens de serviço assinadas podem ser anexados ao resolver o chamado, e aparecem numa área própria, <b>“Comprovação”</b>.',OK),
('MEL-06','Permitir que Técnicos, Gestores e Diretores também abram chamados.',
 'Todos os perfis abrem chamados e acompanham os seus em <b>“Meus Chamados”</b>. Quem abriu confirma o fechamento e avalia o atendimento.',OK),
]),
('Cadastros',[
('MEL-07','Registrar a função ou o cargo de cada usuário.',
 'Novo campo <b>“Função / Cargo”</b>, de digitação livre, com sugestões das funções já usadas.',OK),
('MEL-08','Ter um cadastro de locais.',
 'Nova tela <b>“Locais”</b>, por unidade, mantida pelo Gestor, pelo Diretor e pelo Administrador. Ao abrir um chamado, o usuário escolhe o local na lista ou marca “Outro” e descreve.',OK),
('MEL-09','Buscar e filtrar na tela de Usuários.',
 'Busca por nome, e-mail ou CPF, e filtros por tipo de ocorrência, função, perfil e situação.',OK),
]),
('Relatórios, avisos e identidade visual',[
('MEL-10','Mostrar de onde vêm os chamados e quais problemas mais se repetem.',
 'Nova área <b>“Causa-raiz”</b> em Relatórios: locais, usuários e funções com mais chamados, e os problemas mais comuns em cada local. Aparece só na tela, como combinado.',OK),
('MEL-11<br><small>item 2.3.2</small>','Usar o papel timbrado do Instituto nos relatórios em PDF.',
 'Todas as páginas do PDF saem com o timbrado. Usamos a imagem que estava no próprio relatório de 11/11, que fica um pouco borrada quando impressa.','<b class="ok">Pronto</b><br><small>pode melhorar com o arquivo original</small>'),
('MEL-12<br><small>item 2.3.3</small>','Avisar a equipe por e-mail e WhatsApp.',
 'Quando um chamado é aberto ou transferido, os técnicos e gestores do setor são avisados no sistema e por <b>e-mail</b>. O aviso por <b>WhatsApp</b> está construído, mas ainda desligado. Cada pessoa poderá desativar o seu. SMS ficou de fora, como combinado.','<b class="wait">WhatsApp aguarda o Instituto</b>'),
('MEL-13<br><small>item 2.4.1</small>','Modernizar a logomarca do sistema.',
 'A nova marca <b>SOLUTOS</b> une um balão de atendimento e um ✓ em forma de folhas, nas cores do timbrado do Instituto. Já está no sistema, no ícone do navegador e do celular e no manual.',OK),
]),
]
P=[
('Ligar o WhatsApp','MEL-12','Um número de celular só para os avisos, conectado à conta Z-API, e os dados de acesso dessa conta: instância, token e Client-Token. <b>Não envie esses dados por e-mail ou mensagem comum:</b> combinamos com vocês uma forma segura.','Ligamos o serviço e fazemos um envio de teste com vocês.'),
('Conferir os celulares da equipe','MEL-12','Revisar, na tela de Usuários, o celular dos técnicos e gestores. É para esse número que o aviso será enviado.','Vale assim que for salvo.'),
('Preencher as funções','MEL-07 e MEL-10','Informar a função ou o cargo de cada usuário. Quem está sem função não entra na lista de funções com mais chamados.','Vale assim que for salvo.'),
('Enviar o timbrado original','MEL-11','O arquivo do papel timbrado em alta qualidade, em PDF ou PNG.','Trocamos a imagem, e a impressão fica nítida.'),
('Confirmar a nova logomarca','MEL-13','A confirmação da T.I. sobre a arte aplicada e, se existirem, os códigos oficiais das cores do Instituto.','Ajustamos as cores, se for preciso.'),
('Testar e validar as entregas','Todos','Usar as novidades no dia a dia e nos dizer o que está certo e o que precisa de ajuste.','Tratamos os ajustes apontados.'),
]
g=''.join(f'<tbody><tr class="g"><th colspan="4">{t}</th></tr>'+''.join(f'<tr><td class="c">{c}</td><td>{a}</td><td>{b}</td><td>{s}</td></tr>' for c,a,b,s in l)+'</tbody>' for t,l in G)
p=''.join(f'<tr><td class="c">{i}</td><td><b>{t}</b><br><small>{r}</small></td><td>{q}</td><td>{d}</td></tr>' for i,(t,r,q,d) in enumerate(P,1))
assert sum(len(l) for _,l in G)==15
(A/'resumo-entregas.html').write_text(f'''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>SOLUTOS: resumo das entregas</title><style>
@page{{size:A4;margin:16mm 15mm 18mm}}
body{{font:10.5pt/1.45 "Liberation Sans",Arial,sans-serif;color:#1f2d3a;margin:0}}
header svg{{height:38px;width:auto;display:block;margin-bottom:16px}}
h1{{font-size:20pt;line-height:1.2;margin:0 0 4px;color:#0f3d5c}} h2{{font-size:14pt;margin:22px 0 6px;color:#0f3d5c;break-after:avoid}}
.sub{{color:#526373;margin:0 0 14px}} p{{margin:0 0 8px}} small{{color:#526373;font-size:8.5pt;font-weight:400}}
table{{border-collapse:collapse;width:100%;font-size:9.5pt;line-height:1.4}}
thead{{display:table-header-group}} thead th{{text-align:left;background:#0f3d5c;color:#fff;padding:6px 8px}}
td{{vertical-align:top;padding:7px 8px;border-bottom:1px solid #d5dde4}} tr{{break-inside:avoid}}
.g th{{text-align:left;background:#e8f1f0;color:#0f3d5c;padding:6px 8px}} .g{{break-after:avoid}}
.c{{font-weight:700;white-space:nowrap}} .ok{{color:#13754a}} .wait{{color:#9a5200}}
ul{{margin:0;padding-left:18px}} li{{margin-bottom:5px}} .fim{{break-inside:avoid}}
</style><header>{logo}</header>
<h1>O que foi entregue e o que falta</h1>
<p class="sub">Para o Setor de T.I. do Instituto SETES / UPA 24h · 22 de dezembro de 2026</p>
<p>Este resumo responde ao <b>“Relatório Técnico de Diagnóstico, Correções e Melhorias”</b>, de 11/11/2026, em que o Instituto pediu a correção de 2 erros e 13 melhorias.</p>
<p><b>Os 15 itens foram desenvolvidos e já estão no sistema.</b> Só o aviso por WhatsApp ainda não funciona: ele está construído, mas depende de dados do Instituto para ser ligado. Na última parte está a lista do que precisamos de vocês.</p>
<h2>O que vocês pediram e o que foi feito</h2>
<p><small>Os códigos (BUG e MEL) são os mesmos do questionário de decisões que enviamos. As regras seguem as respostas do Instituto de 21/12/2026.</small></p>
<table><colgroup><col style="width:13%"><col style="width:25%"><col style="width:46%"><col style="width:16%"></colgroup><thead><tr><th>Código</th><th>O que foi pedido</th><th>O que foi feito</th><th>Situação</th></tr></thead>{g}</table>
<h2 style="break-before:page;margin-top:0">O que depende do Instituto</h2>
<table><colgroup><col style="width:5%"><col style="width:23%"><col style="width:46%"><col style="width:26%"></colgroup><thead><tr><th></th><th>Assunto</th><th>O que precisamos</th><th>O que acontece depois</th></tr></thead><tbody>{p}</tbody></table>
<div class="fim"><h2>Bom saber</h2><ul>
<li><b>Anexos:</b> por decisão do Instituto, quem tiver o link de um anexo consegue abri-lo sem entrar no sistema. Evitem anexar documentos com dados de pacientes. Se quiserem mudar isso, é só nos avisar.</li>
<li><b>Avisos:</b> a descrição do chamado não vai nos avisos de chamado novo, porque pode citar pacientes.</li>
<li><b>Manual:</b> o manual do sistema foi atualizado e está em <a href="https://helpdesk-499614.web.app/manual/">helpdesk-499614.web.app/manual</a>.</li></ul></div></html>''')
