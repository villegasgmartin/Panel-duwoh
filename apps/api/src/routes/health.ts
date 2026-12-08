import type { FastifyInstance } from 'fastify';

export function healthRoutes(app: FastifyInstance, ping: () => Promise<void>): void {
  app.get('/health', async (request, reply) => {
    try {
      await ping();
      return { status: 'ok', db: 'ok' };
    } catch (err) {
      request.log.error({ err }, 'health: la base no responde');
      return reply.code(503).send({ status: 'error', db: 'error' });
    }
  });
}
