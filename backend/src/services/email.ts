import sgMail from '@sendgrid/mail';
import { fullName } from '../lib/branding.js';

const apiKey = process.env.SENDGRID_API_KEY || 'SG.dummy_key';
const emailFrom = process.env.EMAIL_FROM || 'helpdesk@naturaltec.com.br';
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

if (apiKey && apiKey !== 'SG.dummy_key') {
  sgMail.setApiKey(apiKey);
}

export class EmailService {
  static async send(to: string, subject: string, body: string): Promise<boolean> {
    const msg = {
      to,
      from: emailFrom,
      subject,
      text: body,
    };

    if (apiKey === 'SG.dummy_key') {
      console.log(`[EmailService] [MOCK] Sending email to ${to}: \nSubject: ${subject}\nBody: ${body}\n`);
      return true;
    }

    try {
      const sendPromise = sgMail.send(msg);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('SendGrid email send timeout after 3s')), 3000)
      );

      await Promise.race([sendPromise, timeoutPromise]);
      console.log(`[EmailService] Email sent successfully to ${to}`);
      return true;
    } catch (error) {
      console.error(`[EmailService] Failed to send email to ${to}:`, error);
      return false; // Não propaga a exceção conforme especificação de resiliência
    }
  }

  static getTicketLink(ticketId: number): string {
    return `${frontendUrl}/chamados/${ticketId}`;
  }

  // 0. NOVO_CHAMADO: chamado aberto ou transferido para a fila, avisa a equipe (MEL-12).
  // Sem a descrição do chamado, que pode citar pacientes.
  static async sendChamadoNaFila(toEmail: string, nome: string, ticketNumero: string, resumo: string, ticketId: number, origem?: string) {
    const subject = origem
      ? `Chamado #${ticketNumero} chegou à sua fila`
      : `Novo chamado #${ticketNumero}`;
    const abertura = origem
      ? `O chamado #${ticketNumero} foi transferido de ${origem} para a sua equipe e aguarda atendimento.`
      : `O chamado #${ticketNumero} foi aberto para a sua equipe e aguarda atendimento.`;
    const body = `Olá, ${nome}.

${abertura}

${resumo}

Acesse o chamado pelo link abaixo:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // Alerta ao Admin: a instância da Z-API não está enviando (MEL-12).
  static async sendWhatsAppDesconectado(toEmail: string, nome: string) {
    const subject = 'Avisos por WhatsApp interrompidos';
    const body = `Olá, ${nome}.

O número de WhatsApp dos avisos do sistema está desconectado, ou a Z-API recusou as credenciais. Os avisos de novo chamado por WhatsApp não estão sendo enviados. O e-mail e as notificações no sistema continuam funcionando.

Para resolver, entre no painel da Z-API (https://app.z-api.io), confira se a assinatura está ativa e conecte o número de novo pelo QR Code. As mensagens voltam sozinhas a partir do próximo chamado.

Enquanto a situação durar, este aviso é repetido no máximo uma vez por dia.

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 1. ASSUMIDO: Técnico assume o chamado, notifica Solicitante
  static async sendAssumido(toEmail: string, solicitanteNome: string, ticketNumero: string | number, ticketTitulo: string, tecnicoNome: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} foi assumido`;
    const body = `Olá, ${solicitanteNome}.

Seu chamado #${ticketNumero} ("${ticketTitulo}") foi assumido pelo técnico ${tecnicoNome} e agora está Em Andamento.

Para acompanhar o chamado, acesse o link abaixo:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 2. AGUARDANDO: Chamado colocado em Pendente, notifica Solicitante com a Razão da Pendência.
  // O corpo não promete que responder retoma o atendimento: a retomada é ação do Técnico.
  static async sendAguardando(toEmail: string, solicitanteNome: string, ticketNumero: string | number, ticketTitulo: string, mensagemTecnico: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} está Pendente`;
    const body = `Olá, ${solicitanteNome}.

Seu chamado #${ticketNumero} ("${ticketTitulo}") foi colocado no status "Pendente" pelo técnico responsável.

Razão da Pendência:
"${mensagemTecnico}"

Você pode acompanhar o chamado e enviar mensagens pelo link abaixo. O atendimento será retomado pelo técnico responsável assim que a pendência for resolvida:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 3. RESOLVIDO: Chamado resolvido, notifica Solicitante
  static async sendResolvido(toEmail: string, solicitanteNome: string, ticketNumero: string | number, ticketTitulo: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} foi resolvido`;
    const body = `Olá, ${solicitanteNome}.

Seu chamado #${ticketNumero} ("${ticketTitulo}") foi resolvido pelo técnico responsável.

Por favor, acesse o sistema para verificar a solução e confirmar o fechamento do chamado:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 4. FECHADO_ADMIN: Fechamento administrativo, notifica Solicitante
  static async sendFechadoAdmin(toEmail: string, solicitanteNome: string, ticketNumero: string | number, ticketTitulo: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} foi encerrado`;
    const body = `Olá, ${solicitanteNome}.

Seu chamado #${ticketNumero} ("${ticketTitulo}") foi encerrado administrativamente pela equipe de TI. Não é necessária nenhuma ação adicional ou avaliação.

Você pode revisar o histórico do chamado a qualquer momento pelo link abaixo:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 5. REABERTO: Chamado fechado reaberto, notifica Técnico anterior
  static async sendReaberto(toEmail: string, tecnicoNome: string, ticketNumero: string | number, ticketTitulo: string, motivoReabertura: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} foi reaberto`;
    const body = `Olá, ${tecnicoNome}.

O chamado #${ticketNumero} ("${ticketTitulo}"), pelo qual você era responsável, foi reaberto pelo solicitante.

Motivo da reabertura:
"${motivoReabertura}"

Acesse o chamado no sistema para continuar o atendimento:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 6. MENSAGEM_AGUARDANDO: Solicitante responde em chamado Pendente, notifica Técnico.
  // Este e-mail é o que preserva o aviso ao Técnico depois da remoção da retomada
  // automática — por isso não pode afirmar que o status mudou.
  static async sendMensagemAguardando(toEmail: string, tecnicoNome: string, ticketNumero: string | number, ticketTitulo: string, mensagemSolicitante: string, ticketId: number) {
    const subject = `Nova resposta no chamado #${ticketNumero} (Pendente)`;
    const body = `Olá, ${tecnicoNome}.

O solicitante enviou uma mensagem no chamado #${ticketNumero} ("${ticketTitulo}"), que está Pendente. O chamado permanece Pendente até que você retome o atendimento.

Mensagem do solicitante:
"${mensagemSolicitante}"

Acesse o chamado pelo link abaixo para responder e, se a pendência estiver resolvida, retomar o atendimento:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 7. REATRIBUICAO: Gestor/Diretor reatribui, notifica novo Técnico e Solicitante
  // E-mail para o novo Técnico
  static async sendReatribuicaoNovoTecnico(toEmail: string, tecnicoNome: string, ticketNumero: string | number, ticketTitulo: string, ticketId: number) {
    const subject = `Novo chamado atribuído a você: #${ticketNumero}`;
    const body = `Olá, ${tecnicoNome}.

O chamado #${ticketNumero} ("${ticketTitulo}") foi reatribuído a você por um gestor da equipe de TI.

Acesse o chamado no link abaixo para iniciar o atendimento:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // E-mail para o Solicitante na reatribuição
  static async sendReatribuicaoSolicitante(toEmail: string, solicitanteNome: string, ticketNumero: string | number, ticketTitulo: string, novoTecnicoNome: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} foi reatribuído`;
    const body = `Olá, ${solicitanteNome}.

Seu chamado #${ticketNumero} ("${ticketTitulo}") foi reatribuído e agora está sob a responsabilidade do técnico ${novoTecnicoNome}.

Para acompanhar o chamado, acesse o link abaixo:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 8. LOCAL_CORRIGIDO: A localidade do chamado foi corrigida por outra pessoa, notifica o Técnico atribuído
  static async sendLocalCorrigido(toEmail: string, tecnicoNome: string, ticketNumero: string | number, ticketTitulo: string, localAnterior: string, localNovo: string, ticketId: number) {
    const subject = `Local do chamado #${ticketNumero} foi corrigido`;
    const body = `Olá, ${tecnicoNome}.

A localidade do chamado #${ticketNumero} ("${ticketTitulo}"), pelo qual você é responsável, foi corrigida.

Local anterior: ${localAnterior}
Novo local: ${localNovo}

Confira o chamado antes de se deslocar:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // 9. TRANSFERENCIA: chamado movido para outro Tipo de Ocorrência e/ou Unidade (MEL-04)
  static async sendTransferenciaSolicitante(toEmail: string, solicitanteNome: string, ticketNumero: string | number, ticketTitulo: string, destino: string, ticketId: number) {
    const subject = `Chamado #${ticketNumero} foi transferido`;
    const body = `Olá, ${solicitanteNome}.

Seu chamado #${ticketNumero} ("${ticketTitulo}") foi transferido para a equipe de ${destino} e aguarda atendimento.

Você continua acompanhando o chamado normalmente pelo link abaixo:
${this.getTicketLink(ticketId)}

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }

  // Sem link: o Técnico anterior deixa de ter acesso ao chamado, e o link daria em erro.
  static async sendTransferenciaTecnicoAnterior(toEmail: string, tecnicoNome: string, ticketNumero: string | number, ticketTitulo: string, destino: string) {
    const subject = `Chamado #${ticketNumero} foi transferido para outra equipe`;
    const body = `Olá, ${tecnicoNome}.

O chamado #${ticketNumero} ("${ticketTitulo}"), pelo qual você era responsável, foi transferido para a equipe de ${destino} e não está mais sob sua responsabilidade.

Nenhuma ação sua é necessária.

Atenciosamente,
${fullName}.`;
    return this.send(toEmail, subject, body);
  }
}
