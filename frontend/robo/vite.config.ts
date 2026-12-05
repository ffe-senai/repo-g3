/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Módulo remoto do Grupo 3 · porta 8082 (Sprint 2 e checklist da Sprint 3).
// O build gera dois pontos de entrada:
//  - index.html   → módulo isolado (desenvolvimento, testes e demonstração);
//  - robo-spa.js  → ciclo de vida Single-SPA (bootstrap/mount/unmount) que o
//                   App Shell do Grupo 1 registra no Import Map.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 8082, strictPort: true, host: true },
  preview: { port: 8082, strictPort: true, host: true },
  build: {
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
});
