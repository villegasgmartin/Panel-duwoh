/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // '@duwoh/source': los paquetes del monorepo se consumen desde su código TS, sin build previo.
  resolve: { conditions: ['@duwoh/source', ...defaultClientConditions] },
  // Un único .env en la raíz del monorepo. Solo las variables VITE_* llegan al navegador.
  envDir: '../..',
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Los tests no dependen del .env local.
    env: { VITE_API_URL: 'http://api.test' },
    testTimeout: 15_000,
  },
});
