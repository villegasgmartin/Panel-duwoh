import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { conditions: ['@duwoh/source', ...defaultServerConditions] },
  ssr: { resolve: { conditions: ['@duwoh/source', ...defaultServerConditions] } },
  test: {
    environment: 'node',
    globalSetup: ['./test/global-setup.ts'],
    // Los tests comparten la base de tests: un archivo a la vez.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
