import {defineConfig} from 'vite';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  define: {__HOOKLINE_VERSION__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 12) || 'dev')},
  root: 'client',
  publicDir: 'public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      // dev-ui.html is a dev-only page (docs/plan/UI.md#hud) that renders the shared parts on
      // their own, for comparison against docs/plan/design/screens.jpg; it ships in dist so
      // scripts/tests can reach it through the real server, but no in-game link points to it.
      input: {main: resolve(__dirname, 'client/index.html'), devUi: resolve(__dirname, 'client/dev-ui.html')},
      output: {
        manualChunks(id) {
          if (id.includes('/shared/physics.js') || id.includes('/node_modules/@dimforge/rapier3d-compat/')) return 'physics';
        }
      }
    }
  },
  esbuild: {
    target: 'esnext'
  },
  optimizeDeps: {
    esbuildOptions: {target: 'esnext'}
  },
  server: {
    port: 5173
  }
});
