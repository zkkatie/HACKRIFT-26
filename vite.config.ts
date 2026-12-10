import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// HTTPS=1 npm run dev  -> self-signed https so a 2nd laptop on the LAN can use its webcam.
const https = process.env.HTTPS === '1';
const signalPort = process.env.SIGNAL_PORT ?? '8787';
const searchPort = process.env.SEARCH_PORT ?? '8788';

export default defineConfig({
  plugins: [react(), ...(https ? [basicSsl()] : [])],
  // Prepared up front: otherwise the first "Say it instead" tap makes the dev server reload the page.
  optimizeDeps: { include: ['@huggingface/transformers'] },
  server: {
    port: 5173,
    // Same-origin signalling: the browser connects to /signal, Vite forwards to the Node server.
    proxy: {
      '/signal': { target: `ws://localhost:${signalPort}`, ws: true },
      // Trusted search + AI judges for the help chat (server/search.js). Keys stay on the server.
      '/api': { target: `http://localhost:${searchPort}` },
    },
  },
});
