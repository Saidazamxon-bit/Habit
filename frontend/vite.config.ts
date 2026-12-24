import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/** Fills dist/sw.js with the list of built files, so the whole app shell works offline. */
function serviceWorker(): Plugin {
  return {
    name: 'habit-service-worker',
    apply: 'build',
    closeBundle() {
      const dist = join(import.meta.dirname, 'dist');
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
      const files = walk(dist).filter((f) => !/(sw\.js|\.htaccess|\.map)$/.test(f));
      const hash = createHash('sha256');
      files.sort().forEach((f) => hash.update(f).update(readFileSync(f)));
      const urls = files.map((f) => '/' + relative(dist, f).replaceAll('\\', '/')).map((u) => (u === '/index.html' ? '/' : u));
      const template = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8');
      writeFileSync(
        join(dist, 'sw.js'),
        template.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('[/* __ASSETS__ */]', JSON.stringify(urls)),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  build: { target: 'es2022' },
  server: { proxy: { '/api': process.env.API_PROXY ?? 'http://127.0.0.1:8000' } },
});
