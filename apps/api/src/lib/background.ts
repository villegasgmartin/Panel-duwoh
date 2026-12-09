/**
 * Trabajo que sigue después de responder (por ejemplo, crear el token de recupero y mandar el
 * email), para que el tiempo de respuesta no dependa de él. `idle()` espera a que termine todo:
 * lo usa el cierre ordenado del servidor y los tests.
 */
export interface BackgroundTasks {
  run(task: () => Promise<void>, onError: (error: unknown) => void): void;
  idle(): Promise<void>;
}

declare module 'fastify' {
  interface FastifyInstance {
    background: BackgroundTasks;
  }
}

export function createBackgroundTasks(): BackgroundTasks {
  const pending = new Set<Promise<void>>();
  return {
    run(task, onError) {
      const promise = Promise.resolve()
        .then(task)
        .catch(onError)
        .finally(() => pending.delete(promise));
      pending.add(promise);
    },
    async idle() {
      while (pending.size > 0) await Promise.allSettled([...pending]);
    },
  };
}
