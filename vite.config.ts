import { defineConfig } from 'vite';
import { resolve } from 'node:path';

/**
 * Standard multi-file web bundle configuration for Firebase Hosting / static servers.
 * @invariants Output goes to `dist/`, keeping assets separate for optimal HTTP caching.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  define: {
    __BUILD_TARGET__: JSON.stringify('web'),
  },
});
