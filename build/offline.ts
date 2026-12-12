import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import type { Plugin } from 'vite';

// Rebundle Vite's output as one local file. All imports, including the
// downloadable widget, must resolve without a server or a network connection.
export function offlineEditor(): Plugin {
  return {
    name: 'tip-ts-offline',
    apply: 'build',
    enforce: 'post',
    async writeBundle(options, bundle) {
      const dir = options.dir ?? 'dist';
      const entry = Object.values(bundle).find((x) => x.type === 'chunk' && x.isEntry);
      if (!entry) throw Error('Missing editor entry');
      const result = await build({
        entryPoints: [resolve(dir, entry.fileName)],
        format: 'esm',
        bundle: true,
        write: false,
        minify: true,
        target: 'es2022',
      });
      const styles = Object.values(bundle)
        .flatMap((x) => (x.type === 'asset' && x.fileName.endsWith('.css') ? [x.source] : []))
        .join('\n');
      const notices = readFileSync(resolve(dir, 'NOTICES.txt'), 'utf8').replaceAll('--', '- -');
      const html = readFileSync(resolve(dir, 'index.html'), 'utf8')
        .replace(/<link rel="(?:modulepreload|stylesheet)"[^>]*>/g, '')
        .replace(
          /<script type="module"[^>]*><\/script>/,
          () =>
            `<style>${styles}</style><script type="module">${result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`,
        );
      writeFileSync(resolve(dir, 'offline.html'), html + '\n<!--' + notices + '-->');
    },
  };
}
