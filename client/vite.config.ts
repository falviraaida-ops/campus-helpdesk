import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: request /api diteruskan ke backend lewat proxy Vite sehingga browser
// tidak melakukan request lintas-origin (bebas masalah host localhost/127.0.0.1).
const API_PROXY_TARGET = 'http://127.0.0.1:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
    },
  },
});
