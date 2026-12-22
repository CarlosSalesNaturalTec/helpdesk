import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seeding do banco de dados...');

  // 1. Criar Unidade padrão
  const unidadePadrao = await prisma.unidade.upsert({
    where: { nome: 'Unidade Central' },
    update: {},
    create: {
      nome: 'Unidade Central',
    },
  });
  console.log(`Unidade criada/atualizada: ${unidadePadrao.nome} (ID: ${unidadePadrao.id})`);

  // 2. Criar Unidade Secundária para testes de isolamento
  const unidadeSecundaria = await prisma.unidade.upsert({
    where: { nome: 'Unidade Secundária' },
    update: {},
    create: {
      nome: 'Unidade Secundária',
    },
  });
  console.log(`Unidade de testes criada: ${unidadeSecundaria.nome} (ID: ${unidadeSecundaria.id})`);

  // NOVO: Criar Setor padrão "Tecnologia" e Tipos de Problema
  const sectorTecnologia = await prisma.sector.upsert({
    where: { nome: 'Tecnologia' },
    update: {},
    create: {
      nome: 'Tecnologia',
    },
  });
  console.log(`Setor criado: ${sectorTecnologia.nome}`);

  const problemTypes = ['HARDWARE', 'SOFTWARE', 'REDE_INTERNET', 'EMAIL', 'IMPRESSORA', 'ACESSO_SENHA', 'SISTEMA_INTERNO', 'OUTRO'];
  const createdProblemTypes: Record<string, number> = {};
  
  for (const ptName of problemTypes) {
    // Avoid upsert error if not unique, just use create or findFirst
    let pt = await prisma.problemType.findFirst({ where: { nome: ptName, sectorId: sectorTecnologia.id } });
    if (!pt) {
      pt = await prisma.problemType.create({
        data: {
          nome: ptName,
          slaMinutes: 1440,
          sectorId: sectorTecnologia.id,
        },
      });
    }
    createdProblemTypes[ptName] = pt.id;
  }
  console.log('Tipos de problema criados para Tecnologia.');

  // NOVO: Segundo Setor ("Manutenção") para exercitar o isolamento por área
  const sectorManutencao = await prisma.sector.upsert({
    where: { nome: 'Manutenção' },
    update: {},
    create: {
      nome: 'Manutenção',
    },
  });
  console.log(`Setor criado: ${sectorManutencao.nome}`);

  const problemTypesManutencao = ['ELETRICA', 'HIDRAULICA', 'MOBILIARIO', 'OUTRO'];
  const createdProblemTypesManutencao: Record<string, number> = {};

  for (const ptName of problemTypesManutencao) {
    let pt = await prisma.problemType.findFirst({ where: { nome: ptName, sectorId: sectorManutencao.id } });
    if (!pt) {
      pt = await prisma.problemType.create({
        data: {
          nome: ptName,
          slaMinutes: 2880,
          sectorId: sectorManutencao.id,
        },
      });
    }
    createdProblemTypesManutencao[ptName] = pt.id;
  }
  console.log('Tipos de problema criados para Manutenção.');


  // 3. Criar Admin global
  const salt = await bcrypt.genSalt(10);
  const senhaHash = await bcrypt.hash('admin123', salt);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-01', telefone: '1130000001' },
    create: {
      nome: 'Administrador Global',
      email: 'admin@helpdesk.com',
      cpf: '100.000.000-01',
      telefone: '1130000001',
      senhaHash,
      role: Role.ADMIN,
      unidadeId: unidadePadrao.id,
      ativo: true,
      passwordResetRequired: true, // Forçar troca no primeiro login
    },
  });
  console.log(`Usuário Admin criado/atualizado: ${adminUser.email}`);

  // 4. Criar outros usuários para fluxo de tickets
  const hashComum = await bcrypt.hash('user123', salt);

  const solicitanteCentral = await prisma.user.upsert({
    where: { email: 'solicitante@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-02', cargo: 'Enfermeiro', telefone: '1130000002' },
    create: {
      nome: 'Carlos Solicitante',
      email: 'solicitante@helpdesk.com',
      cpf: '100.000.000-02',
      telefone: '1130000002',
      cargo: 'Enfermeiro',
      senhaHash: hashComum,
      role: Role.SOLICITANTE,
      unidadeId: unidadePadrao.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Solicitante Central criado: ${solicitanteCentral.email}`);

  const tecnicoCentral = await prisma.user.upsert({
    where: { email: 'tecnico@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-03', telefone: '1130000003' },
    create: {
      nome: 'Thiago Técnico',
      email: 'tecnico@helpdesk.com',
      cpf: '100.000.000-03',
      telefone: '1130000003',
      senhaHash: hashComum,
      role: Role.TECNICO,
      unidadeId: unidadePadrao.id,
      sectorId: sectorTecnologia.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Técnico Central criado: ${tecnicoCentral.email}`);

  const gestorCentral = await prisma.user.upsert({
    where: { email: 'gestor@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-04', telefone: '1130000004' },
    create: {
      nome: 'Gisela Gestora',
      email: 'gestor@helpdesk.com',
      cpf: '100.000.000-04',
      telefone: '1130000004',
      senhaHash: hashComum,
      role: Role.GESTOR,
      unidadeId: unidadePadrao.id,
      sectorId: sectorTecnologia.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Gestor Central (Tecnologia) criado: ${gestorCentral.email}`);

  // NOVO: Segundo Gestor, de "Manutenção", para exercitar o isolamento por área
  const gestorManutencao = await prisma.user.upsert({
    where: { email: 'gestor2@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-05', telefone: '1130000005' },
    create: {
      nome: 'Marcelo Gestor de Manutenção',
      email: 'gestor2@helpdesk.com',
      cpf: '100.000.000-05',
      telefone: '1130000005',
      senhaHash: hashComum,
      role: Role.GESTOR,
      unidadeId: unidadePadrao.id,
      sectorId: sectorManutencao.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Gestor Central (Manutenção) criado: ${gestorManutencao.email}`);

  // NOVO: Técnico de "Manutenção"
  const tecnicoManutencao = await prisma.user.upsert({
    where: { email: 'tecnico3@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-06', telefone: '1130000006' },
    create: {
      nome: 'Tereza Técnica de Manutenção',
      email: 'tecnico3@helpdesk.com',
      cpf: '100.000.000-06',
      telefone: '1130000006',
      senhaHash: hashComum,
      role: Role.TECNICO,
      unidadeId: unidadePadrao.id,
      sectorId: sectorManutencao.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Técnico Central (Manutenção) criado: ${tecnicoManutencao.email}`);

  const solicitanteSecundario = await prisma.user.upsert({
    where: { email: 'solicitante2@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-07', cargo: 'Médica', telefone: '1130000007' },
    create: {
      nome: 'Silvia Secundária',
      email: 'solicitante2@helpdesk.com',
      cpf: '100.000.000-07',
      telefone: '1130000007',
      cargo: 'Médica',
      senhaHash: hashComum,
      role: Role.SOLICITANTE,
      unidadeId: unidadeSecundaria.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Solicitante Secundário criado: ${solicitanteSecundario.email}`);

  const tecnicoSecundario = await prisma.user.upsert({
    where: { email: 'tecnico2@helpdesk.com' },
    // Backfill: bases de desenvolvimento anteriores a estes campos
    // continuariam com CPF nulo se o update seguisse vazio.
    update: { cpf: '100.000.000-08', telefone: '1130000008' },
    create: {
      nome: 'Túlio Técnico Secundário',
      email: 'tecnico2@helpdesk.com',
      cpf: '100.000.000-08',
      telefone: '1130000008',
      senhaHash: hashComum,
      role: Role.TECNICO,
      unidadeId: unidadeSecundaria.id,
      sectorId: sectorTecnologia.id,
      ativo: true,
      passwordResetRequired: false,
    },
  });
  console.log(`Usuário Técnico Secundário criado: ${tecnicoSecundario.email}`);

  // Limpar tabelas de tickets antes de inserir para evitar duplicatas em re-seed
  await prisma.satisfaction.deleteMany();
  await prisma.ticketHistory.deleteMany();
  await prisma.ticket.deleteMany();

  // Helper para criar histórico
  const createHistory = async (ticketId: number, authorId: number, type: any, content: any) => {
    return prisma.ticketHistory.create({
      data: {
        ticketId,
        authorId,
        type,
        content,
      },
    });
  };

  // Ticket 1: ABERTO
  const t1 = await prisma.ticket.create({
    data: {
      titulo: 'Computador não liga',
      local: 'Recepção',
      descricao: 'Meu computador de trabalho não liga de jeito nenhum, já verifiquei a tomada.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['HARDWARE'],
      urgencia: 'ALTA',
      status: 'ABERTO',
      solicitanteId: solicitanteCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t1.id, solicitanteCentral.id, 'ABERTURA', {
    local: t1.local,
    descricao: t1.descricao,
    problemType: 'HARDWARE',
    urgencia: t1.urgencia,
  });

  // Ticket 2: EM_ANDAMENTO
  const t2 = await prisma.ticket.create({
    data: {
      titulo: 'Erro ao acessar o e-mail corporativo',
      local: 'Sala de Medicação',
      descricao: 'Ao tentar logar, aparece erro 500 na tela do Webmail.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['EMAIL'],
      urgencia: 'MEDIA',
      status: 'EM_ANDAMENTO',
      solicitanteId: solicitanteCentral.id,
      tecnicoId: tecnicoCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t2.id, solicitanteCentral.id, 'ABERTURA', {
    local: t2.local,
    descricao: t2.descricao,
    problemType: 'EMAIL',
    urgencia: t2.urgencia,
  });
  await createHistory(t2.id, tecnicoCentral.id, 'ATRIBUICAO', {
    tecnicoId: tecnicoCentral.id,
    tecnicoNome: tecnicoCentral.nome,
  });
  await createHistory(t2.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'ABERTO',
    to: 'EM_ANDAMENTO',
  });

  // Ticket 3: AGUARDANDO ("Pendente" na interface)
  // A Razão da Pendência vive em dois lugares de propósito: na coluna, que responde "por
  // que está parado agora" e alimenta as sugestões do campo, e no histórico, que é a
  // trilha de auditoria. O seed grava os dois com o mesmo texto.
  const RAZAO_PENDENCIA_T3 = 'Aguardando entrega do toner pelo almoxarifado';
  const t3 = await prisma.ticket.create({
    data: {
      titulo: 'Impressora sem toner',
      local: 'Recepção',
      descricao: 'A impressora da recepção está com aviso de toner vazio.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['IMPRESSORA'],
      urgencia: 'BAIXA',
      status: 'AGUARDANDO',
      pendenciaMotivo: RAZAO_PENDENCIA_T3,
      solicitanteId: solicitanteCentral.id,
      tecnicoId: tecnicoCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t3.id, solicitanteCentral.id, 'ABERTURA', {
    local: t3.local,
    descricao: t3.descricao,
    problemType: 'IMPRESSORA',
    urgencia: t3.urgencia,
  });
  await createHistory(t3.id, tecnicoCentral.id, 'ATRIBUICAO', {
    tecnicoId: tecnicoCentral.id,
    tecnicoNome: tecnicoCentral.nome,
  });
  await createHistory(t3.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'ABERTO',
    to: 'EM_ANDAMENTO',
  });
  await createHistory(t3.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'EM_ANDAMENTO',
    to: 'AGUARDANDO',
    mensagem: RAZAO_PENDENCIA_T3,
  });

  // Ticket 4: RESOLVIDO
  const t4 = await prisma.ticket.create({
    data: {
      titulo: 'Rede Wi-Fi caindo frequentemente',
      local: 'Sala de Reuniões',
      descricao: 'A rede wifi cai a cada 10 minutos na sala de reuniões.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['REDE_INTERNET'],
      urgencia: 'CRITICA',
      status: 'RESOLVIDO',
      solicitanteId: solicitanteCentral.id,
      tecnicoId: tecnicoCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t4.id, solicitanteCentral.id, 'ABERTURA', {
    local: t4.local,
    descricao: t4.descricao,
    problemType: 'REDE_INTERNET',
    urgencia: t4.urgencia,
  });
  await createHistory(t4.id, tecnicoCentral.id, 'ATRIBUICAO', {
    tecnicoId: tecnicoCentral.id,
    tecnicoNome: tecnicoCentral.nome,
  });
  await createHistory(t4.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'ABERTO',
    to: 'EM_ANDAMENTO',
  });
  await createHistory(t4.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'EM_ANDAMENTO',
    to: 'RESOLVIDO',
    solucao: 'Substituído o roteador da sala de reuniões que estava superaquecendo.',
  });

  // Ticket 5: FECHADO com avaliação (satisfação)
  const t5 = await prisma.ticket.create({
    data: {
      titulo: 'Instalação de software de videoconferência',
      local: 'Auditório',
      descricao: 'Preciso que instalem o Teams para uma reunião à tarde.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['SOFTWARE'],
      urgencia: 'MEDIA',
      status: 'FECHADO',
      solicitanteId: solicitanteCentral.id,
      tecnicoId: tecnicoCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t5.id, solicitanteCentral.id, 'ABERTURA', {
    local: t5.local,
    descricao: t5.descricao,
    problemType: 'SOFTWARE',
    urgencia: t5.urgencia,
  });
  await createHistory(t5.id, tecnicoCentral.id, 'ATRIBUICAO', {
    tecnicoId: tecnicoCentral.id,
    tecnicoNome: tecnicoCentral.nome,
  });
  await createHistory(t5.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'ABERTO',
    to: 'EM_ANDAMENTO',
  });
  await createHistory(t5.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'EM_ANDAMENTO',
    to: 'RESOLVIDO',
    solucao: 'Instalado o aplicativo e testada a câmera e áudio.',
  });
  await createHistory(t5.id, solicitanteCentral.id, 'FECHAMENTO', {
    motivo: 'Atendimento rápido e eficiente.',
  });
  await prisma.satisfaction.create({
    data: {
      ticketId: t5.id,
      nota: 5,
    },
  });

  // Ticket 6: FECHADO administrativamente
  const t6 = await prisma.ticket.create({
    data: {
      titulo: 'Troca de teclado com defeito',
      local: 'Copa do 2º andar', // "Outro": fica fora do cadastro
      descricao: 'A tecla espaço não funciona.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['HARDWARE'],
      urgencia: 'BAIXA',
      status: 'FECHADO',
      solicitanteId: solicitanteCentral.id,
      tecnicoId: tecnicoCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t6.id, solicitanteCentral.id, 'ABERTURA', {
    local: t6.local,
    descricao: t6.descricao,
    problemType: 'HARDWARE',
    urgencia: t6.urgencia,
  });
  await createHistory(t6.id, tecnicoCentral.id, 'ATRIBUICAO', {
    tecnicoId: tecnicoCentral.id,
    tecnicoNome: tecnicoCentral.nome,
  });
  await createHistory(t6.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'ABERTO',
    to: 'EM_ANDAMENTO',
  });
  await createHistory(t6.id, tecnicoCentral.id, 'MUDANCA_STATUS', {
    from: 'EM_ANDAMENTO',
    to: 'RESOLVIDO',
    solucao: 'Troca do teclado por um novo modelo padrão USB.',
  });
  await createHistory(t6.id, gestorCentral.id, 'FECHAMENTO', {
    adminClose: true,
    motivo: 'Fechamento administrativo devido à falta de retorno do solicitante após 3 dias.',
  });

  // Ticket 7: Isolamento (Unidade Secundária)
  const t7 = await prisma.ticket.create({
    data: {
      titulo: 'Sistema interno indisponível',
      local: 'Almoxarifado',
      descricao: 'Não consigo abrir a tela de faturamento da minha unidade.',
      sectorId: sectorTecnologia.id,
      problemTypeId: createdProblemTypes['SISTEMA_INTERNO'],
      urgencia: 'CRITICA',
      status: 'ABERTO',
      solicitanteId: solicitanteSecundario.id,
      unidadeId: unidadeSecundaria.id,
    },
  });
  await createHistory(t7.id, solicitanteSecundario.id, 'ABERTURA', {
    local: t7.local,
    descricao: t7.descricao,
    problemType: 'SISTEMA_INTERNO',
    urgencia: t7.urgencia,
  });

  // Ticket 8: Manutenção — ABERTO (isolamento por área dentro da mesma Unidade)
  const t8 = await prisma.ticket.create({
    data: {
      titulo: 'Torneira do banheiro vazando',
      local: 'Banheiro Térreo',
      descricao: 'A torneira do banheiro do 2º andar está vazando constantemente.',
      sectorId: sectorManutencao.id,
      problemTypeId: createdProblemTypesManutencao['HIDRAULICA'],
      urgencia: 'MEDIA',
      status: 'ABERTO',
      solicitanteId: solicitanteCentral.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t8.id, solicitanteCentral.id, 'ABERTURA', {
    local: t8.local,
    descricao: t8.descricao,
    problemType: 'HIDRAULICA',
    urgencia: t8.urgencia,
  });

  // Ticket 9: Manutenção — EM_ANDAMENTO
  const t9 = await prisma.ticket.create({
    data: {
      titulo: 'Tomada elétrica com mau contato',
      // sem `local`: simula um chamado anterior ao campo, para exercitar o traço
      //                nas colunas "Local" da listagem, dos cards e do PDF
      descricao: 'A tomada da sala de reuniões está com mau contato e falha ao carregar notebooks.',
      sectorId: sectorManutencao.id,
      problemTypeId: createdProblemTypesManutencao['ELETRICA'],
      urgencia: 'ALTA',
      status: 'EM_ANDAMENTO',
      solicitanteId: solicitanteCentral.id,
      tecnicoId: tecnicoManutencao.id,
      unidadeId: unidadePadrao.id,
    },
  });
  await createHistory(t9.id, solicitanteCentral.id, 'ABERTURA', {
    local: t9.local,
    descricao: t9.descricao,
    problemType: 'ELETRICA',
    urgencia: t9.urgencia,
  });
  await createHistory(t9.id, tecnicoManutencao.id, 'ATRIBUICAO', {
    tecnicoId: tecnicoManutencao.id,
    tecnicoNome: tecnicoManutencao.nome,
  });
  await createHistory(t9.id, tecnicoManutencao.id, 'MUDANCA_STATUS', {
    from: 'ABERTO',
    to: 'EM_ANDAMENTO',
  });

  // Cadastro de Locais (MEL-08): mesma carga da migração — um Local por Unidade e texto — e o
  // vínculo dos chamados. Também há um chamado "Outro", para exercitar a tela Locais.
  const comLocal = await prisma.ticket.findMany({ where: { local: { not: null } }, orderBy: { id: 'asc' } });
  for (const t of comLocal) {
    if (t.id === t6.id) continue;
    const local =
      (await prisma.local.findFirst({ where: { unidadeId: t.unidadeId, nome: t.local! } })) ??
      (await prisma.local.create({ data: { unidadeId: t.unidadeId, nome: t.local! } }));
    await prisma.ticket.update({ where: { id: t.id }, data: { localId: local.id } });
  }

  console.log('Seeding concluído com sucesso!');
}

main()
  .catch((e) => {
    console.error('Erro durante o seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
