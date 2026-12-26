import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

/**
 * Self-contained single-file offline bundle configuration.
 * @invariants Output is a single `dist-offline/index.html` runnable directly from disk
 *             with network disabled. AudioEngine automatically uses inline/synth fallbacks.
 */
export default defineConfig({
  plugins: [viteSingleFile()],
  resolve: {
    alias: {
      '@': resolve(projectRoot, 'src'),
    },
  },
  build: {
    outDir: 'dist-offline',
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  define: {
    __BUILD_TARGET__: JSON.stringify('offline'),
  },
});
