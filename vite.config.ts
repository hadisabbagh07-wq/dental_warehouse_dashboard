import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { msw } from 'msw/vite';
import { defineConfig, loadEnv, type PluginOption } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const useFakeData = env.VITE_USE_FAKE_DATA === 'true';

  if (mode === 'production' && (useFakeData || env.VITE_ENABLE_GALLERY === 'true')) {
    throw new Error('Production builds must not enable fake data or the gallery.');
  }

  const plugins: PluginOption[] = [react(), tailwindcss()];
  // Serves (dev) or emits (fake-data builds) mockServiceWorker.js. Never added in production.
  if (useFakeData) plugins.push(msw({ mode: 'worker-only' }));

  return {
    plugins,
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      target: ['chrome114', 'edge114', 'firefox135', 'safari18.4'],
      // Maps are built for debugging but not linked from the bundle, and the deploy doesn't upload them.
      sourcemap: 'hidden',
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
  };
});
