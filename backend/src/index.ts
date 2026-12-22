import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { ANEXO_MAX_BYTES, ANEXO_MAX_POR_ENVIO } from '@helpdesk/shared';
import { DEV_ANEXOS_PREFIXO } from './lib/storage.js';
import { authRoutes } from './routes/auth.js';
import { unidadeRoutes } from './routes/unidades.js';
import { usuarioRoutes } from './routes/usuarios.js';
import { ticketRoutes } from './routes/tickets.js';
import { notificationRoutes } from './routes/notifications.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { reportsRoutes } from './routes/reports.js';
import { sectorRoutes } from './routes/sectors.js';
import { locaisRoutes } from './routes/locais.js';
import { problemTypeRoutes } from './routes/problem-types.js';
import { telemetriaRoutes } from './routes/telemetria.js';

const fastify = Fastify({ logger: true });

// Plugin de upload multipart: até 10 arquivos de 5 MB por requisição (limites no shared).
fastify.register(multipart, {
  limits: {
    fileSize: ANEXO_MAX_BYTES,
    files: ANEXO_MAX_POR_ENVIO,
  },
});

// Desenvolvimento sem GCS: serve os anexos gravados na pasta ANEXOS_DIR_LOCAL (ver lib/storage.ts).
// Nunca é registrada quando há bucket configurado.
if (!process.env.GCS_BUCKET_NAME && process.env.ANEXOS_DIR_LOCAL) {
  const base = path.resolve(process.env.ANEXOS_DIR_LOCAL);
  const tipos: Record<string, string> = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf',
  };
  fastify.get(`${DEV_ANEXOS_PREFIXO}*`, async (request, reply) => {
    const relativo = decodeURIComponent((request.params as { '*': string })['*']);
    const arquivo = path.resolve(base, relativo);
    if (!arquivo.startsWith(base + path.sep)) return reply.status(404).send();
    try {
      const conteudo = await readFile(arquivo);
      return reply.type(tipos[path.extname(arquivo).toLowerCase()] ?? 'application/octet-stream').send(conteudo);
    } catch {
      return reply.status(404).send();
    }
  });
}


// CORS Hook
fastify.addHook('onRequest', async (request, reply) => {
  reply.header('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (request.method === 'OPTIONS') {
    return reply.status(204).send();
  }
});

// Health check
fastify.get('/api/health', async () => {
  return { status: 'ok' };
});

// Register routes
fastify.register(authRoutes);
fastify.register(unidadeRoutes);
fastify.register(usuarioRoutes);
fastify.register(ticketRoutes);
fastify.register(notificationRoutes);
fastify.register(dashboardRoutes);
fastify.register(reportsRoutes);
fastify.register(sectorRoutes);
fastify.register(problemTypeRoutes);
fastify.register(locaisRoutes);
fastify.register(telemetriaRoutes);

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3001;
    const host = process.env.HOST || '0.0.0.0';
    await fastify.listen({ port, host });
    console.log(`Backend escutando na porta ${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
