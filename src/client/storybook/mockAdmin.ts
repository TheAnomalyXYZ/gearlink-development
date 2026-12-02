/**
 * Mock data for the moderator admin panel (`admin/AdminPanel.tsx`): 90 days
 * of day records, a population snapshot, recent purchases, and a small player
 * list with stored profiles. `mockApi.ts` serves it on the `/api/admin/*`
 * paths. The numbers come from a fixed seed, so every load looks the same;
 * they are shaped to look like a small live game, not taken from one.
 */
import {
  DASHBOARD_DAYS,
  coinBundleSku,
  dateRange,
  emptyCounters,
  goldSku,
  packSku,
  skinSku,
} from '../../shared/admin.js';
import type {
  AdminDashboardResponse,
  AdminDay,
  AdminExportResponse,
  AdminUserResponse,
  AdminUserRow,
  NumberHash,
  Population,
  RecentPurchase,
} from '../../shared/admin.js';
import type { Profile } from '../../shared/api.js';
import {
  COIN_BUNDLES,
  GEM_BUNDLES,
  HERO_CLASSES,
  LOCATIONS,
  PACKS,
  QUESTS,
  SKINS,
  mulberry32,
} from '../../shared/engine/index.js';
import { profile as demoProfile } from '../view/demoApp.js';

const rand = mulberry32(2026);
/** A whole number near `n`, give or take `spread` of it. */
const near = (n: number, spread = 0.3): number =>
  Math.max(0, Math.round(n * (1 - spread + rand() * spread * 2)));

/** Players grow over the 90 days, with a weekend lift. */
const dayRecord = (date: string, i: number): AdminDay => {
  const weekend = [0, 6].includes(new Date(date + 'T00:00:00Z').getUTCDay());
  const dau = near((40 + i * 2.2) * (weekend ? 1.25 : 1), 0.15);
  const runs = near(dau * 3.4);
  const wins = near(runs * 0.42);
  const goldOrders = near(dau * 0.03, 0.8);
  const c = emptyCounters();
  Object.assign(c, {
    new_players: near(dau * 0.22),
    runs,
    run_wins: wins,
    kings: near(wins * 0.02, 1),
    ascensions: near(wins * 0.015, 1),
    hearts_applied: near(dau * 0.08),
    gear_upgrades: near(dau * 0.5),
    packs_opened: near(dau * 0.9),
    quests_claimed: near(dau * 1.6),
    ftue_done: near(dau * 0.17),
    streak_claims: near(dau * 0.6),
    streak_week_plus: near(dau * 0.15),
    referrals_joined: near(dau * 0.02, 1),
    referrals_qualified: near(dau * 0.01, 1),
    referral_claims: near(dau * 0.01, 1),
    gold_orders: goldOrders,
    gems_purchased: goldOrders * 220,
    refunds: rand() < 0.05 ? 1 : 0,
    gem_spends: near(dau * 0.12),
    gems_spent: near(dau * 0.12 * 45),
    coin_spends: near(dau * 1.1),
    coins_spent: near(dau * 1.1 * 240),
  });

  const locations: NumberHash = {};
  LOCATIONS.forEach((l, li) => {
    const r = near(runs / (li + 1.5), 0.4);
    locations[l.id + ':runs'] = r;
    locations[l.id + ':wins'] = near(r * (0.6 - li * 0.06), 0.3);
  });
  const heroes: NumberHash = {};
  HERO_CLASSES.forEach((h, hi) => (heroes[h] = near(runs * [0.5, 0.3, 0.2][hi]!)));
  const quests: NumberHash = {};
  for (const q of QUESTS)
    quests[q.id] = near((c.quests_claimed / QUESTS.length) * 1.5, 0.6);

  const skus: NumberHash = {};
  const skuSpend: NumberHash = {};
  const add = (sku: string, count: number, each: number) => {
    if (count <= 0) return;
    skus[sku] = count;
    skuSpend[sku] = count * each;
  };
  for (const p of PACKS) add(packSku(p.id), near(dau * 0.15, 0.6), p.price);
  for (const b of COIN_BUNDLES)
    add(coinBundleSku(b.id), near(dau * 0.02, 1), b.gems ?? 0);
  for (const b of GEM_BUNDLES)
    add(goldSku(b.sku ?? b.id), near(goldOrders / GEM_BUNDLES.length, 1), b.amount);
  const skin = SKINS[i % SKINS.length];
  if (skin) add(skinSku(skin.id), near(1, 1), 60);

  return {
    date,
    dau,
    counters: c,
    testCounters: emptyCounters(),
    locations,
    heroes,
    quests,
    skus,
    skuSpend,
    testSkus: {},
    testSkuSpend: {},
  };
};

const DAYS: AdminDay[] = dateRange(DASHBOARD_DAYS).map(dayRecord);

const POPULATION: Population = {
  totalPlayers: 2_431,
  ftueDone: 1_874,
  leagueListed: 0,
  byProgress: [612, 540, 433, 318, 241, 150, 87, 50],
  byAscension: { '0': 2_215, '1': 176, '2': 33, '3': 7 },
  computedAt: Date.now() - 4 * 60_000,
};

const NAMES = [
  'gearhead_99',
  'linkmaster',
  'smith',
  'emberwright',
  'orbweaver',
  'quietknight',
  'chainsaw_kid',
  'mossy_mage',
  'archie',
  'tinker_tess',
  'boltbreaker',
  'pixel_paladin',
];

const recent = (kind: 'gold' | 'gems'): RecentPurchase[] =>
  NAMES.slice(0, 8).map((username, i) => ({
    ts: Date.now() - (i * 5 + 1) * 3_600_000,
    sku:
      kind === 'gold'
        ? goldSku(GEM_BUNDLES[i % GEM_BUNDLES.length]!.sku ?? 'gems_40')
        : packSku(PACKS[i % PACKS.length]!.id),
    amount: kind === 'gold' ? GEM_BUNDLES[i % GEM_BUNDLES.length]!.amount : 45,
    username,
  }));

export const adminDashboard = (): AdminDashboardResponse => ({
  type: 'adminDashboard',
  days: DAYS,
  population: POPULATION,
  recentPurchases: { gold: recent('gold'), gems: recent('gems') },
});

export const adminExport = (): AdminExportResponse => ({
  type: 'adminExport',
  format: 'gearlink-analytics',
  version: 1,
  exportedAt: new Date().toISOString(),
  days: DAYS,
  population: POPULATION,
});

/* ---------- players ---------- */

/** Forty players, newest first, so the list has a second page. */
export const ADMIN_USERS: AdminUserRow[] = Array.from({ length: 40 }, (_, i) => ({
  userId: 't2_mock' + (100 + i),
  username: NAMES[i % NAMES.length]! + (i < NAMES.length ? '' : '_' + i),
  firstSeen: Date.now() - (i * 2 + 3) * 86_400_000,
  lastSeen: i % 7 === 6 ? null : Date.now() - i * 3_600_000,
}));

/** A profile hash as the server stores it: objects as JSON, the rest as text. */
const storedProfile = (p: Profile): Record<string, string> =>
  Object.fromEntries(
    Object.entries(p).map(([k, v]) => [
      k,
      typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v),
    ])
  );

/** Each mock player's profile, changed in place by gifts and resets. */
const profiles = new Map<string, Profile>(
  ADMIN_USERS.map((u, i) => [
    u.userId,
    {
      ...demoProfile,
      username: u.username,
      coins: 200 + i * 137,
      gems: (i * 13) % 90,
      progress: i % 8,
      ascension: i % 11 === 0 ? 1 : 0,
      seenFtue: i % 5 !== 4,
    },
  ])
);
const reset = new Set<string>();

export const adminUser = (userId: string): AdminUserResponse | null => {
  const user = ADMIN_USERS.find((u) => u.userId === userId);
  const p = profiles.get(userId);
  if (!user || !p) return null;
  return {
    type: 'adminUser',
    user,
    raw: reset.has(userId) ? {} : storedProfile(p),
    inPool: false,
  };
};

export const giftUser = (
  userId: string,
  gift: { coins: number; gems: number; heartPieces: number; packs: NumberHash }
): string | null => {
  const p = profiles.get(userId);
  if (!p) return null;
  const packs = { ...p.packs };
  for (const [id, n] of Object.entries(gift.packs))
    packs[id] = (packs[id] ?? 0) + n;
  profiles.set(userId, {
    ...p,
    coins: p.coins + gift.coins,
    gems: p.gems + gift.gems,
    heartPieces: p.heartPieces + gift.heartPieces,
    packs,
  });
  reset.delete(userId);
  return 'Gift sent to u/' + p.username + ' (storybook: nothing was saved).';
};

export const resetUser = (userId: string): string | null => {
  const p = profiles.get(userId);
  if (!p) return null;
  reset.add(userId);
  return 'Reset u/' + p.username + ' (storybook: nothing was saved).';
};
