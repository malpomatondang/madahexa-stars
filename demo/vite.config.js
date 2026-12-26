// Menghasilkan satu file HTML: npm run demo:build -> demo/dist/index.html
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const satuFile = {
  name: 'satu-file', enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    for (const [name, f] of Object.entries(bundle)) {
      if (f.type === 'chunk') {
        const code = f.code.replaceAll('</script', '<\\/script');
        html.source = html.source.replace(/<script type="module"[^>]*src=[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${code}</script></body>`);
      } else if (name.endsWith('.css')) html.source = html.source.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${f.source}</style>`);
      else continue;
      delete bundle[name];
    }
  }
};
export default defineConfig({
  root: at('.'), configFile: false, publicDir: false,
  plugins: [svelte({ configFile: false }), satuFile],
  resolve: { alias: [{ find: '$lib/backend.js', replacement: at('./backend.js') }, { find: '$lib', replacement: at('../src/lib') }] },
  build: { outDir: at('./dist'), emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false }
});
