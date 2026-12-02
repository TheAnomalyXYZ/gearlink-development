/**
 * One story, full size, in its own page: the storybook shows this in an
 * iframe sized to the chosen device, so each screen sees a real viewport and
 * its own document, exactly as in the Reddit web view.
 */
import '../index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { FEED_GROUP, STORIES } from './stories.js';

// The storybook never plays sound. The game's audio module is swapped for a
// silent one (vite.storybook.config.ts); this also stops any other media
// element from playing. Do not remove it or add audio to the storybook.
HTMLMediaElement.prototype.play = () => Promise.resolve();

const id = new URLSearchParams(window.location.search).get('story');
const story = STORIES.find((s) => s.id === id) ?? STORIES[0]!;
document.title = story.title + ' - Gearlink storybook';

// The feed cards load only index.css (splash.html); the game screens load the
// game's own sheets on top.
const sheets =
  story.group === FEED_GROUP
    ? Promise.resolve()
    : Promise.all([
        import('../view/game.css'),
        import('../view/worldMap.css'),
      ]).then(() => undefined);

void sheets.then(() => {
  story.setup?.();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>{story.render()}</StrictMode>
  );
});
