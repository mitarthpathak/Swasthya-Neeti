import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Writes /sw.js listing the built files, so first aid opens without internet. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      // Fonts are saved when first used; the simple version never needs them.
      const files = Object.keys(bundle)
        .filter((file) => /\.(js|css)$/.test(file))
        .map((file) => `/${file}`)
        .sort();
      const list = ['/', '/manifest.webmanifest', '/icon-192.png', '/run-neeti-mark-small.png', ...files];
      const template = readFileSync(new URL('./scripts/sw-template.js', import.meta.url), 'utf8');
      const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
      const version = createHash('sha256')
        .update(template + html + list.join())
        .digest('hex')
        .slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(list)),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  // The API checks that requests come from its own address, so keep the original Host header.
  const proxy = { '/api': { target: env.API_PROXY_TARGET || 'http://127.0.0.1:3001', changeOrigin: false } };
  return {
    plugins: [react(), serviceWorker()],
    // Inlined files would be data: links, which the security policy in vercel.json blocks.
    build: { target: 'es2022', assetsInlineLimit: 0 },
    server: { proxy, hmr: process.env.DISABLE_HMR !== 'true' },
    preview: { proxy },
  };
});
