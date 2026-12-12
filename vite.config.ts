import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'offline-release',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const assets = [...new Set(['index.html', ...Object.keys(bundle)])].sort();
      const worker = readFileSync(new URL('./tools/offline-worker.js', import.meta.url), 'utf8');
      const release = createHash('sha256');
      release.update(worker);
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
