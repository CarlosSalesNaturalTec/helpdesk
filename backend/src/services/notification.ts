import { prisma } from '../lib/prisma.js';
import { urgenciaLabel } from '@helpdesk/shared';
import { EmailService } from './email.js';
import { WhatsAppService } from './whatsapp.js';

export class NotificationService {
  // Cria uma notificação visual (no banco)
  static async create(userId: number, ticketId: number, type: string, message: string) {
    try {
      return await prisma.notification.create({
        data: {
          userId,
          ticketId,
          type,
          message,
          lida: false,
        },
      });
    } catch (error) {
      console.error('[NotificationService] Error creating visual notification:', error);
    }
  }

  // Busca o ticket completo com as relações solicitante e técnico
  private static async getFullTicket(ticketOrId: any) {
    const ticketId = typeof ticketOrId === 'object' ? ticketOrId.id : ticketOrId;
    return await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        solicitante: true,
        tecnico: true,
        unidade: true,
      },
    });
  }

  /** Chamado e resumo usados nos avisos à equipe por e-mail e WhatsApp. */
  private static async dadosDoAviso(ticketId: number) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        solicitante: { select: { nome: true } },
        unidade: { select: { nome: true } },
        sector: { select: { nome: true } },
        problemType: { select: { nome: true } },
        localUnidade: { select: { nome: true } },
      },
    });
    if (!ticket) return null;

    // A descrição fica de fora de propósito: pode citar pacientes, e a Z-API é um terceiro.
    const local = ticket.local && ticket.localUnidade ? `${ticket.local} (${ticket.localUnidade.nome})` : ticket.local;
    const resumo = [
      `Tipo de Ocorrência: ${ticket.sector.nome}`,
      ...(ticket.problemType ? [`Tipo de Problema: ${ticket.problemType.nome}`] : []),
      ...(local ? [`Local: ${local}`] : []),
      `Unidade: ${ticket.unidade.nome}`,
      `Urgência: ${urgenciaLabel(ticket.urgencia)}`,
      `Aberto por: ${ticket.solicitante.nome}`,
    ].join('\n');
    return { ticket, resumo };
  }

  /**
   * Avisa a equipe da fila do chamado (MEL-12): Técnicos e Gestores ativos da Unidade e do Tipo de
   * Ocorrência ATUAIS dele, o mesmo recorte do isolamento. In-app, e-mail e WhatsApp.
   * `jaAvisados` traz quem agiu e quem recebeu outro aviso do mesmo evento. `origem` = transferência.
   */
  private static async avisarFila(ticketId: number, jaAvisados: Set<number>, origem?: string) {
    const aviso = await this.dadosDoAviso(ticketId);
    if (!aviso) return;
    const { ticket, resumo } = aviso;

    const equipe = await prisma.user.findMany({
      where: {
        ativo: true,
        role: { in: ['TECNICO', 'GESTOR'] },
        unidadeId: ticket.unidadeId,
        sectorId: ticket.sectorId,
        id: { notIn: [...jaAvisados] },
      },
      select: { id: true, nome: true, email: true, telefone: true, avisosWhatsApp: true },
    });
    if (equipe.length === 0) return;

    const numero = ticket.numero.toString();
    await prisma.notification.createMany({
      data: equipe.map(({ id }) => ({
        userId: id,
        ticketId,
        type: origem ? 'TRANSFERENCIA' : 'NOVO_CHAMADO',
        message: origem
          ? `Chamado #${numero} chegou à sua fila, transferido de ${origem}`
          : `Novo chamado #${numero}: ${ticket.titulo}`,
      })),
    }).catch((err) => console.error('[NotificationService] Error creating visual notifications:', err));

    // Aguardado, e não solto: no Cloud Run a CPU é cortada depois da resposta. Cada canal tem o
    // seu limite de tempo e nenhum dos dois lança.
    await Promise.allSettled([
      ...equipe.map((u) => EmailService.sendChamadoNaFila(u.email, u.nome, numero, resumo, ticketId, origem)),
      this.enviarWhatsApp(
        equipe.filter((u) => u.avisosWhatsApp).map((u) => u.telefone),
        origem ? `Chamado #${numero} chegou à sua fila` : `Novo chamado #${numero}`,
        origem ? `${resumo}\nTransferido de: ${origem}` : resumo,
        ticketId,
      ),
    ]);
  }

  private static enviarWhatsApp(telefones: Array<string | null>, titulo: string, resumo: string, ticketId: number) {
    return WhatsAppService.enviar(
      telefones,
      `*${titulo}*\n\n${resumo}\n\n${EmailService.getTicketLink(ticketId)}\n\n` +
        '_Para não receber estes avisos, desligue-os no sino do sistema._',
    );
  }

  /** Chamado recém-aberto: avisa a equipe, menos quem o abriu. */
  static async notifyNovoChamado(ticketId: number, autorId: number) {
    try {
      await this.avisarFila(ticketId, new Set([autorId]));
    } catch (error) {
      console.error('[NotificationService] Error in notifyNovoChamado:', error);
    }
  }

  // 3.2 notifyAssigned: Notifica Solicitante (visual + e-mail) quando técnico assume
  static async notifyAssigned(ticketOrId: any) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      const solicitante = ticket.solicitante;
      const tecnicoName = ticket.tecnico?.nome || 'um técnico';

      const messageText = `Chamado #${ticket.numero} foi assumido por ${tecnicoName}`;

      // Notificação visual no banco para o solicitante
      await this.create(solicitante.id, ticket.id, 'ASSUMIDO', messageText);

      // Envia e-mail para o solicitante
      await EmailService.sendAssumido(
        solicitante.email,
        solicitante.nome,
        ticket.numero.toString(),
        ticket.titulo,
        tecnicoName,
        ticket.id
      ).catch(err => console.error('[NotificationService] Email error:', err));
    } catch (error) {
      console.error('[NotificationService] Error in notifyAssigned:', error);
    }
  }

  // 3.3 notifyAguardando: Notifica Solicitante (visual + e-mail)
  // O texto diz "Pendente"; o identificador 'AGUARDANDO' de `Notification.type` NÃO muda —
  // há linhas gravadas em produção com ele, e renomeá-lo orfanaria os ícones do
  // NotificationBell, jogando as notificações antigas no tratamento de tipo desconhecido.
  static async notifyAguardando(ticketOrId: any, mensagemTecnico: string) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      const solicitante = ticket.solicitante;
      const messageText = `Chamado #${ticket.numero} está Pendente: ${mensagemTecnico}`;

      // Notificação visual
      await this.create(solicitante.id, ticket.id, 'AGUARDANDO', messageText);

      // E-mail
      await EmailService.sendAguardando(
        solicitante.email,
        solicitante.nome,
        ticket.numero.toString(),
        ticket.titulo,
        mensagemTecnico,
        ticket.id
      ).catch(err => console.error('[NotificationService] Email error:', err));
    } catch (error) {
      console.error('[NotificationService] Error in notifyAguardando:', error);
    }
  }

  // 3.4 notifyResolved: Notifica Solicitante (visual + e-mail)
  static async notifyResolved(ticketOrId: any) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      const solicitante = ticket.solicitante;
      const messageText = `Chamado #${ticket.numero} foi resolvido`;

      // Notificação visual
      await this.create(solicitante.id, ticket.id, 'RESOLVIDO', messageText);

      // E-mail
      await EmailService.sendResolvido(
        solicitante.email,
        solicitante.nome,
        ticket.numero.toString(),
        ticket.titulo,
        ticket.id
      ).catch(err => console.error('[NotificationService] Email error:', err));
    } catch (error) {
      console.error('[NotificationService] Error in notifyResolved:', error);
    }
  }

  // 3.5 notifyAdminClose: Notifica Solicitante (visual + e-mail)
  static async notifyAdminClose(ticketOrId: any) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      const solicitante = ticket.solicitante;
      const messageText = `Chamado #${ticket.numero} foi encerrado administrativamente`;

      // Notificação visual
      await this.create(solicitante.id, ticket.id, 'FECHADO_ADMIN', messageText);

      // E-mail
      await EmailService.sendFechadoAdmin(
        solicitante.email,
        solicitante.nome,
        ticket.numero.toString(),
        ticket.titulo,
        ticket.id
      ).catch(err => console.error('[NotificationService] Email error:', err));
    } catch (error) {
      console.error('[NotificationService] Error in notifyAdminClose:', error);
    }
  }

  // 3.6 notifyReopened: Notifica Técnico anterior (visual + e-mail)
  static async notifyReopened(ticketOrId: any, motivoReabertura: string) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      const messageText = `Chamado #${ticket.numero} foi reaberto`;

      if (ticket.tecnicoId) {
        // Se tinha técnico responsável, notifica ele
        await this.create(ticket.tecnicoId, ticket.id, 'REABERTO', messageText);
        
        if (ticket.tecnico) {
          await EmailService.sendReaberto(
            ticket.tecnico.email,
            ticket.tecnico.nome,
            ticket.numero.toString(),
            ticket.titulo,
            motivoReabertura,
            ticket.id
          ).catch(err => console.error('[NotificationService] Email error:', err));
        }
      } else {
        // Se não tinha técnico, notifica os técnicos da unidade do chamado
        const tecnicosUnidade = await prisma.user.findMany({
          where: {
            unidadeId: ticket.unidadeId,
            role: 'TECNICO',
            ativo: true,
          },
        });

        for (const tec of tecnicosUnidade) {
          await this.create(tec.id, ticket.id, 'REABERTO', messageText);
          await EmailService.sendReaberto(
            tec.email,
            tec.nome,
            ticket.numero.toString(),
            ticket.titulo,
            motivoReabertura,
            ticket.id
          ).catch(err => console.error('[NotificationService] Email error:', err));
        }
      }
    } catch (error) {
      console.error('[NotificationService] Error in notifyReopened:', error);
    }
  }

  // 3.7 notifyMessageInAguardando: Notifica Técnico (visual + e-mail)
  static async notifyMessageInAguardando(ticketOrId: any, mensagemSolicitante: string) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      // Só notifica se tiver técnico responsável
      if (ticket.tecnicoId && ticket.tecnico) {
        const messageText = `Nova resposta no chamado #${ticket.numero} (Pendente)`;

        // Notificação visual
        await this.create(ticket.tecnicoId, ticket.id, 'MENSAGEM_AGUARDANDO', messageText);

        // E-mail
        await EmailService.sendMensagemAguardando(
          ticket.tecnico.email,
          ticket.tecnico.nome,
          ticket.numero.toString(),
          ticket.titulo,
          mensagemSolicitante,
          ticket.id
        ).catch(err => console.error('[NotificationService] Email error:', err));
      }
    } catch (error) {
      console.error('[NotificationService] Error in notifyMessageInAguardando:', error);
    }
  }

  // 3.9 notifyLocalCorrigido: Notifica o Técnico atribuído (visual + e-mail) quando
  // outra pessoa corrige a localidade — é quem está a caminho do lugar errado.
  // Sem técnico atribuído ninguém é notificado, e o Solicitante não recebe aviso de
  // correção de grafia (design D6).
  static async notifyLocalCorrigido(
    ticketOrId: any,
    localAnterior: string | null,
    localNovo: string,
    autorId: number
  ) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      if (!ticket.tecnicoId || !ticket.tecnico) return;
      if (ticket.tecnicoId === autorId) return;

      const anterior = localAnterior ?? 'não informado';
      const messageText = `O local do chamado #${ticket.numero} mudou de "${anterior}" para "${localNovo}"`;

      await this.create(ticket.tecnicoId, ticket.id, 'LOCAL_CORRIGIDO', messageText);

      await EmailService.sendLocalCorrigido(
        ticket.tecnico.email,
        ticket.tecnico.nome,
        ticket.numero.toString(),
        ticket.titulo,
        anterior,
        localNovo,
        ticket.id
      ).catch(err => console.error('[NotificationService] Email error:', err));
    } catch (error) {
      console.error('[NotificationService] Error in notifyLocalCorrigido:', error);
    }
  }

  // 3.8 notifyReassignment: Notifica novo Técnico (visual + e-mail + WhatsApp) + Solicitante (visual + e-mail)
  // Quem atribui o chamado a si mesmo não recebe o WhatsApp.
  static async notifyReassignment(ticketOrId: any, novoTecnicoOrId: any, autorId?: number) {
    try {
      const ticket = await this.getFullTicket(ticketOrId);
      if (!ticket) return;

      const novoTecnicoId = typeof novoTecnicoOrId === 'object' ? novoTecnicoOrId.id : novoTecnicoOrId;
      const novoTecnico = await prisma.user.findUnique({
        where: { id: novoTecnicoId },
      });

      if (!novoTecnico) return;

      const solicitante = ticket.solicitante;

      // 1. Notificar o Novo Técnico
      const msgTecnico = `Chamado #${ticket.numero} foi atribuído a você`;
      await this.create(novoTecnico.id, ticket.id, 'REATRIBUICAO', msgTecnico);
      const avisarWhatsApp = async () => {
        if (!novoTecnico.avisosWhatsApp || novoTecnico.id === autorId) return;
        const aviso = await this.dadosDoAviso(ticket.id);
        if (aviso) await this.enviarWhatsApp([novoTecnico.telefone], msgTecnico, aviso.resumo, ticket.id);
      };
      await Promise.all([
        EmailService.sendReatribuicaoNovoTecnico(
          novoTecnico.email,
          novoTecnico.nome,
          ticket.numero.toString(),
          ticket.titulo,
          ticket.id
        ).catch(err => console.error('[NotificationService] Email error:', err)),
        avisarWhatsApp().catch(() => console.error('[NotificationService] Falha no aviso de atribuição por WhatsApp')),
      ]);

      // 2. Notificar o Solicitante
      const msgSolicitante = `Chamado #${ticket.numero} foi reatribuído para o técnico ${novoTecnico.nome}`;
      await this.create(solicitante.id, ticket.id, 'REATRIBUICAO', msgSolicitante);
      await EmailService.sendReatribuicaoSolicitante(
        solicitante.email,
        solicitante.nome,
        ticket.numero.toString(),
        ticket.titulo,
        novoTecnico.nome,
        ticket.id
      ).catch(err => console.error('[NotificationService] Email error:', err));

    } catch (error) {
      console.error('[NotificationService] Error in notifyReassignment:', error);
    }
  }

  // notifyTransferencia (MEL-04): Solicitante e Técnico anterior (visual + e-mail) e a equipe da
  // fila de destino (visual + e-mail + WhatsApp, por avisarFila). Quem transferiu não é
  // avisado, e quem acumula papéis (ex.: Técnico anterior que é também o autor) recebe um só aviso.
  static async notifyTransferencia(
    ticketId: number,
    dados: { autorId: number; tecnicoAnteriorId: number | null; origem: string; destino: string }
  ) {
    try {
      const ticket = await this.getFullTicket(ticketId);
      if (!ticket) return;

      const { origem, destino } = dados;
      const avisados = new Set<number>([dados.autorId]);
      const numero = ticket.numero.toString();
      const envios: Promise<unknown>[] = [];

      if (!avisados.has(ticket.solicitanteId)) {
        avisados.add(ticket.solicitanteId);
        await this.create(ticket.solicitanteId, ticket.id, 'TRANSFERENCIA', `Chamado #${numero} foi transferido para ${destino}`);
        envios.push(EmailService.sendTransferenciaSolicitante(
          ticket.solicitante.email, ticket.solicitante.nome, numero, ticket.titulo, destino, ticket.id
        ));
      }

      if (dados.tecnicoAnteriorId && !avisados.has(dados.tecnicoAnteriorId)) {
        const anterior = await prisma.user.findUnique({ where: { id: dados.tecnicoAnteriorId } });
        if (anterior?.ativo) {
          avisados.add(anterior.id);
          await this.create(anterior.id, ticket.id, 'TRANSFERENCIA', `Chamado #${numero} saiu da sua responsabilidade: foi transferido para ${destino}`);
          envios.push(EmailService.sendTransferenciaTecnicoAnterior(
            anterior.email, anterior.nome, numero, ticket.titulo, destino
          ));
        }
      }

      envios.push(this.avisarFila(ticket.id, avisados, origem));

      const resultados = await Promise.allSettled(envios);
      for (const r of resultados) {
        if (r.status === 'rejected') console.error('[NotificationService] Error in notifyTransferencia:', r.reason);
      }
    } catch (error) {
      console.error('[NotificationService] Error in notifyTransferencia:', error);
    }
  }
}
