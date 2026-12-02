import { useEffect, useState } from 'react';
import { FEED_GROUP, STORIES } from './stories.js';

/** Viewport sizes to preview at. The Reddit expanded view fills a phone
 *  screen and opens as a large modal on desktop; a feed post gets a fixed
 *  slot in the feed. */
const DEVICES = [
  { label: 'Phone', w: 390, h: 844, feed: false },
  { label: 'Small phone', w: 360, h: 640, feed: false },
  { label: 'Desktop modal', w: 900, h: 720, feed: false },
  { label: 'Feed post, phone', w: 390, h: 512, feed: true },
  { label: 'Feed post, desktop', w: 700, h: 512, feed: true },
];

const groups = [...new Set(STORIES.map((s) => s.group))];
const fromHash = () => window.location.hash.slice(1) || STORIES[0]!.id;

/** The size to show a story at: the chosen one if it suits the story (a
 *  game screen or a feed post), else the first one that does. */
const deviceFor = (chosen: number, feed: boolean): number =>
  DEVICES[chosen]?.feed === feed
    ? chosen
    : DEVICES.findIndex((d) => d.feed === feed);

const link = (active: boolean) => ({
  display: 'block',
  padding: '3px 6px',
  borderRadius: 4,
  color: 'inherit',
  textDecoration: 'none',
  background: active ? '#3a3850' : 'transparent',
});

export const Storybook = () => {
  const [id, setId] = useState(fromHash);
  const [chosen, setChosen] = useState(0);
  const [reloads, setReloads] = useState(0);
  const [filter, setFilter] = useState('');
  useEffect(() => {
    const onHash = () => setId(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const story = STORIES.find((s) => s.id === id) ?? STORIES[0]!;
  const device = deviceFor(chosen, story.group === FEED_GROUP);
  const size = DEVICES[device]!;
  const src = 'frame.html?story=' + encodeURIComponent(story.id);
  const match = (title: string, group: string) =>
    (group + ' ' + title).toLowerCase().includes(filter.toLowerCase());

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        font: '13px system-ui',
        background: '#15141a',
        color: '#eee',
      }}
    >
      <nav
        style={{
          width: 250,
          flex: 'none',
          overflowY: 'auto',
          padding: 12,
          borderRight: '1px solid #333',
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 8 }}>
          Gearlink storybook
        </div>
        <select
          value={device}
          onChange={(e) => setChosen(Number(e.target.value))}
          style={{ width: '100%', marginBottom: 8 }}
        >
          {DEVICES.map((d, i) => (
            <option key={d.label} value={i}>
              {d.label} ({d.w}×{d.h})
            </option>
          ))}
        </select>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter screens"
          style={{ width: '100%', marginBottom: 12, boxSizing: 'border-box' }}
        />
        {groups.map((g) => {
          const items = STORIES.filter((s) => s.group === g).filter((s) =>
            match(s.title, g)
          );
          if (!items.length) return null;
          return (
            <div key={g} style={{ marginBottom: 12 }}>
              <div
                style={{
                  color: '#999',
                  textTransform: 'uppercase',
                  fontSize: 11,
                  marginBottom: 4,
                }}
              >
                {g}
              </div>
              {items.map((s) => (
                <a key={s.id} href={'#' + s.id} style={link(s.id === id)}>
                  {s.title}
                </a>
              ))}
            </div>
          );
        })}
      </nav>
      <main
        style={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          padding: 16,
        }}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ color: '#999' }}>
            {story.group} / {story.title}
          </span>
          <button onClick={() => setReloads((n) => n + 1)}>Reload</button>
          <a href={src} target="_blank" rel="noreferrer" style={{ color: '#9cf' }}>
            Open alone
          </a>
        </div>
        <iframe
          key={story.id + ':' + reloads}
          title={story.title}
          src={src}
          style={{
            width: size.w,
            height: size.h,
            border: '1px solid #444',
            flex: 'none',
            background: '#000',
          }}
        />
      </main>
    </div>
  );
};
