import type { ApiError } from '@duwoh/shared';
import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from '../lib/errors.js';

const body = (code: string, message: string): ApiError => ({ error: { code, message } });

/** Toda respuesta de error sale con forma { error: { code, message } }. */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setNotFoundHandler((_request, reply) => {
    void reply.code(404).send(body('NOT_FOUND', 'Ruta no encontrada.'));
  });

  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send(body(error.code, error.message));
    }
    if ('validation' in error && error.validation) {
      return reply.code(400).send(body('VALIDATION_ERROR', error.message));
    }
    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return reply.code(status).send(body('BAD_REQUEST', error.message));
    }
    request.log.error({ err: error }, 'error no previsto');
    return reply.code(500).send(body('INTERNAL_ERROR', 'Ocurrió un error inesperado.'));
  });
}
