import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// `@duwoh/source`: usar el TS de packages/* sin compilar (en un checkout limpio, como la CI, no
// hay dist/). `__vitest__` es el entorno donde Vitest corre el globalSetup: necesita la misma
// condición que los tests.
const resolve = { conditions: ['@duwoh/source', ...defaultServerConditions] };

export default defineConfig({
  resolve,
  ssr: { resolve },
  environments: { __vitest__: { resolve } },
  test: {
    environment: 'node',
    globalSetup: ['./test/global-setup.ts'],
    // Los tests comparten la base de tests: un archivo a la vez.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
