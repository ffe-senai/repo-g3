/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';

// Módulo remoto do Grupo 3 (Cobot UR) · porta 8082.
// Um build só (npm run build na raiz → dist/ na raiz do repositório, contrato do CI do estacao-smart):
//  - remoteEntry.js → Module Federation: o App Shell carrega pela variável G3_ENTRY;
//  - index.html     → módulo isolado (desenvolvimento, testes e demonstração);
//  - robo-spa.js    → ciclo de vida Single-SPA legado (tools/app-shell-teste).
export default defineConfig(({ mode }) => ({
  base: './', // imagens e assets carregam do domínio do módulo
  plugins: [
    react(),
    // O Vitest roda em modo "test": sem federation nos testes
    ...(mode === 'test'
      ? []
      : [
          federation({
            name: 'smart40', // nome que o App Shell procura em todos os módulos
            filename: 'remoteEntry.js',
            exposes: { '.': './src/ModuleBridge.tsx' }, // expose padrão que o App Shell carrega
            dts: false,
            // sem "shared": o módulo roda com o próprio React, isolado pelo bridge
          }),
        ]),
  ],
  server: { port: 8082, strictPort: true, host: true, cors: true },
  preview: { port: 8082, strictPort: true, host: true, cors: true },
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false, // nenhum source map público (Runbook Sprint 1, seção 8)
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: { index: 'index.html', spa: 'src/spa.tsx' },
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: (c) => (c.name === 'spa' ? 'robo-spa.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
}));
