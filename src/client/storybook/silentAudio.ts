/**
 * Stands in for `audio/audio.ts` in the storybook (swapped in by
 * `vite.storybook.config.ts`): the same exports, and none of them make a
 * sound. The storybook never plays audio. `frame.tsx` also turns media
 * playback into a no-op in case anything else tries. Do not add sound here.
 */
import type { SfxKey } from '../audio/tracks.js';

export type Volumes = { music: number; sfx: number };

export const DEFAULT_VOLUMES: Volumes = { music: 50, sfx: 50 };

export const loadVolumes = (): Volumes => DEFAULT_VOLUMES;

export const saveVolumes = (_v: Volumes): void => undefined;

class SilentAudio {
  /** Always null, so synthesized effects (fx/fx.ts) never start. */
  get context(): AudioContext | null {
    return null;
  }
  get sfxOut(): GainNode | null {
    return null;
  }
  attach(): void {}
  detach(): void {}
  setVolumes(_v: Volumes): void {}
  music(_src: string): void {}
  play(_key: SfxKey, _opts: { rate?: number; gain?: number } = {}): void {}
}

export const audio = new SilentAudio();
