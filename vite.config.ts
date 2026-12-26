import { readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'esbuild';
import { defineConfig, type Plugin } from 'vite';
import { offlineEditor } from './build/offline.ts';

function widget(): Plugin {
  const files = ['tip-ts.js', 'tipcard.js'];
  const licenses = (paths: string[]) => paths.map((p) => readFileSync(p, 'utf8')).join('\n\n');
  const notices = licenses([
    'src/vendor/QR-LICENSE.txt',
    'src/vendor/coins-NOTICE.txt',
    'src/vendor/DM-Sans-LICENSE.txt',
    'src/vendor/Type-LICENSE.txt',
  ]);
  const editorNotices = [
    licenses([
      'node_modules/svelte/LICENSE.md',
      'node_modules/@lucide/svelte/LICENSE',
      'node_modules/fflate/LICENSE',
    ]),
    'jsQR · https://github.com/cozmo/jsQR',
    readFileSync('node_modules/jsqr/LICENSE', 'utf8'),
  ].join('\n\n');
  async function bundle() {
    const result = await build({
      entryPoints: ['src/widget/entry.ts'],
      bundle: true,
      write: false,
      format: 'iife',
      target: 'es2022',
      minify: true,
      legalComments: 'none',
      loader: { '.css': 'text', '.svg': 'text' },
      plugins: [
        {
          name: 'portable',
          setup(ctx) {
            ctx.onLoad({ filter: /[\\/]catalog\.ts$/ }, () => ({ contents: 'export const COINS = assets' }));
            ctx.onResolve({ filter: /\?raw$/ }, (args) =>
              ctx.resolve(args.path.slice(0, -4), { resolveDir: args.resolveDir, kind: args.kind }),
            );
          },
        },
      ],
    });
    return `function installTipTS(assets){\n/*!\n${notices.replaceAll('*/', '* /')}\n*/\nif(customElements.get('tip-ts'))return;\n${result.outputFiles[0].text}\n}`;
  }
  async function complete() {
    const catalog = await build({
      entryPoints: ['src/data/catalog.ts'],
      bundle: true,
      format: 'iife',
      globalName: 'data',
      minify: true,
      write: false,
    });
    return `(()=>{${catalog.outputFiles[0].text}(${await bundle()})(data.COINS)})();`;
  }
  return {
    name: 'tip-ts-widget',
    resolveId(id) {
      if (id === 'virtual:widget') return '\0virtual:widget';
    },
    async load(id) {
      if (id === '\0virtual:widget') return 'export default ' + JSON.stringify(await bundle());
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!files.includes(req.url?.slice(1) ?? '')) return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end(await complete());
      });
    },
    async generateBundle() {
      const source = await complete();
      this.emitFile({ type: 'asset', fileName: 'NOTICES.txt', source: notices + '\n\n' + editorNotices });
      for (const fileName of files) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}
export default defineConfig({
  base: './',
  build: {
    modulePreload: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'catalog', test: /src[\\/]data[\\/]catalog/ },
            { name: 'typefaces', test: /src[\\/]data[\\/]fonts/ },
          ],
        },
      },
    },
  },
  plugins: [svelte(), widget(), offlineEditor()],
});
