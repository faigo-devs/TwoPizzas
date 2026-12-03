import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import { fileURLToPath } from 'node:url';

const core = fileURLToPath(new URL('./core/', import.meta.url)).replace(/\\/g, '/').toLowerCase();

export default defineConfig({
  site: 'https://twopizzas.faigo.ro',
  output: 'static',
  srcDir: './app',
  integrations: [preact()],
  vite: {
    build: {
      rollupOptions: {
        treeshake: {
          moduleSideEffects: (id) => !id.replace(/\\/g, '/').toLowerCase().startsWith(core),
        },
      },
    },
    server: {
      proxy: {
        '/api/room': { target: 'http://127.0.0.1:8787', ws: true },
      },
    },
  },
});
