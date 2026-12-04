import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Inlines compiled CSS and IIFE JavaScript directly into `dist/index.html`
 * so the built artifact opens cleanly via `file://` double-click with zero
 * CORS issues and zero external runtime network requests.
 */
function standaloneSingleFile(): Plugin {
  return {
    name: 'kjw-labs-design-standalone-singlefile',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlEntry = bundle['index.html'];
      if (!htmlEntry || htmlEntry.type !== 'asset' || typeof htmlEntry.source !== 'string') {
        return;
      }

      let html = htmlEntry.source;
      const toDelete: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName === 'index.html') continue;

        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const cssText = typeof item.source === 'string' ? item.source : '';
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(`<link[^>]+href=["'](?:\\.?\\/)?${escaped}["'][^>]*>`, 'i');
          html = html.replace(linkRe, '');
          html = html.replace('</head>', () => `<style>\n${cssText}\n</style>\n</head>`);
          toDelete.push(fileName);
        } else if (item.type === 'chunk' && item.isEntry) {
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(
            `<script[^>]+src=["'](?:\\.?\\/)?${escaped}["'][^>]*><\\/script>`,
            'i'
          );
          html = html.replace(scriptRe, '');
          const safeCode = item.code.replace(/<\/script>/gi, '<\\/script>');
          html = html.replace('</body>', () => `<script>\n${safeCode}\n</script>\n</body>`);
          toDelete.push(fileName);
        }
      }

      html = html.replace(/<link[^>]+rel=["']modulepreload["'][^>]*>\s*/gi, '');
      htmlEntry.source = html;

      for (const fileName of toDelete) {
        delete bundle[fileName];
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), standaloneSingleFile()],
  server: {
    host: '127.0.0.1',
    port: 5180,
  },
  preview: {
    host: '127.0.0.1',
    port: 4180,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
});
