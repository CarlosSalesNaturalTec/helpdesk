import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { authRoutes } from './routes/auth.js';
import { unidadeRoutes } from './routes/unidades.js';
import { usuarioRoutes } from './routes/usuarios.js';
import { ticketRoutes } from './routes/tickets.js';
import { notificationRoutes } from './routes/notifications.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { reportsRoutes } from './routes/reports.js';
import { sectorRoutes } from './routes/sectors.js';
import { problemTypeRoutes } from './routes/problem-types.js';
import { telemetriaRoutes } from './routes/telemetria.js';

const fastify = Fastify({ logger: true });

// Plugin de upload multipart (limite de 5 MB por arquivo)
fastify.register(multipart, {
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
});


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
