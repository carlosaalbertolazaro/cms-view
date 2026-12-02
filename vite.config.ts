import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const apiProxy = {
  '/api': {
    target: 'http://localhost:8080',
    changeOrigin: true,
    ws: true,
  },
};

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        app: resolve(projectRoot, 'index.html'),
        admin: resolve(projectRoot, 'admin.html'),
        portfolio: resolve(projectRoot, 'mi_portafolio.html'),
        publicacion: resolve(projectRoot, 'publicacion.html'),
        legacy: resolve(projectRoot, 'legacy/index.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: apiProxy,
  },
  preview: {
    port: 4173,
    proxy: apiProxy,
  },
});
