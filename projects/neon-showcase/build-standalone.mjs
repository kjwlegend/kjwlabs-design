import { build } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ENTRIES = ['index.html', 'depth.html', 'final.html'];

/**
 * Inlines the compiled CSS & IIFE JavaScript bundle directly into each HTML entry
 * so every built page can be opened directly via `file://` (double-click in Finder/Explorer)
 * with zero ES-module CORS errors, while also working seamlessly on any static HTTP host.
 */
function standaloneSingleFile(entryFile) {
  return {
    name: `neon-standalone-singlefile-${entryFile}`,
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlEntry = bundle[entryFile];
      if (!htmlEntry || htmlEntry.type !== 'asset' || typeof htmlEntry.source !== 'string') {
        return;
      }

      let html = htmlEntry.source;
      const toDelete = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName === entryFile) continue;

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

for (let i = 0; i < ENTRIES.length; i++) {
  const entry = ENTRIES[i];
  await build({
    root: __dirname,
    configFile: false,
    base: './',
    plugins: [standaloneSingleFile(entry)],
    build: {
      outDir: 'dist',
      emptyOutDir: i === 0,
      target: 'es2022',
      minify: 'esbuild',
      sourcemap: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        input: resolve(__dirname, entry),
        output: {
          format: 'iife',
          inlineDynamicImports: true,
        },
      },
    },
  });
}
