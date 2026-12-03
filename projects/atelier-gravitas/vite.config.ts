import { defineConfig, Plugin } from 'vite';

/**
 * Inlines compiled CSS & IIFE JavaScript bundle directly into `dist/index.html`
 * so the built output can be opened directly via `file://` with zero ES-module CORS errors
 * and zero external asset dependencies.
 */
function standaloneSingleFile(): Plugin {
  return {
    name: 'atelier-gravitas-standalone-singlefile',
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
          const linkRe = new RegExp(
            `<link[^>]+href=["'](?:\\.?\\/)?${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`,
            'i'
          );
          html = html.replace(linkRe, '');
          html = html.replace('</head>', () => `<style>\n${cssText}\n</style>\n</head>`);
          toDelete.push(fileName);
        } else if (item.type === 'chunk' && item.isEntry) {
          const scriptRe = new RegExp(
            `<script[^>]+src=["'](?:\\.?\\/)?${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*><\\/script>`,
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

      for (const f of toDelete) {
        delete bundle[f];
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [standaloneSingleFile()],
  server: {
    host: '127.0.0.1',
    port: 5175,
  },
  preview: {
    host: '127.0.0.1',
    port: 4175,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
});
