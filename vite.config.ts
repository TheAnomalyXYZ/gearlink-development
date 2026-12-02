import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { devvit } from '@devvit/start/vite';

/** Shown in the settings panel and the moderator build chip, so a bug report
 *  says which build it came from. */
const buildId = (): string => {
  const now = Date.now();
  const fmt = (ms: number) =>
    new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  // JST is UTC+9 with no daylight saving, so shifting by 9 hours gives it.
  const stamp = fmt(now) + ' UTC · ' + fmt(now + 9 * 3_600_000) + ' JST';
  try {
    const sha = execSync('git rev-parse --short HEAD', { encoding: 'utf8' });
    // A trailing "+" means the build was made from a working tree with
    // uncommitted changes, so the sha names only the parent commit.
    const dirty = execSync('git status --porcelain', { encoding: 'utf8' })
      ? '+'
      : '';
    return sha.trim() + dirty + ' ' + stamp;
  } catch {
    return stamp;
  }
};

/** `__BUILD_ID__` compiles to this placeholder, which `buildIdPlugin` swaps
 *  for the real id in each build's output. */
const BUILD_ID_PLACEHOLDER = '__GL_BUILD_ID_PLACEHOLDER__';

/**
 * Stamps the build id on every build, including each rebuild of a running
 * `devvit playtest`, and prints it in the terminal so it can be matched with
 * the moderator build chip. A plain `define` would be worked out once, when
 * the playtest starts, and every rebuild would keep that first id.
 */
const buildIdPlugin = (): Plugin => {
  let id = '';
  return {
    name: 'gearlink-build-id',
    buildStart() {
      id = buildId();
    },
    renderChunk(code) {
      if (!code.includes(BUILD_ID_PLACEHOLDER)) return null;
      return { code: code.split(BUILD_ID_PLACEHOLDER).join(id), map: null };
    },
    closeBundle() {
      console.log('\n  Gearlink build ' + id + '\n');
    },
  };
};

export default defineConfig({
  plugins: [react(), tailwind(), devvit(), buildIdPlugin()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID_PLACEHOLDER) },
});
