/**
 * A mock of the app's own `/api/*` endpoints, for the storybook's live app.
 * It replaces `window.fetch` in the preview frame and answers from an
 * in-memory profile, so the real `GearLinkApp` can be clicked through with no
 * Devvit server. Nothing is saved: reloading the frame starts over.
 *
 * It answers the reads the app needs to boot and the writes the main flows
 * make (equip, fight, packs, quests, outfits), and the moderator admin
 * panel's reads and writes (`mockAdmin.ts`). Anything else gets a 501 with a
 * message naming the path, which the app shows as a toast (see devvitStub.ts).
 */
import type {
  ClaimQuestResponse,
  DealsResponse,
  InitResponse,
  LeaderboardResponse,
  OpenPackResponse,
  Profile,
  ProfileResponse,
  QuestBoard,
  QuestsResponse,
  ReferralResponse,
  RunSeedResponse,
  SoloBoardsResponse,
  StreakClaimResponse,
  SubmitRunRequest,
  SubmitRunResponse,
  WarChestResponse,
} from '../../shared/api.js';
import type {
  AdminActionResponse,
  AdminUsersResponse,
} from '../../shared/admin.js';
import {
  GEAR,
  HERO_CLASSES,
  SKINS,
  applyXp,
  dailyDeals,
  streakDayOf,
  streakView,
  verifyRun,
  xpLines,
} from '../../shared/engine/index.js';
import type { HeroClass } from '../../shared/engine/index.js';
import { profile as demoProfile, questBoard } from '../view/demoApp.js';
import {
  ADMIN_USERS,
  adminDashboard,
  adminExport,
  adminUser,
  giftUser,
  resetUser,
} from './mockAdmin.js';
import { soloCurrent, soloGroup, soloLast, streak, warChest } from './mockData.js';

export type MockPlayer = 'returning' | 'new';

/** One field of a request body, unchecked. */
const field = (body: unknown, key: string): unknown =>
  typeof body === 'object' && body !== null ? Reflect.get(body, key) : undefined;

const isNumberList = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((n) => typeof n === 'number');

const heroOf = (v: unknown): HeroClass =>
  HERO_CLASSES.find((c) => c === v) ?? 'Hero';

/** The run transcript, if the body is one. The replay checks the rest. */
const runRequest = (body: unknown): SubmitRunRequest | null => {
  const moves = field(body, 'moves');
  const picked = field(body, 'picked');
  const levels = field(body, 'levels');
  if (!Array.isArray(moves) || !moves.every(isNumberList)) return null;
  if (!Array.isArray(picked) || !picked.every((p) => typeof p === 'string'))
    return null;
  return {
    seed: Number(field(body, 'seed')),
    heroClass: heroOf(field(body, 'heroClass')),
    picked,
    moves,
    locationId: String(field(body, 'locationId')),
    ascension: Number(field(body, 'ascension')),
    hearts: Number(field(body, 'hearts')),
    levels: isNumberList(levels) ? levels : [],
  };
};

const startProfile = (player: MockPlayer): Profile =>
  player === 'new'
    ? {
        ...demoProfile,
        progress: 0,
        ascension: 0,
        level: 1,
        xp: 0,
        seenFtue: false,
        seenFtueFight: false,
      }
    : {
        ...demoProfile,
        coins: 2_400,
        gems: 120,
        seenFtue: true,
        seenFtueFight: true,
      };

let seedCounter = 1000;
const nextSeed = () => ++seedCounter;

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

/** The moderator panel's endpoints (`adminApi` in api.ts). */
const answerAdmin = (
  path: string,
  query: URLSearchParams,
  body: unknown
): unknown => {
  if (path === '/admin/dashboard') return adminDashboard();
  if (path === '/admin/export') return adminExport();
  if (path === '/admin/users') {
    const offset = Number(query.get('offset')) || 0;
    return {
      type: 'adminUsers',
      users: ADMIN_USERS.slice(offset, offset + 20),
      more: offset + 20 < ADMIN_USERS.length,
    } satisfies AdminUsersResponse;
  }
  if (path === '/admin/users/search') {
    const q = (query.get('q') ?? '').toLowerCase();
    return {
      type: 'adminUsers',
      users: ADMIN_USERS.filter((u) => u.username.toLowerCase().includes(q)),
      more: false,
    } satisfies AdminUsersResponse;
  }
  if (path === '/admin/me/reset')
    return action('Storybook: your account was not reset.');
  const m = /^\/admin\/user\/([^/]+)(\/gift|\/reset)?$/.exec(path);
  if (!m) return undefined;
  const userId = decodeURIComponent(m[1]!);
  if (!m[2]) return adminUser(userId) ?? undefined;
  if (m[2] === '/reset') {
    const msg = resetUser(userId);
    return msg === null ? undefined : action(msg);
  }
  const packs = field(body, 'packs');
  const msg = giftUser(userId, {
    coins: num(field(body, 'coins')),
    gems: num(field(body, 'gems')),
    heartPieces: num(field(body, 'heartPieces')),
    packs: Object.fromEntries(
      Object.entries(typeof packs === 'object' && packs !== null ? packs : {})
        .filter((e): e is [string, number] => typeof e[1] === 'number')
    ),
  });
  return msg === null ? undefined : action(msg);
};

const action = (message: string): AdminActionResponse => ({
  type: 'adminAction',
  message,
});

/** Builds the mock server for one player and installs it as `window.fetch`. */
export const installMockApi = (player: MockPlayer): void => {
  let profile = startProfile(player);
  let quests: QuestBoard = questBoard;
  let seed = nextSeed();
  const opened = new Map<string, string[]>();

  const prof = (): ProfileResponse => ({ type: 'profile', profile });

  const init = (): InitResponse => ({
    type: 'init',
    postId: 't3_storybook',
    profile,
    leaderboard: [],
    challenger: null,
    daily: null,
    isModerator: true,
    warChestPost: false,
    solo: soloCurrent,
    soloGroup,
    soloAlert: null,
    streak,
    nextSeed: seed,
  });

  const submitRun = (body: unknown): SubmitRunResponse | null => {
    const req = runRequest(body);
    if (!req) return null;
    const r = verifyRun(req);
    if (!r.ok) return null;
    const lines = xpLines({
      won: r.won,
      wavesCleared: r.state.wavesCleared,
      firstClear: r.won,
      bestLink: r.state.maxChain,
    });
    const { save, result } = applyXp(
      { level: profile.level, xp: profile.xp },
      lines
    );
    const coinsEarned = Math.round(r.payScore / 10);
    profile = {
      ...profile,
      coins: profile.coins + coinsEarned,
      level: save.level,
      xp: save.xp,
      progress: r.won ? profile.progress + 1 : profile.progress,
    };
    seed = nextSeed();
    return {
      type: 'run',
      score: r.score,
      waves: r.state.wavesCleared,
      chain: r.state.maxChain,
      coinsEarned,
      chestBonusPct: 0,
      isBest: false,
      rank: 5,
      won: r.won,
      waveCount: r.waveCount,
      ascended: false,
      heartPiecesEarned: 0,
      xp: result,
      isBestLink: false,
      profile,
      leaderboard: [],
      solo: {
        week: soloCurrent.week,
        points: soloCurrent.you?.points ?? 0,
        gained: 0,
        rank: 5,
        players: soloCurrent.players,
        groupRank: 5,
        groupSize: soloGroup.size,
      },
      soloBoard: soloCurrent,
      soloGroup,
      nextSeed: seed,
    };
  };

  const openPack = (packId: string, cls: HeroClass): OpenPackResponse => {
    const pool = GEAR.filter((g) => g.cls === cls && !g.variantOf);
    const cards = Array.from({ length: 5 }, (_, i) => {
      const g = pool[(seed * 7 + i * 13) % pool.length]!;
      const owned = (profile.gear[g.id] ?? 0) + 1;
      return { id: g.id, isNew: owned === 1, owned, tier: 'Bronze' as const };
    });
    const token = 'mock-' + nextSeed();
    opened.set(token, cards.map((c) => c.id));
    const packs = { ...profile.packs, [packId]: (profile.packs[packId] ?? 1) - 1 };
    profile = { ...profile, packs };
    return { type: 'openPack', packId, cards, token };
  };

  const answer = (
    method: string,
    path: string,
    query: URLSearchParams,
    body: unknown
  ): unknown => {
    if (path.startsWith('/admin/')) return answerAdmin(path, query, body);
    if (method === 'GET') {
      if (path === '/init') return init();
      if (path === '/quests')
        return { type: 'quests', board: quests } satisfies QuestsResponse;
      if (path === '/leaderboard')
        return {
          type: 'leaderboard',
          leaderboard: [],
        } satisfies LeaderboardResponse;
      if (path === '/solo')
        return {
          type: 'solo',
          current: soloCurrent,
          last: soloLast,
          group: soloGroup,
        } satisfies SoloBoardsResponse;
      if (path === '/run/seed')
        return { type: 'runSeed', seed } satisfies RunSeedResponse;
      if (path === '/shop/deals') {
        const dayKey = new Date().toISOString().slice(0, 10);
        return {
          type: 'deals',
          board: {
            dayKey,
            resetAt: Date.now() + 6 * 3_600_000,
            deals: dailyDeals('storybook', dayKey).map((d) => ({
              ...d,
              bought: false,
            })),
          },
        } satisfies DealsResponse;
      }
      if (path === '/referral')
        return {
          type: 'referral',
          board: {
            recruits: [],
            joined: 0,
            qualified: 0,
            paidRecruits: 0,
            milestones: [],
            claimable: [],
            invitedBy: null,
          },
        } satisfies ReferralResponse;
      if (path === '/warchest')
        return { type: 'warChest', chest: warChest() } satisfies WarChestResponse;
      return undefined;
    }

    if (path === '/run') return submitRun(body);
    if (path === '/solo/alert/seen') return { ok: true };
    if (path === '/streak/claim')
      return {
        type: 'streakClaim',
        profile,
        streak: streakView(
          { last: streakDayOf(Date.now()), count: 5, best: 6, shields: 1 },
          Date.now()
        ),
        rewards: [],
        milestone: null,
        message: 'Claimed (storybook: no reward is paid).',
      } satisfies StreakClaimResponse;
    if (path === '/ftue/seen') {
      const key = {
        run: 'seenFtue',
        fight: 'seenFtueFight',
        duel: 'seenDuelFtue',
        duelSetup: 'seenDuelSetup',
      }[String(field(body, 'which'))];
      if (key) profile = { ...profile, [key]: true };
      return prof();
    }
    if (path === '/skin/equip') {
      const skin = SKINS.find((k) => k.id === field(body, 'skinId'));
      if (skin)
        profile = {
          ...profile,
          skinWorn: { ...profile.skinWorn, [skin.cls]: skin.id },
        };
      return prof();
    }
    if (path === '/shop/open')
      return openPack(
        String(field(body, 'packId')),
        heroOf(field(body, 'heroClass'))
      );
    if (path === '/shop/collect') {
      const ids = opened.get(String(field(body, 'token'))) ?? [];
      const gear = { ...profile.gear };
      for (const id of ids) gear[id] = (gear[id] ?? 0) + 1;
      profile = { ...profile, gear };
      return prof();
    }
    if (path === '/quests/claim') {
      const id = String(field(body, 'questId'));
      const mark = (q: QuestBoard['daily'][number]) =>
        q.id === id ? { ...q, claimed: true, claimable: false } : q;
      quests = {
        ...quests,
        daily: quests.daily.map(mark),
        weekly: quests.weekly.map(mark),
      };
      return {
        type: 'questClaim',
        profile,
        board: quests,
        message: 'Claimed (storybook: no reward is paid).',
      } satisfies ClaimQuestResponse;
    }
    // Writes the storybook does not model: hand the wallet back unchanged.
    if (
      [
        '/shop/pack',
        '/shop/coins',
        '/hearts/apply',
        '/gear/upgrade',
        '/gear/salvage',
        '/flair/equip',
        '/skin/buy',
        '/duel/prize/seen',
        '/solo/prize/seen',
      ].includes(path)
    )
      return { ...prof(), message: 'Storybook: ' + path + ' changes nothing.' };
    return undefined;
  };

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' || input instanceof URL ? input : input.url,
      window.location.href
    );
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init);
    const path = url.pathname.slice(4);
    const method = (init?.method ?? 'GET').toUpperCase();
    let body: unknown = null;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body);
      } catch {
        /* not JSON: leave the body empty */
      }
    }
    const json = answer(method, path, url.searchParams, body);
    // A short wait, so loading states show the way they do on Reddit.
    await new Promise((r) => setTimeout(r, 150));
    if (json === undefined || json === null)
      return new Response(
        JSON.stringify({
          status: 'error',
          message: 'The storybook mock server does not answer ' + path,
        }),
        { status: 501, headers: { 'Content-Type': 'application/json' } }
      );
    return new Response(JSON.stringify(json), {
      headers: { 'Content-Type': 'application/json' },
    });
  };
};
