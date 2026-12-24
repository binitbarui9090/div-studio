import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;
const pages = [
  'index',
  'work',
  'studio',
  'contact',
  // Every page in projects/ is built, so a new project only needs its file.
  ...readdirSync(resolve(root, 'projects'))
    .filter((file) => file.endsWith('.html'))
    .map((file) => `projects/${file.replace('.html', '')}`),
];

/** Replaces `<!-- include: name -->` with partials/name.html, at any depth. */
function htmlPartials() {
  const include = /<!--\s*include:\s*([\w-]+)\s*-->/g;
  const expand = (html) =>
    html.replace(include, (_, name) =>
      expand(readFileSync(resolve(root, 'partials', `${name}.html`), 'utf8').trim()),
    );

  return {
    name: 'html-partials',
    configureServer(server) {
      server.watcher.add(resolve(root, 'partials'));
      server.watcher.on('change', (file) => {
        if (file.startsWith(resolve(root, 'partials'))) server.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        const isProject = path.startsWith('/projects/');
        const link = isProject ? '/work.html' : path;
        return expand(html).replace(
          `data-nav href="${link}"`,
          `data-nav href="${link}" aria-current="${isProject ? 'true' : 'page'}"`,
        );
      },
    },
  };
}

export default defineConfig({
  plugins: [htmlPartials()],
  build: {
    chunkSizeWarningLimit: 700, // three.js, loaded on the home page only
    rollupOptions: {
      input: Object.fromEntries(pages.map((page) => [page, resolve(root, `${page}.html`)])),
    },
  },
});
