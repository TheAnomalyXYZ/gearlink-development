import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

/**
 * The local storybook: the game's screens drawn from mock state, and the real
 * app running on a mock API, with no Devvit server. Run with
 * `npm run dev:storybook` and open /storybook/. The Vite root is src/client,
 * as in the game build, so Tailwind finds the classes the game's files use.
 * The Devvit build only builds the entrypoints in devvit.json, so none of
 * the storybook ships.
 */
const here = import.meta.dirname;
const sb = (file: string) => resolve(here, 'src/client/storybook', file);

/** Modules swapped for storybook stand-ins, by the path they resolve to, so
 *  relative imports are caught as well as package names. */
const SWAPS: Record<string, string> = {
  [resolve(here, 'src/client/audio/audio.ts')]: sb('silentAudio.ts'),
};

const swapModules = (): Plugin => ({
  name: 'gearlink-storybook-swaps',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!importer) return null;
    const hit = await this.resolve(source, importer, {
      ...options,
      skipSelf: true,
    });
    return (hit && SWAPS[hit.id]) ?? null;
  },
});

/** Sends the bare address to the storybook page. */
const openStorybook = (): Plugin => ({
  name: 'gearlink-storybook-index',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url !== '/' && req.url !== '/storybook') return next();
      res.statusCode = 302;
      res.setHeader('Location', '/storybook/');
      res.end();
    });
  },
});

export default defineConfig({
  root: resolve(here, 'src/client'),
  publicDir: resolve(here, 'public'),
  plugins: [openStorybook(), swapModules(), react(), tailwind()],
  define: { __BUILD_ID__: JSON.stringify('storybook') },
  resolve: {
    alias: {
      '@devvit/web/client': sb('devvitStub.ts'),
      '@devvit/payments/client': sb('paymentsStub.ts'),
    },
  },
  server: {
    port: Number(process.env.STORYBOOK_PORT) || 5180,
    fs: { allow: [here] },
  },
});
