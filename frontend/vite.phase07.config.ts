import { defineConfig, mergeConfig } from 'vite';
import main from './vite.config';

const api = 'http://127.0.0.1:4317';
const proxy = { '/api': api, '/socket.io': { target: api, ws: true } };
export default defineConfig(
  mergeConfig(main, { server: { proxy }, preview: { proxy } }),
);
