import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const localApi = 'http://127.0.0.1:4316';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': localApi, '/socket.io': { target: localApi, ws: true } },
  },
  preview: {
    proxy: { '/api': localApi, '/socket.io': { target: localApi, ws: true } },
  },
});
