/**
 * Mock server data for the storybook: the weekly leaderboards, the login
 * streak, a Daily Battle poster, a War Chest and a challenge card. The screen
 * stories and the live app's mock API both read from here, on top of the
 * profile and quest board in `view/demoApp.ts`.
 */
import type {
  ChallengeCard,
  DailyPoster,
  SoloBoard,
  SoloEntry,
  SoloGroupBoard,
  WarChest,
  WarChestPost,
} from '../../shared/api.js';
import { DAY_MS, posterFor } from '../../shared/daily.js';
import {
  EFFECT_TINTS,
  GEAR_BY_ID,
  HERO_PERKS,
  defaultLoadout,
  duelWeekOf,
  getGearImageUrl,
  leagueOf,
  soloWeekStart,
  streakDayOf,
  streakView,
  warChestEndsAt,
} from '../../shared/engine/index.js';
import type { HeroClass, StreakView } from '../../shared/engine/index.js';

const NOW = Date.now();
const WEEK = duelWeekOf(NOW);

const NAMES = [
  'gearhead_99',
  'linkmaster',
  'smith',
  'emberwright',
  'tester',
  'orbweaver',
  'quietknight',
  'chainsaw_kid',
  'mossy_mage',
  'archie',
];
const HEROES: HeroClass[] = ['Hero', 'Archer', 'Mage'];

const entries = (scale: number): SoloEntry[] =>
  NAMES.map((username, i) => ({
    rank: i + 1,
    username,
    points: Math.round((12_000 - i * 1_050) * scale),
    hero: HEROES[i % 3]!,
    chain: 9 - (i % 5),
    runs: 3 + ((i * 7) % 9),
    isYou: username === 'tester',
  }));

const board = (week: number, scale: number): SoloBoard => {
  const rows = entries(scale);
  const youAt = rows.findIndex((r) => r.isYou);
  return {
    week,
    startsAt: soloWeekStart(week),
    endsAt: soloWeekStart(week + 1),
    players: 37,
    entries: rows,
    you: rows[youAt] ?? null,
    above: rows[youAt - 1] ?? null,
    below: rows[youAt + 1] ?? null,
    chase: { tier: 'podium', rank: 3, points: rows[2]!.points },
  };
};

export const soloCurrent = board(WEEK, 1);
export const soloLast = board(WEEK - 1, 1.2);

export const soloGroup: SoloGroupBoard = {
  week: WEEK,
  div: 'bronze',
  group: 3,
  endsAt: soloCurrent.endsAt,
  size: 10,
  entries: entries(0.6),
  you: entries(0.6)[4] ?? null,
  promote: 3,
  demote: 8,
};

/** A four-day streak with today's reward waiting. */
export const streak: StreakView = streakView(
  { last: streakDayOf(NOW) - 1, count: 4, best: 6, shields: 1 },
  NOW
);

/** Today's Daily Battle poster, with a three-player ladder. */
export const dailyPoster = (players = 3): DailyPoster =>
  posterFor(
    new Date(NOW).toISOString().slice(0, 10),
    [
      { username: 'gearhead_99', score: 12_340, avatar: '' },
      { username: 'linkmaster', score: 9_870, avatar: '' },
      { username: 'smith', score: 7_210, avatar: '' },
    ].slice(0, players),
    players === 0 ? 0 : players + 11
  );

/** The same poster after its day closed. */
export const endedPoster = (): DailyPoster => ({
  ...dailyPoster(),
  endsAt: NOW - DAY_MS,
});

export const warChest = (over: Partial<WarChest> = {}): WarChest => ({
  week: WEEK,
  total: 6_000,
  bonusPct: 10,
  yours: 250,
  top: [
    { username: 'smith', amount: 5_750, isYou: false },
    { username: 'tester', amount: 250, isYou: true },
  ],
  donors: 2,
  resetAt: warChestEndsAt(WEEK),
  ...over,
});

export const warChestPost = (over: Partial<WarChestPost> = {}): WarChestPost => ({
  chest: warChest(),
  ended: false,
  coins: 640,
  ...over,
});

/** A challenge post's duellist, as `splash.test.tsx` builds one. */
export const challengeCard = (trophies = 1620): ChallengeCard => {
  const league = leagueOf(trophies);
  const seen: Record<string, number> = {};
  return {
    username: 'duellist',
    avatar: '',
    trophies,
    leagueName: league.name,
    leagueIcon: league.icon,
    leagueNumeral: league.numeral,
    leagueColor: league.color,
    leagueShade: league.shade,
    cls: 'Archer',
    heroPerk: HERO_PERKS.Archer.line,
    gear: defaultLoadout('Archer').map((id) => {
      const g = GEAR_BY_ID[id]!;
      const ord = seen[g.effect] ?? 0;
      seen[g.effect] = ord + 1;
      return {
        icon: getGearImageUrl(g.id),
        tint: EFFECT_TINTS[g.effect]![Math.min(ord, 2)]!,
        name: g.name,
        effect: g.effect,
      };
    }),
  };
};
