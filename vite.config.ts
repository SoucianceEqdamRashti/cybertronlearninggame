import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const releaseCheck = readFileSync(new URL('./tools/check-release.js', import.meta.url), 'utf8');
const worker = readFileSync(new URL('./tools/offline-worker.js', import.meta.url), 'utf8');

export default defineConfig({
  base: './',
  plugins: [{
    name: 'offline-release',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const fingerprint = createHash('sha256').update(html).update(worker).update(releaseCheck).digest('hex').slice(0, 20);
        return [
          { tag: 'meta', attrs: { name: 'cybertron-release', content: fingerprint }, injectTo: 'head' },
          { tag: 'script', attrs: { type: 'module', async: true }, children: releaseCheck, injectTo: 'head' },
        ];
      },
    },
    generateBundle(_options, bundle) {
      const assets = [...new Set(['index.html', ...Object.keys(bundle)])].sort();
      const release = createHash('sha256');
      release.update(worker);
      release.update(releaseCheck);
      release.update(readFileSync(new URL('./index.html', import.meta.url)));
      for (const asset of assets) {
        const output = bundle[asset];
        release.update(asset);
        if (output) release.update(output.type === 'asset' ? output.source : output.code);
      }
      const source = `const RELEASE = ${JSON.stringify(release.digest('hex').slice(0, 20))};\nconst ASSETS = ${JSON.stringify(assets)};\n${worker}`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  }],
});
