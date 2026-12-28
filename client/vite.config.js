import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = process.env.API_URL ?? 'http://localhost:5050';
export default defineConfig({
  plugins: [react()],
  // host: true makes the dev site reachable from a phone on the same Wi-Fi
  server: { host: true, port: 5173, strictPort: true, proxy: { '/api': api, '/uploads': api } },
  build: { chunkSizeWarningLimit: 1100 },
});
