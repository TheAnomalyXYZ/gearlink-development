/**
 * The storybook's screen list. A screen story is a slice of app state laid
 * over `demoApp`'s defaults and drawn by the real `buildView` + `Screen`, so
 * it looks exactly like the game in that state but does nothing when tapped.
 * The "Live app" stories mount the real `GearLinkApp` on a mock API instead
 * (`mockApi.ts`), for flows that need to be clicked through.
 *
 * To add a screen: add an entry with a unique `id`. The `id` is the URL hash,
 * so keep existing ids stable.
 */
import type { ReactNode } from 'react';
import {
  DUEL_HP,
  GEAR,
  LOCATIONS,
  NO_STATUS,
  defaultLoadout,
  foeLoadout,
  makeDuelSide,
} from '../../shared/engine/index.js';
import type { DuelFoe, HeroClass } from '../../shared/engine/index.js';
import type { AppState } from '../state/appState.js';
import { buildView } from '../view/buildView.js';
import { bs, demoApp, profile, rng, run } from '../view/demoApp.js';
import { Screen } from '../view/Screen.js';
import { Challenge } from '../splash-card.js';
import { Chest } from '../splash-chest.js';
import { Daily } from '../splash-daily.js';
import { Enter } from '../splash-enter.js';
import { General } from '../splash-general.js';
import { AdminPanel } from '../admin/AdminPanel.js';
import { GearLinkApp } from '../GearLinkApp.js';
import { installHoldScroll } from '../fx/holdScroll.js';
import { installScrollHints } from '../fx/scrollHints.js';
import { installMockApi } from './mockApi.js';
import type { MockPlayer } from './mockApi.js';
import {
  challengeCard,
  dailyPoster,
  endedPoster,
  soloCurrent,
  soloGroup,
  soloLast,
  streak,
  warChest,
  warChestPost,
} from './mockData.js';

export type Story = {
  id: string;
  group: string;
  title: string;
  /** Runs once in the preview frame before the story mounts. */
  setup?: () => void;
  render: () => ReactNode;
};

/** A screen story: `state` over demoApp's defaults. */
const screen = (
  id: string,
  group: string,
  title: string,
  state: Partial<AppState>
): Story => ({
  id,
  group,
  title,
  render: () => <Screen v={buildView(demoApp(state))} />,
});

/** The group feed-post stories sit in; the frame and the device sizes treat
 *  it apart from the game screens. */
export const FEED_GROUP = 'Feed posts (splash)';

/** A feed post (inline view) story. */
const post = (
  id: string,
  title: string,
  render: () => ReactNode
): Story => ({ id, group: FEED_GROUP, title, render });

/** The real app, booted against the mock server, set up as game.tsx does. */
const live = (id: string, title: string, player: MockPlayer): Story => ({
  id,
  group: 'Live app (mock server)',
  title,
  setup: () => {
    installMockApi(player);
    installScrollHints();
    installHoldScroll();
  },
  render: () => <GearLinkApp />,
});

/* ---------- shared fixtures ---------- */

const returning = { ...profile, seenFtue: true, seenFtueFight: true };
const loaded: Partial<AppState> = {
  ready: true,
  profile: returning,
  solo: soloCurrent,
  soloGroup,
  streak,
};
const firstGear = defaultLoadout('Hero')[0]!;
const picked = (cls: HeroClass, n: number) => defaultLoadout(cls).slice(0, n);
const caves = LOCATIONS[1]?.id ?? LOCATIONS[0]!.id;
const ftuePlace = {
  side: 'above' as const,
  offset: 40,
  hole: { top: 10, left: 10, w: 80, h: 30 },
};

const playerFoe: DuelFoe = {
  kind: 'player',
  id: 't2_xyz',
  name: 'emberwright',
  cls: 'Mage',
  rating: 1240,
  skill: 0.94,
  blurb: 'Silver - duels as Mage',
  avatar: '',
  picked: [],
};
const duel = {
  me: makeDuelSide('Hero', run.loadout, 1, rng),
  foe: makeDuelSide('Mage', foeLoadout('Mage', []), 0.9, rng),
};
const inDuel: Partial<AppState> = {
  ...loaded,
  phase: 'duel',
  duel,
  duelFoe: playerFoe,
};

export const STORIES: Story[] = [
  /* ---------- Live app ---------- */
  live('live-returning', 'Returning player', 'returning'),
  live('live-new', 'New player (coaching)', 'new'),

  /* ---------- Admin panel ---------- */
  {
    id: 'admin',
    group: 'Admin panel (moderators)',
    title: 'Admin panel (all tabs, mock data)',
    setup: () => installMockApi('returning'),
    render: () => (
      <AdminPanel
        onClose={() => console.info('[storybook] admin panel closed')}
        onResetSelf={(m) => console.info('[storybook] reset self:', m)}
      />
    ),
  },

  /* ---------- Home and map ---------- */
  screen('boot', 'Home and map', 'Booting', { phase: 'splash' }),
  screen('home', 'Home and map', 'Map', { ...loaded, phase: 'home' }),
  screen('home-location', 'Home and map', 'Location open', {
    ...loaded,
    phase: 'home',
    openLocation: caves,
  }),
  screen('home-locked', 'Home and map', 'Locked location open', {
    ...loaded,
    phase: 'home',
    openLocation: LOCATIONS[LOCATIONS.length - 1]!.id,
  }),
  screen('home-first', 'Home and map', 'First climb', {
    ...loaded,
    phase: 'home',
    profile: { ...returning, ascension: 0, progress: 0 },
  }),
  screen('home-menu', 'Home and map', 'Menu open', {
    ...loaded,
    phase: 'home',
    homeMenu: true,
  }),
  screen('home-streak', 'Home and map', 'Login streak', {
    ...loaded,
    phase: 'home',
    streakOpen: true,
  }),
  screen('home-invite', 'Home and map', 'Invite friends', {
    ...loaded,
    phase: 'home',
    inviteOpen: true,
  }),
  screen('home-prize', 'Home and map', 'League prize waiting', {
    ...loaded,
    phase: 'home',
    profile: {
      ...returning,
      duelPrize: {
        week: 1,
        league: 'Gold 3',
        rewards: [
          { kind: 'coins', amount: 580 },
          { kind: 'pack', packId: 'base' },
        ],
      },
    },
  }),

  /* ---------- Equip flow ---------- */
  screen('equip-hero', 'Equip flow', 'Hero picker', {
    ...loaded,
    phase: 'hero',
  }),
  screen('equip-hero-archer', 'Equip flow', 'Hero picker, Archer', {
    ...loaded,
    phase: 'hero',
    heroClass: 'Archer',
    picked: defaultLoadout('Archer'),
  }),
  screen('equip-hero-no-pieces', 'Equip flow', 'Hero picker, no heart pieces', {
    ...loaded,
    phase: 'hero',
    profile: { ...returning, heartPieces: 0 },
  }),
  screen('equip-hero-upgrading', 'Equip flow', 'Hero picker, heart upgrade', {
    ...loaded,
    phase: 'hero',
    heartUpgrading: true,
  }),
  screen('equip-gear-empty', 'Equip flow', 'Gear picker, nothing equipped', {
    ...loaded,
    phase: 'gear',
    picked: [],
  }),
  screen('equip-gear-partial', 'Equip flow', 'Gear picker, 3 of 5', {
    ...loaded,
    phase: 'gear',
    picked: picked('Hero', 3),
    lastGear: picked('Hero', 3)[2] ?? null,
  }),
  screen('equip-gear-full', 'Equip flow', 'Gear picker, full five', {
    ...loaded,
    phase: 'gear',
    lastGear: firstGear,
  }),
  screen('equip-gear-block', 'Equip flow', 'Gear picker, block tab', {
    ...loaded,
    phase: 'gear',
    tab: 'block',
  }),
  screen('equip-gear-effect', 'Equip flow', 'Gear picker, effect tab', {
    ...loaded,
    phase: 'gear',
    tab: 'effect',
  }),
  screen('equip-gear-peek', 'Equip flow', 'Gear picker, peeking a card', {
    ...loaded,
    phase: 'gear',
    peek: firstGear,
  }),
  screen('equip-gear-mage', 'Equip flow', 'Gear picker, Mage', {
    ...loaded,
    phase: 'gear',
    heroClass: 'Mage',
    picked: defaultLoadout('Mage'),
  }),
  screen('equip-ftue-hero', 'Equip flow', 'Coaching: hero step', {
    ...loaded,
    profile,
    phase: 'hero',
    ftueStep: 'hero',
    ftuePlace,
  }),
  screen('equip-ftue-gear', 'Equip flow', 'Coaching: gear step', {
    ...loaded,
    profile,
    phase: 'gear',
    ftueStep: 'gear',
    ftuePlace,
  }),

  /* ---------- Knights and outfits ---------- */
  screen('knights', 'Knights and outfits', 'Knights', {
    ...loaded,
    phase: 'knights',
  }),
  screen('knights-archer', 'Knights and outfits', 'Knights, Archer', {
    ...loaded,
    phase: 'knights',
    heroClass: 'Archer',
  }),
  screen('knights-mage', 'Knights and outfits', 'Knights, Mage', {
    ...loaded,
    phase: 'knights',
    heroClass: 'Mage',
  }),
  screen('knights-skins', 'Knights and outfits', 'Outfit picker', {
    ...loaded,
    phase: 'knights',
    modal: 'skins',
  }),

  /* ---------- Battle ---------- */
  screen('battle', 'Battle', 'Board', { ...loaded, phase: 'battle', bs }),
  screen('battle-chain', 'Battle', 'Linking a chain', {
    ...loaded,
    phase: 'battle',
    bs,
    chain: [0, 1, 2],
    preview: {
      text: 'ATK 8',
      color: '#E75757',
      mult: 175,
      power: 3,
      val: 9,
      label: 'DMG',
      extra: '',
      bomb: false,
    },
  }),
  screen('battle-clearing', 'Battle', 'Clearing', {
    ...loaded,
    phase: 'battle',
    bs,
    busy: true,
    clearing: [0, 1, 2],
  }),
  screen('battle-bombs', 'Battle', 'Bombs arming', {
    ...loaded,
    phase: 'battle',
    bs,
    arming: [4],
    detonating: [4],
    blasting: [3, 5],
  }),
  screen('battle-swing', 'Battle', 'Monster winding up', {
    ...loaded,
    phase: 'battle',
    bs,
    swing: 'heavy',
  }),
  screen('battle-landed', 'Battle', 'Monster hit landed', {
    ...loaded,
    phase: 'battle',
    bs,
    swing: 'landed',
    lastSwing: { damage: 6, blocked: 2 },
  }),
  screen('battle-dying', 'Battle', 'Monster dying', {
    ...loaded,
    phase: 'battle',
    bs,
    monPhase: 'dying',
    dying: { name: 'Slime', url: 'x', bg: 'y' },
  }),
  screen('battle-status', 'Battle', 'Status tip (burn)', {
    ...loaded,
    phase: 'battle',
    bs,
    hoverStatus: 'burn',
  }),
  screen('battle-pause', 'Battle', 'Paused', {
    ...loaded,
    phase: 'battle',
    bs,
    modal: 'pause',
  }),
  screen('battle-revive', 'Battle', 'Revive offer', {
    ...loaded,
    phase: 'battle',
    bs,
    revive: { cost: 50, used: 0, paying: false },
  }),
  ...(['orbs', 'drag', 'damage', 'waves'] as const).map((step) =>
    screen('battle-ftue-' + step, 'Battle', 'Coaching: ' + step, {
      ...loaded,
      profile,
      phase: 'battle',
      bs,
      ftueStep: step,
      ftuePlace,
    })
  ),

  /* ---------- Post-battle ---------- */
  screen('end-dead', 'Post-battle', 'Fell in battle', {
    ...loaded,
    phase: 'end',
    bs,
    endReason: 'dead',
  }),
  screen('end-won', 'Post-battle', 'Location taken', {
    ...loaded,
    phase: 'end',
    bs,
    endReason: 'won',
    runWon: true,
  }),
  screen('end-ascended', 'Post-battle', 'Ascended', {
    ...loaded,
    phase: 'end',
    bs,
    endReason: 'won',
    runWon: true,
    ascended: true,
  }),
  screen('end-daily-won', 'Post-battle', 'Daily Battle won', {
    ...loaded,
    phase: 'end',
    bs,
    endReason: 'won',
    runWon: true,
    daily: { day: 4, locationId: caves, endsAt: Date.now() + 3_600_000 },
    locationId: caves,
    runBanked: 'banked',
    runRank: 2,
    runBest: true,
  }),
  screen('end-daily-lost', 'Post-battle', 'Daily Battle lost', {
    ...loaded,
    phase: 'end',
    bs,
    endReason: 'dead',
    daily: { day: 4, locationId: caves, endsAt: Date.now() + 3_600_000 },
    locationId: caves,
    runBanked: 'pending',
  }),

  /* ---------- Bag and collection ---------- */
  screen('bag', 'Bag and collection', 'Bag (packs)', {
    ...loaded,
    phase: 'inventory',
  }),
  screen('bag-empty', 'Bag and collection', 'Bag, no packs', {
    ...loaded,
    phase: 'inventory',
    profile: { ...returning, packs: {} },
  }),
  screen('collection', 'Bag and collection', 'Collection', {
    ...loaded,
    phase: 'inventory',
    invTab: 'gear',
  }),
  screen('collection-owned', 'Bag and collection', 'Collection, owned', {
    ...loaded,
    phase: 'inventory',
    invTab: 'gear',
    gearFilter: 'owned',
  }),
  screen('collection-card', 'Bag and collection', 'Card info', {
    ...loaded,
    phase: 'inventory',
    invTab: 'gear',
    cardInfo: GEAR[0]!.id,
  }),

  /* ---------- Shop ---------- */
  screen('shop', 'Shop', 'Packs and deals', { ...loaded, phase: 'shop' }),
  screen('shop-outfits', 'Shop', 'Outfits', {
    ...loaded,
    phase: 'shop',
    shopTab: 'outfits',
  }),
  screen('shop-coins', 'Shop', 'Coins', {
    ...loaded,
    phase: 'shop',
    shopTab: 'coins',
  }),
  screen('shop-gems', 'Shop', 'Gems', {
    ...loaded,
    phase: 'shop',
    shopTab: 'gems',
  }),
  screen('shop-broke', 'Shop', 'Packs, no coins', {
    ...loaded,
    phase: 'shop',
    profile: { ...returning, coins: 0, gems: 0 },
  }),

  /* ---------- Packs ---------- */
  ...(
    [
      ['sealed', 'Sealed', 0, false],
      ['torn', 'Torn, first card', 1, true],
      ['all', 'All cards shown', 5, true],
    ] as const
  ).map(([id, title, shown, torn]) =>
    screen('pack-' + id, 'Packs', title, {
      ...loaded,
      phase: 'opening',
      openPack: {
        id: 'base',
        token: 't',
        cards: run.loadout.map((gear, i) => ({
          gear,
          isNew: i % 2 === 0,
          owned: i % 2 === 0 ? 1 : 3,
          tier: 'Bronze' as const,
        })),
        shown,
        torn,
        from: 'shop',
      },
    })
  ),

  /* ---------- Quests ---------- */
  screen('quests', 'Quests', 'Daily', { ...loaded, phase: 'quests' }),
  screen('quests-weekly', 'Quests', 'Weekly', {
    ...loaded,
    phase: 'quests',
    questTab: 'weekly',
  }),
  screen('quests-loading', 'Quests', 'Loading', {
    ...loaded,
    phase: 'quests',
    quests: null,
  }),

  /* ---------- Leaderboard ---------- */
  ...(['group', 'week', 'last', 'rewards'] as const).map((tab) =>
    screen('board-' + tab, 'Leaderboard', 'Tab: ' + tab, {
      ...loaded,
      phase: 'home',
      modal: 'board',
      boardTab: tab,
      soloBoards: { current: soloCurrent, last: soloLast },
    })
  ),
  screen('board-loading', 'Leaderboard', 'Loading', {
    ...loaded,
    phase: 'home',
    modal: 'board',
    soloBoards: null,
  }),

  /* ---------- Other sheets ---------- */
  screen('sheet-how', 'Other sheets', 'How to play', {
    ...loaded,
    phase: 'home',
    modal: 'how',
  }),
  screen('sheet-settings', 'Other sheets', 'Settings', {
    ...loaded,
    phase: 'home',
    modal: 'settings',
  }),
  screen('sheet-flair', 'Other sheets', 'Flair', {
    ...loaded,
    phase: 'home',
    modal: 'flair',
  }),
  screen('sheet-warchest', 'Other sheets', 'War Chest', {
    ...loaded,
    phase: 'home',
    modal: 'warchest',
    warChest: warChest(),
  }),
  screen('sheet-warchest-empty', 'Other sheets', 'War Chest, empty', {
    ...loaded,
    phase: 'home',
    modal: 'warchest',
    warChest: warChest({ total: 0, bonusPct: 0, yours: 0, top: [], donors: 0 }),
  }),

  /* ---------- Duels (switched off in the game: DUEL_ENABLED) ---------- */
  screen('duel-lobby', 'Duels (off in game)', 'Lobby', {
    ...loaded,
    phase: 'duelLobby',
  }),
  screen('duel-optin', 'Duels (off in game)', 'Opt-in', {
    ...loaded,
    phase: 'duelOptIn',
    flow: 'duel',
  }),
  screen('duel-confirm', 'Duels (off in game)', 'Pre-fight', {
    ...loaded,
    phase: 'duelConfirm',
    duelFoe: playerFoe,
  }),
  screen('duel', 'Duels (off in game)', 'Duel', inDuel),
  screen('duel-statuses', 'Duels (off in game)', 'Duel, statuses', {
    ...inDuel,
    duel: {
      me: {
        ...duel.me,
        stx: { ...NO_STATUS, strength: 2, grit: 1 },
        hp: DUEL_HP - 12,
      },
      foe: { ...duel.foe, stx: { ...NO_STATUS, burn: 3, mark: 1 } },
    },
  }),
  screen('duel-won', 'Duels (off in game)', 'Duel won', {
    ...inDuel,
    duelOutcome: { kind: 'win', won: true, delta: 22, ranked: true },
  }),

  /* ---------- Feed posts ---------- */
  post('post-general', 'General post', () => (
    <General cta={<Enter label="PLAY NOW" sparkle />} />
  )),
  post('post-daily', 'Daily Battle', () => (
    <Daily poster={dailyPoster()} cta={<Enter label="PLAY TODAY'S BATTLE" />} />
  )),
  post('post-daily-fresh', 'Daily Battle, nobody yet', () => (
    <Daily poster={dailyPoster(0)} cta={<Enter label="PLAY TODAY'S BATTLE" />} />
  )),
  post('post-daily-ended', 'Daily Battle, ended', () => (
    <Daily poster={endedPoster()} />
  )),
  post('post-chest', 'War Chest', () => (
    <Chest post={warChestPost()} signedIn />
  )),
  post('post-chest-ended', 'War Chest, week over', () => (
    <Chest post={warChestPost({ ended: true })} signedIn />
  )),
  post('post-challenge', 'Duel challenge', () => (
    <Challenge
      card={challengeCard()}
      viewer={{ username: 'tester', avatar: '', isModerator: false }}
      cta={<Enter label="ACCEPT THE CHALLENGE" sparkle />}
    />
  )),
];
