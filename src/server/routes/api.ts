import { Hono } from 'hono';
import type { Context as HonoContext, MiddlewareHandler } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  ApplyHeartRequest,
  BuyBundleRequest,
  BuyPackRequest,
  CollectPackRequest,
  ChallengeResponse,
  ClaimQuestRequest,
  ClaimQuestResponse,
  DonateResponse,
  DuelChallengeResponse,
  DuelListedRequest,
  DuelOpponentsResponse,
  DuelRefreshResponse,
  DuelResultRequest,
  DuelStartResponse,
  EquipFlairRequest,
  EquipSkinRequest,
  BuySkinRequest,
  BuyDealRequest,
  BuyDealResponse,
  DealsResponse,
  SaveDuelLoadoutRequest,
  ErrorResponse,
  InitResponse,
  LeaderboardResponse,
  OpenPackRequest,
  OpenPackResponse,
  Profile,
  ProfileResponse,
  QuestsResponse,
  ReviveRunRequest,
  RunSeedErrorResponse,
  RunSeedResponse,
  ShareDailyResponse,
  SoloBoardsResponse,
  StreakClaimResponse,
  ReferralAttachRequest,
  ReferralAttachResponse,
  ReferralClaimResponse,
  ReferralResponse,
  SubmitRunRequest,
  SubmitRunResponse,
  UpgradeGearRequest,
  SalvageGearRequest,
  WarChestResponse,
} from '../../shared/api.js';
import {
  countDuel,
  dismissPrize,
  dismissSoloPrize,
  loadProfile,
  peekCoins,
  profileKey,
  saveProfile,
} from '../core/profile.js';
import { isModeratorSafe } from '../core/mods.js';
import { equipFlair } from '../core/flair.js';
import { buySkin, equipSkin, syncUnlocks } from '../core/skins.js';
import {
  donate,
  liveChestBonusPct,
  loadWarChest,
  readWarChestWeek,
} from '../core/warchest.js';
import {
  recordDuel,
  recordEvent,
  recordQuestClaim,
  recordRun,
  recordSpend,
  recordStreakClaim,
  recordVisit,
} from '../core/stats.js';
import { claimDailyStreak, loadStreak } from '../core/streak.js';
import {
  attachReferral,
  claimReferralRewards,
  loadReferralBoard,
  qualifyIfRecruit,
} from '../core/referral.js';
import {
  coinBundleSku,
  dealSku,
  packSku,
  skinSku,
} from '../../shared/admin.js';
import { loadDealsBoard, markDealBought } from '../core/deals.js';
import { getLeaderboard, recordScore } from '../core/leaderboard.js';
import {
  dismissSoloAlert,
  getGroupBoard,
  getSoloAlert,
  getSoloBoard,
  recordSoloRun,
  soloWeekNow,
} from '../core/solo.js';
import {
  advanceRefreshCursor,
  claimRefresh,
  listInPool,
  opponentsInTier,
  readRefresh,
  releaseRefresh,
  removeFromPool,
  syncPoolScore,
} from '../core/duelpool.js';
import {
  createChallengePost,
  readChallengeCard,
  readChallengeFoe,
} from '../core/post.js';
import { readDailyBattle, readPoster } from '../core/daily.js';
import { recordDailyRun, shareDailyRun } from '../core/dailyshare.js';
import {
  clearPaidRevives,
  notePaidRevive,
  paidRevives,
  releasePaidRevive,
} from '../core/revive.js';
import { BusyError, takeOnce, withProfileLock } from '../core/lock.js';
import {
  consumeRunSeed,
  peekRunSeed,
  pendingRunSeed,
  seedFor,
} from '../core/runseed.js';
import {
  claimQuest,
  loadQuestBoard,
  recordQuestEvents,
} from '../core/quests.js';
import {
  COINS_PER_SCORE,
  COIN_BUNDLES,
  HEART_PIECES_PER_CONTAINER,
  LOCATIONS,
  MAP_LENGTH,
  MAX_ASCENSION,
  canApplyHeart,
  heartPiecesForBoss,
  heartsFor,
  locationIndex,
  DUEL_FREE_REFRESHES,
  DUEL_LOSS_TROPHIES,
  DUEL_REFRESH_COST,
  DUEL_MATCH_SECONDS,
  DUEL_RESULT_GRACE_SECONDS,
  DUEL_WIN_TROPHIES,
  bundleById,
  loadoutIsLegal,
  packById,
  rollPack,
  runQuestEvents,
  applyDuelDelta,
  boostedCoins,
  duelWeekOf,
  donationIsLegal,
  duelRefreshCost,
  verifyRun,
  isRunSeed,
  duelDayOf,
  duelSecondsCredible,
  DUEL_RANKED_PER_DAY,
  DUEL_ENABLED,
  reviveCost,
  applyXp,
  xpLines,
  GEAR_BY_ID,
  HERO_CLASSES,
  gearLevelOf,
  levelAfterPull,
  upgradeBlock,
  upgradeCost,
  upgradeSpend,
  canSalvage,
  SALVAGE_COPIES_PER_SHARD,
  dealById,
} from '../../shared/engine/index.js';
import type { PulledCard } from '../../shared/engine/economy.js';

export const api = new Hono();

type Who = { userId: string; username: string; postId: string };

/** Every route needs the same three things, and a logged-out visitor has no
 *  profile to read or write - so resolve once and bail here rather than in each
 *  handler. */
const who = (): Who | null => {
  const { userId, username, postId } = context;
  if (!userId || !postId) return null;
  return { userId, username: username ?? 'anonymous', postId };
};

const unauthorised = (c: HonoContext) =>
  c.json<ErrorResponse>(
    { status: 'error', message: 'Log in to Reddit to play Gearlink.' },
    401
  );

/** Any thrown error becomes JSON the client can show. A player whose last
 *  write is still landing gets a 409 to retry, not a failure. */
api.onError((err, c) => {
  if (err instanceof BusyError)
    return c.json<ErrorResponse>(
      { status: 'error', message: err.message },
      409
    );
  console.error('api route failed: ' + String(err));
  return c.json<ErrorResponse>(
    { status: 'error', message: 'Something went wrong. Try again.' },
    500
  );
});

/**
 * Every route that writes a player's profile runs holding that player's lock
 * (see core/lock.ts): handlers read, compute and write back absolute numbers,
 * and two of them interleaving would write over each other's result.
 */
const locked: MiddlewareHandler = async (c, next) => {
  const me = who();
  if (!me) return unauthorised(c);
  await withProfileLock(me.userId, next);
};

/**
 * While duels are switched off the client only greys them out - the routes
 * have to refuse too, or a script could still farm trophies (and the league's
 * gem prizes) through a mode nobody can see. Dismissing an old prize notice
 * stays open.
 */
api.use('/duel/*', async (c, next) => {
  if (!DUEL_ENABLED && c.req.path !== '/api/duel/prize/seen')
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Duels are not open yet.' },
      403
    );
  await next();
});

api.get('/init', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  // Before the profile read: a first read writes the profile, and the visit
  // has to see whether one existed to know if this is a new player.
  await recordVisit(me.userId, me.username);
  // Boot also catches up flair and outfit unlocks: one added to the
  // catalogue since the last visit lands for everyone who already qualifies.
  const booted = loadProfile(me.userId, me.username).then((p) =>
    syncUnlocks(me.userId, p)
  );
  // A failed read only means the post opens like any other.
  const dailyRead = readDailyBattle(me.postId).catch(() => null);
  const [
    profile,
    leaderboard,
    challenger,
    daily,
    isModerator,
    chestWeek,
    solo,
    soloGroup,
    soloAlert,
    streak,
    nextSeed,
  ] = await Promise.all([
    booted,
    getLeaderboard(me.postId, me.userId),
    // A failed read only means the post opens like any other.
    DUEL_ENABLED
      ? readChallengeFoe(me.postId, me.userId, me.username).catch(() => null)
      : Promise.resolve(null),
    dailyRead,
    isModeratorSafe(me.userId),
    readWarChestWeek(me.postId).catch(() => null),
    // A short board: init only needs the viewer's row and the top few.
    getSoloBoard(soloWeekNow(), me.userId, 10),
    getGroupBoard(soloWeekNow(), me.userId).catch(() => null),
    // A failed read only means no "you were passed" notice this visit.
    getSoloAlert(soloWeekNow(), me.userId).catch(() => null),
    loadStreak(me.userId),
    // A new player's first seed has to deal a board the tutorial can teach,
    // and a Daily Battle post deals the day's shared seeds.
    Promise.all([booted, dailyRead]).then(([p, d]) =>
      pendingRunSeed(me.userId, seedFor(p, d))
    ),
  ]);
  return c.json<InitResponse>({
    type: 'init',
    postId: me.postId,
    profile,
    leaderboard,
    challenger,
    daily,
    isModerator,
    warChestPost: chestWeek !== null,
    solo,
    soloGroup,
    soloAlert,
    streak,
    nextSeed,
  });
});

/** The pending battle seed, dealt the way this post deals them. */
const nextSeedFor = async (me: Who) => {
  const [profile, daily] = await Promise.all([
    loadProfile(me.userId, me.username),
    readDailyBattle(me.postId).catch(() => null),
  ]);
  return pendingRunSeed(me.userId, seedFor(profile, daily));
};

/** The pending battle seed, for a client that lost the one it was handed.
 *  The same seed comes back until a run is banked on it. */
api.get('/run/seed', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<RunSeedResponse>({
    type: 'runSeed',
    seed: await nextSeedFor(me),
  });
});

/** The weekly solo leaderboard: this week live, and last week's final table
 *  (whose top players hold this week's titles). */
api.get('/solo', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const week = soloWeekNow();
  const [current, last, group] = await Promise.all([
    getSoloBoard(week, me.userId),
    getSoloBoard(week - 1, me.userId),
    getGroupBoard(week, me.userId),
  ]);
  return c.json<SoloBoardsResponse>({ type: 'solo', current, last, group });
});

/** Last week's leaderboard prize was paid at the reset; this clears its notice. */
api.post('/solo/prize/seen', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  await dismissSoloPrize(me.userId);
  return c.json(profileJson(await loadProfile(me.userId, me.username)));
});

/** The "you were passed" notice has been read. */
api.post('/solo/alert/seen', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  await dismissSoloAlert(me.userId);
  return c.json({ ok: true });
});

api.get('/leaderboard', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<LeaderboardResponse>({
    type: 'leaderboard',
    leaderboard: await getLeaderboard(me.postId, me.userId),
  });
});

/** How long after a Daily Battle's day ends a battle fought on it may still
 *  bank past the player's frontier. */
const DAILY_SUBMIT_GRACE_MS = 2 * 60 * 60 * 1000;

/** A run on a seed that is not the pending one: answered with the seed the
 *  next battle should use, so the client can carry straight on. */
const staleSeed = async (c: HonoContext, me: Who) =>
  c.json<RunSeedErrorResponse>(
    {
      status: 'error',
      message:
        'That battle was already banked or has expired, so it did not count.',
      nextSeed: await nextSeedFor(me),
    },
    409
  );

/**
 * Submit a finished run. The body carries the seed, the loadout and the exact
 * moves; the server replays them through the shared engine and uses ITS score.
 * Nothing the client claims about the outcome is read.
 *
 * The seed has to be the one the server is holding for this player, and
 * banking the run burns it - so a transcript pays out once, and the client
 * never gets to pick (or shop around for) the board it is dealt.
 */
api.post('/run', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);

  const body = (await c.req
    .json()
    .catch(() => null)) as SubmitRunRequest | null;
  if (!body)
    return c.json<ErrorResponse>({ status: 'error', message: 'bad body' }, 400);
  // Checked first and cheaply; the burn itself comes after the replay, so a
  // transcript refused for some other reason leaves the battle open.
  if ((await peekRunSeed(me.userId)) !== body.seed) return staleSeed(c, me);

  const profile = await loadProfile(me.userId, me.username);

  // The loadout has to be gear this account actually owns, or a pack is
  // optional and the strongest cards are free.
  for (const id of body.picked ?? []) {
    if (!(profile.gear[id]! > 0))
      return c.json<ErrorResponse>(
        { status: 'error', message: 'loadout contains gear you do not own' },
        400
      );
  }

  // The map is the server's to hand out: a location past the player's progress
  // is not theirs to fight - except the one a Daily Battle post is fought at,
  // which is open to everyone on that post. The ascension has to be the one the profile
  // records or the replay would score different monsters than were fought.
  const locId = body.locationId ?? LOCATIONS[0]!.id;
  if (!LOCATIONS.some((l) => l.id === locId))
    return c.json<ErrorResponse>(
      { status: 'error', message: 'unknown location' },
      400
    );
  const locIdx = locationIndex(locId);
  /* A daily fight past the player's frontier counts for the post's ladder and
     the coins, but never moves the climb: no unlock, no heart pieces, no
     ascension from a Castle the map has not reached. */
  const beyond = locIdx > profile.progress;
  const daily = await readDailyBattle(me.postId).catch(() => null);
  // Only while the day lasts (plus a grace for a battle begun just before the
  // turn): an old Daily post would otherwise be a standing pass to deep,
  // depth-paid locations the map has not opened.
  const dailyLive =
    daily !== null && Date.now() < daily.endsAt + DAILY_SUBMIT_GRACE_MS;
  if (beyond && !(dailyLive && locId === daily.locationId))
    return c.json<ErrorResponse>(
      { status: 'error', message: 'that location is still locked' },
      400
    );
  if (body.ascension !== profile.ascension)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'ascension mismatch' },
      400
    );
  const hearts = heartsFor(profile.hearts, body.heroClass);
  if (body.hearts !== hearts)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'heart containers mismatch' },
      400
    );
  // Same reason as the hearts: a level the profile does not hold is a forged
  // power boost, and the replay would score it as one.
  const levels = (body.picked ?? []).map((id) =>
    gearLevelOf(profile.gearLevels, id)
  );
  if (
    !Array.isArray(body.levels) ||
    body.levels.length !== levels.length ||
    body.levels.some((l, i) => l !== levels[i])
  )
    return c.json<ErrorResponse>(
      { status: 'error', message: 'gear levels mismatch' },
      400
    );

  const replay = verifyRun({
    seed: body.seed,
    heroClass: body.heroClass,
    picked: body.picked,
    moves: body.moves,
    locationId: locId,
    ascension: profile.ascension,
    hearts,
    levels,
  });
  if (!replay.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'run rejected: ' + replay.reason },
      400
    );
  // Every CONTINUE the transcript spends has to have been bought already.
  if (
    replay.revives > 0 &&
    replay.revives > (await paidRevives(me.userId, body.seed))
  )
    return c.json<ErrorResponse>(
      { status: 'error', message: 'run rejected: unpaid revive' },
      400
    );
  // The point of no return: only the request that burns the seed pays out.
  if (!(await consumeRunSeed(me.userId, body.seed))) return staleSeed(c, me);
  await clearPaidRevives(me.userId, body.seed);

  const { score, payScore, state, won, waveCount } = replay;
  // Fought to its end - won, lost or stuck - rather than quit (or sent with
  // no moves at all). Only those count as battles for quests and the solo
  // board's run minimum.
  const finished = replay.ended !== 'ended';
  // The subreddit's war chest pays every battle a share more while it is full.
  const chestBonusPct = await liveChestBonusPct().catch(() => 0);
  // Coins pay on the score before the revive cut: a revive is paid for once.
  const coinsEarned = boostedCoins(
    Math.floor(payScore / COINS_PER_SCORE),
    chestBonusPct
  );
  const isNewBest = !profile.best || score > profile.best.score;
  const best = isNewBest
    ? {
        score,
        waves: state.wavesCleared,
        chain: state.maxChain,
        hero: body.heroClass,
      }
    : profile.best;

  /* A win opens the NEXT location, and never closes one already open - a
     replayed early location must not walk the map backwards. The Castle is the
     exception: its win is an ascension, so the map starts over one tier up. */
  const isKing = won && !beyond && locIdx === MAP_LENGTH - 1;
  /* Heart pieces drop on a location's FIRST clear this ascension only. The
     frontier is exactly `progress`, so re-fighting somewhere already taken
     pays nothing and the first location cannot be farmed for a bigger pool. */
  const firstClear = won && locIdx === profile.progress;
  const heartPiecesEarned = firstClear ? heartPiecesForBoss(locIdx) : 0;
  const ascended = isKing && profile.ascension < MAX_ASCENSION;
  const ascension = ascended ? profile.ascension + 1 : profile.ascension;
  const progress = isKing
    ? ascended
      ? 0
      : MAP_LENGTH
    : won && !beyond
      ? Math.max(profile.progress, locIdx + 1)
      : profile.progress;

  /* Player level: XP from every attempt, won or lost. Each level-up grants one
     book straight into the packs, saved before the client animates any of it. */
  const lv = applyXp(
    { level: profile.level, xp: profile.xp },
    xpLines({
      won,
      wavesCleared: state.wavesCleared,
      firstClear,
      bestLink: state.maxChain,
    })
  );
  const packs = { ...profile.packs };
  for (const u of lv.result.levelUps) packs[u.book] = (packs[u.book] ?? 0) + 1;
  const isBestLink = state.maxChain > (profile.best?.chain ?? 0);

  await saveProfile(me.userId, {
    coins: profile.coins + coinsEarned,
    best,
    ascension,
    progress,
    heartPieces: profile.heartPieces + heartPiecesEarned,
    level: lv.save.level,
    xp: lv.save.xp,
    ...(lv.result.levelUps.length ? { packs } : {}),
  });
  await qualifyIfRecruit(me.userId, profile.level, lv.save.level);
  await recordRun({
    heroClass: body.heroClass,
    locationId: locId,
    won,
    king: isKing,
    ascended,
  });
  await recordQuestEvents(
    me.userId,
    runQuestEvents({
      finished,
      won,
      king: isKing,
      waves: state.wavesCleared,
      chain: state.maxChain,
      coins: coinsEarned,
    })
  );
  const { isBest, rank } = await recordScore(
    me.postId,
    me.userId,
    {
      username: me.username,
      waves: state.wavesCleared,
      chain: state.maxChain,
      hero: body.heroClass,
    },
    score
  );
  // A battle on a Daily Battle post is what its SHARE button comments.
  if (daily && locId === daily.locationId)
    await recordDailyRun(
      me.userId,
      me.postId,
      {
        day: daily.day,
        score,
        waves: state.wavesCleared,
        waveCount,
        chain: state.maxChain,
        hero: body.heroClass,
        won,
        rank,
      },
      isBest
    ).catch(() => undefined);
  // Every campaign battle feeds the subreddit's weekly solo leaderboard.
  const solo = await recordSoloRun(me.userId, {
    username: me.username,
    hero: body.heroClass,
    chain: state.maxChain,
    locationId: locId,
    score,
    division: profile.soloDiv,
    finished,
  });

  const reloaded = loadProfile(me.userId, me.username).then((p) =>
    syncUnlocks(me.userId, p)
  );
  const [after, leaderboard, soloBoard, soloGroup, nextSeed] =
    await Promise.all([
      reloaded,
      getLeaderboard(me.postId, me.userId),
      getSoloBoard(solo.week, me.userId, 10),
      getGroupBoard(solo.week, me.userId),
      reloaded.then((p) => pendingRunSeed(me.userId, seedFor(p, daily))),
    ]);

  return c.json<SubmitRunResponse>({
    type: 'run',
    score,
    waves: state.wavesCleared,
    chain: state.maxChain,
    coinsEarned,
    chestBonusPct,
    isBest,
    rank,
    won,
    waveCount,
    ascended,
    heartPiecesEarned,
    xp: lv.result,
    isBestLink,
    profile: after,
    leaderboard,
    solo,
    soloBoard,
    soloGroup,
    nextSeed,
  });
});

/** SHARE on a Daily Battle's end screen: the player's best battle on this
 *  post, as a comment from their account. Every outcome but a failed comment
 *  is an answer, not an error - the client says which. */
api.post('/daily/share', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<ShareDailyResponse>({
    type: 'shareDaily',
    outcome: await shareDailyRun(me.userId, me.postId),
  });
});

/**
 * CONTINUE: buy one more revive for the battle in progress. The coins come off
 * here; the revive itself is a move in the transcript, which the run's
 * submission may only spend as many times as this has been paid.
 */
api.post('/run/revive', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as ReviveRunRequest | null;
  const seed = body?.seed;
  if (!isRunSeed(seed))
    return c.json<ErrorResponse>({ status: 'error', message: 'bad body' }, 400);
  // Only the battle still open can be continued - coins spent on one already
  // banked (or banked from another window) would buy nothing.
  if ((await peekRunSeed(me.userId)) !== seed)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'That battle is already over.' },
      400
    );

  const n = await notePaidRevive(me.userId, seed);
  const cost = reviveCost(n - 1);
  const profile = await loadProfile(me.userId, me.username);
  if (cost === null || profile.coins < cost) {
    await releasePaidRevive(me.userId, seed);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          cost === null
            ? 'No more continues this battle.'
            : 'Not enough coins to continue (' + cost + ' coins).',
      },
      400
    );
  }
  await saveProfile(me.userId, { coins: profile.coins - cost });
  await recordSpend(me.userId, me.username, 'revive', 'coins', cost);
  const after = await loadProfile(me.userId, me.username);
  return c.json<ProfileResponse>(profileJson(after, 'Back on your feet.'));
});

/**
 * Spend three pieces on one more container for a class.
 *
 * The class is the caller's to choose and the pool is shared, so the ONLY
 * checks are that the pieces exist and the class is not already capped. The
 * write is a read-modify-write on one profile, which is the same shape every
 * other purchase here uses.
 */
api.post('/hearts/apply', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);

  const body = (await c.req
    .json()
    .catch(() => null)) as ApplyHeartRequest | null;
  const cls = body?.cls;
  if (cls !== 'Hero' && cls !== 'Archer' && cls !== 'Mage')
    return c.json<ErrorResponse>(
      { status: 'error', message: 'unknown hero class' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  const have = heartsFor(profile.hearts, cls);
  if (!canApplyHeart(profile.heartPieces, have))
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          profile.heartPieces < HEART_PIECES_PER_CONTAINER
            ? 'You need ' + HEART_PIECES_PER_CONTAINER + ' heart pieces.'
            : 'This hero is already at full health.',
      },
      400
    );

  const hearts = { ...profile.hearts, [cls]: have + 1 };
  await saveProfile(me.userId, {
    heartPieces: profile.heartPieces - HEART_PIECES_PER_CONTAINER,
    hearts,
  });
  await recordEvent('hearts_applied');
  const after = await loadProfile(me.userId, me.username);
  return c.json<ProfileResponse>(
    profileJson(after, cls + ' gained a heart container.')
  );
});

/**
 * Spend spare copies and coins on one more level for a card.
 *
 * Both costs climb with the level (see engine/upgrade.ts). The card's own copy
 * is never spent, so an upgrade can never take a piece out of a loadout.
 */
api.post('/gear/upgrade', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);

  const body = (await c.req
    .json()
    .catch(() => null)) as UpgradeGearRequest | null;
  const g = GEAR_BY_ID[body?.id ?? ''];
  if (!g)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'unknown gear' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  const owned = profile.gear[g.id] ?? 0;
  const level = gearLevelOf(profile.gearLevels, g.id);
  const cost = upgradeCost(g.rarity, level);
  const shards = profile.shards[g.rarity];
  const block = upgradeBlock(g.rarity, owned, level, profile.coins, shards);
  if (block || !cost)
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          block === 'unowned'
            ? 'You do not own that gear yet.'
            : block === 'copies'
              ? 'You need ' + cost!.copies + ' spare copies or shards.'
              : block === 'coins'
                ? 'You need ' + cost!.coins + ' coins.'
                : 'That gear is already at max level.',
      },
      400
    );

  // The card's own spares pay first; shards of its rarity cover the rest.
  const spend = upgradeSpend(cost, owned);
  await saveProfile(me.userId, {
    gear: { ...profile.gear, [g.id]: owned - spend.copies },
    gearLevels: { ...profile.gearLevels, [g.id]: level + 1 },
    shards: { ...profile.shards, [g.rarity]: shards - spend.shards },
    coins: profile.coins - cost.coins,
  });
  await recordSpend(
    me.userId,
    me.username,
    'gear_upgrade',
    'coins',
    cost.coins
  );
  await recordEvent('gear_upgrades');
  const after = await loadProfile(me.userId, me.username);
  return c.json<ProfileResponse>(
    profileJson(
      after,
      g.name.replace(/^(Warrior|Archer|Mage) /, '') +
        ' reached level ' +
        (level + 1) +
        '.'
    )
  );
});

/** Turn spare copies of a card into a shard of its rarity. The card itself is
 *  never salvaged: it keeps at least one copy, and its level. */
api.post('/gear/salvage', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);

  const body = (await c.req
    .json()
    .catch(() => null)) as SalvageGearRequest | null;
  const g = GEAR_BY_ID[body?.id ?? ''];
  if (!g)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'unknown gear' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  const owned = profile.gear[g.id] ?? 0;
  if (!canSalvage(owned))
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          'You need ' + SALVAGE_COPIES_PER_SHARD + ' spare copies to salvage.',
      },
      400
    );

  await saveProfile(me.userId, {
    gear: { ...profile.gear, [g.id]: owned - SALVAGE_COPIES_PER_SHARD },
    shards: {
      ...profile.shards,
      [g.rarity]: profile.shards[g.rarity] + 1,
    },
  });
  return c.json(
    profileJson(
      await loadProfile(me.userId, me.username),
      '+1 ' + g.rarity + ' shard.'
    )
  );
});

const profileJson = (profile: Profile, message?: string) => {
  const body: ProfileResponse = { type: 'profile', profile };
  if (message !== undefined) body.message = message;
  return body;
};

api.post('/shop/pack', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req.json().catch(() => null)) as BuyPackRequest | null;
  const pack = packById(body?.packId ?? '');
  if (!pack)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'no such pack' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  const balance = pack.cur === 'gems' ? profile.gems : profile.coins;
  if (balance < pack.price)
    return c.json(
      profileJson(
        profile,
        'Not enough ' +
          (pack.cur === 'gems' ? 'gems' : 'coins') +
          ' to open that pack.'
      )
    );

  const packs = {
    ...profile.packs,
    [pack.id]: (profile.packs[pack.id] ?? 0) + 1,
  };
  await saveProfile(me.userId, {
    packs,
    ...(pack.cur === 'gems'
      ? { gems: profile.gems - pack.price }
      : { coins: profile.coins - pack.price }),
  });
  await recordSpend(
    me.userId,
    me.username,
    packSku(pack.id),
    pack.cur === 'gems' ? 'gems' : 'coins',
    pack.price
  );
  return c.json(profileJson(await loadProfile(me.userId, me.username)));
});

api.post('/shop/coins', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as BuyBundleRequest | null;
  const b = bundleById(COIN_BUNDLES, body?.bundleId ?? '');
  if (!b || b.gems === undefined)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'no such bundle' },
      400
    );
  const profile = await loadProfile(me.userId, me.username);
  if (profile.gems < b.gems)
    return c.json(
      profileJson(profile, 'Not enough gems. Gems are bought on the GEMS tab.')
    );
  await saveProfile(me.userId, {
    gems: profile.gems - b.gems,
    coins: profile.coins + b.amount,
  });
  await recordSpend(
    me.userId,
    me.username,
    coinBundleSku(b.id),
    'gems',
    b.gems
  );
  return c.json(
    profileJson(
      await loadProfile(me.userId, me.username),
      '+' + b.amount + ' coins.'
    )
  );
});

/* ---------- daily deals ---------- */

api.get('/shop/deals', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<DealsResponse>({
    type: 'deals',
    board: await loadDealsBoard(me.userId),
  });
});

/**
 * Buy one of today's deals. The client names the slot AND the day it was
 * looking at: a board left open past midnight must not buy whatever the new
 * day put in that slot.
 *
 * A gear deal lands in the collection here and now - the card is named, so
 * there is nothing to reveal. A pack deal goes into the bag like any bought
 * pack, and the client opens it the same way.
 */
api.post('/shop/deal', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req.json().catch(() => null)) as BuyDealRequest | null;
  const board = await loadDealsBoard(me.userId);
  if (typeof body?.dayKey === 'string' && body.dayKey !== board.dayKey)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The deals have refreshed. Take a look!' },
      409
    );
  const deal = dealById(board.deals, body?.dealId ?? '');
  if (!deal)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'no such deal' },
      400
    );
  const profile = await loadProfile(me.userId, me.username);
  const answer = (message: string, b = board, p = profile) =>
    c.json<BuyDealResponse>({ type: 'dealBuy', profile: p, board: b, message });
  if (board.deals.find((d) => d.id === deal.id)?.bought)
    return answer('Already bought today. New deals at midnight UTC.');

  const balance = deal.cur === 'gems' ? profile.gems : profile.coins;
  if (balance < deal.price)
    return answer('Not enough ' + deal.cur + ' for that deal.');
  const spend =
    deal.cur === 'gems'
      ? { gems: profile.gems - deal.price }
      : { coins: profile.coins - deal.price };

  let message: string | undefined;
  let openPackId: string | undefined;
  if (deal.kind === 'gear') {
    const g = GEAR_BY_ID[deal.itemId];
    if (!g)
      return c.json<ErrorResponse>(
        { status: 'error', message: 'that card is no longer sold' },
        400
      );
    const isNew = (profile.gear[g.id] ?? 0) <= 0;
    const gearLevels = { ...profile.gearLevels };
    const lifted = levelAfterPull(
      gearLevelOf(gearLevels, g.id),
      'Bronze',
      isNew
    );
    if (lifted > 1) gearLevels[g.id] = lifted;
    await saveProfile(me.userId, {
      ...spend,
      gear: { ...profile.gear, [g.id]: (profile.gear[g.id] ?? 0) + 1 },
      gearLevels,
    });
    message = isNew
      ? 'New gear: ' + g.name + '!'
      : '+1 copy of ' + g.name + '.';
  } else {
    const pack = packById(deal.itemId);
    if (!pack)
      return c.json<ErrorResponse>(
        { status: 'error', message: 'that pack is no longer sold' },
        400
      );
    await saveProfile(me.userId, {
      ...spend,
      packs: { ...profile.packs, [pack.id]: (profile.packs[pack.id] ?? 0) + 1 },
    });
    openPackId = pack.id;
  }
  await markDealBought(me.userId, board.dayKey, deal.id);
  await recordSpend(
    me.userId,
    me.username,
    dealSku(deal.cur, deal.itemId),
    deal.cur,
    deal.price
  );
  const after = await loadProfile(me.userId, me.username).then((p) =>
    syncUnlocks(me.userId, p)
  );
  const res: BuyDealResponse = {
    type: 'dealBuy',
    profile: after,
    board: await loadDealsBoard(me.userId),
  };
  if (message !== undefined) res.message = message;
  if (openPackId !== undefined) res.openPackId = openPackId;
  return c.json(res);
});

/* Gems are NOT sold here. They come in only through Devvit payments, fulfilled
   in routes/payments.ts off an order Reddit has already taken money for - so
   there is deliberately no endpoint a client can call to grant itself any. */

/** A rolled, uncollected pack. Kept with no expiry until COLLECT takes it: a
 *  roll that could lapse would be a free reroll for anyone who waited. */
const openKey = (userId: string) => `open:${userId}`;

type HeldOpen = { token: string; packId: string; cards: PulledCard[] };

const parseHeld = (raw: string | undefined): HeldOpen | null => {
  if (!raw) return null;
  try {
    const p: unknown = JSON.parse(raw);
    if (
      !p ||
      typeof p !== 'object' ||
      !('token' in p) ||
      typeof p.token !== 'string' ||
      !('packId' in p) ||
      typeof p.packId !== 'string' ||
      !('cards' in p) ||
      !Array.isArray(p.cards)
    )
      return null;
    // The cards were rolled and written by /shop/open itself.
    return { token: p.token, packId: p.packId, cards: p.cards };
  } catch {
    return null;
  }
};

/**
 * Roll a pack's contents and hold them UNREVEALED against a one-shot token.
 * The roll happens here, not on the client, and the cards only land in the
 * collection when COLLECT presents the token back - so a half-watched open
 * cannot half-apply, and a replayed collect cannot duplicate a pull.
 *
 * A roll already held is handed back as it is, whatever pack was asked for:
 * re-opening must show the same cards, never deal new ones.
 */
api.post('/shop/open', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const pending = parseHeld(await redis.get(openKey(me.userId)));
  if (pending)
    return c.json<OpenPackResponse>({
      type: 'openPack',
      packId: pending.packId,
      cards: pending.cards,
      token: pending.token,
    });

  const body = (await c.req.json().catch(() => null)) as OpenPackRequest | null;
  const pack = packById(body?.packId ?? '');
  if (!pack)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'no such pack' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  if ((profile.packs[pack.id] ?? 0) <= 0)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'you have no ' + pack.name },
      400
    );

  // Which hero the pull leans toward is the player's to say: naming another
  // only leans it elsewhere.
  const hero = HERO_CLASSES.find((h) => h === body?.heroClass) ?? null;
  const cards = rollPack(pack, profile.gear, Math.random, hero);
  const token = `${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
  const held: HeldOpen = { token, packId: pack.id, cards };
  await redis.set(openKey(me.userId), JSON.stringify(held));

  return c.json<OpenPackResponse>({
    type: 'openPack',
    packId: pack.id,
    cards,
    token,
  });
});

api.post('/shop/collect', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as CollectPackRequest | null;
  // Burn the token first, and in one step with reading it: a collect that is
  // retried (or doubled) finds nothing to apply, which is what stops a
  // double-grant. A stale token leaves the held roll where it is.
  const held = parseHeld(
    await takeOnce(
      openKey(me.userId),
      (raw) => !!body && parseHeld(raw)?.token === body.token
    )
  );
  if (!held)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'that pack open was already collected' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  if ((profile.packs[held.packId] ?? 0) <= 0)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'pack already spent' },
      400
    );

  // A duplicate stacks on the card as a spare copy - that is what levels it.
  // A card new to the collection arrives at the pack's tier. Both are read off
  // the profile and the pack table now, not off the held cards.
  const tier = packById(held.packId)?.tier ?? 'Bronze';
  const gear = { ...profile.gear };
  const gearLevels = { ...profile.gearLevels };
  for (const card of held.cards) {
    const isNew = (gear[card.id] ?? 0) <= 0;
    gear[card.id] = (gear[card.id] ?? 0) + 1;
    const lifted = levelAfterPull(
      gearLevelOf(gearLevels, card.id),
      tier,
      isNew
    );
    if (lifted > 1) gearLevels[card.id] = lifted;
  }
  const packs = {
    ...profile.packs,
    [held.packId]: Math.max(0, (profile.packs[held.packId] ?? 0) - 1),
  };
  await saveProfile(me.userId, { gear, gearLevels, packs });
  await recordQuestEvents(me.userId, [{ metric: 'packs', amount: 1 }]);
  await recordEvent('packs_opened');
  // The last piece of a gear set unlocks its outfit.
  return c.json(
    profileJson(
      await loadProfile(me.userId, me.username).then((p) =>
        syncUnlocks(me.userId, p)
      )
    )
  );
});

/**
 * Save the duel loadout, and list or delist it in the opponent pool.
 *
 * The five are checked here the same way a run's are: owned, legal, and of the
 * hero's own class. A listed loadout is what OTHER people's lobbies hand their
 * bot, so a forged one would be a forged opponent for everybody.
 */
api.post('/duel/loadout', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as SaveDuelLoadoutRequest | null;
  if (!body || !loadoutIsLegal(body.picked ?? [], body.cls))
    return c.json<ErrorResponse>(
      { status: 'error', message: 'that is not a legal five' },
      400
    );

  const profile = await loadProfile(me.userId, me.username);
  for (const id of body.picked)
    if (!(profile.gear[id]! > 0))
      return c.json<ErrorResponse>(
        { status: 'error', message: 'loadout contains gear you do not own' },
        400
      );

  // Entry is locked for the week: a player already in this week's league can
  // change their five, but saving it never takes them back out.
  const listed = !!body.listed || profile.duelListed;
  await saveProfile(me.userId, {
    duelCls: body.cls,
    duelPicked: body.picked,
    duelListed: listed,
    seenDuelSetup: true,
  });
  if (listed && !profile.duelListed) await recordEvent('league_entries');
  if (listed)
    await listInPool(
      me.userId,
      me.username,
      profile.trophies,
      body.cls,
      body.picked
    );
  else await removeFromPool(me.userId);

  return c.json(profileJson(await loadProfile(me.userId, me.username)));
});

/** Opt in or out without rebuilding. Opting out only hides you from other
 *  people's lobbies - it never stops you duelling. */
api.post('/duel/listed', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as DuelListedRequest | null;
  const profile = await loadProfile(me.userId, me.username);
  const listed = !!body?.listed;
  // No leaving mid-week: hiding a lead from challengers is exactly what the
  // lock exists to stop. Entry lapses by itself at the Monday reset.
  if (!listed && profile.duelListed)
    return c.json(
      profileJson(
        profile,
        "You're in this week's league until the Monday reset."
      )
    );
  if (listed && (!profile.duelCls || profile.duelPicked.length !== 5))
    return c.json(
      profileJson(profile, 'Build a duel loadout before you list it.')
    );

  await saveProfile(me.userId, { duelListed: listed });
  if (listed && !profile.duelListed) await recordEvent('league_entries');
  if (listed)
    await listInPool(
      me.userId,
      me.username,
      profile.trophies,
      profile.duelCls!,
      profile.duelPicked
    );
  else await removeFromPool(me.userId);
  return c.json(profileJson(await loadProfile(me.userId, me.username)));
});

/** The lobby window plus what the next REFRESH will cost. */
const lobbyFor = async (
  userId: string,
  trophies: number,
  refresh: { used: number; cursor: number }
) => {
  const { opponents, padded } = await opponentsInTier(
    userId,
    trophies,
    refresh.cursor
  );
  return {
    opponents,
    padded,
    freeRefreshes: Math.max(0, DUEL_FREE_REFRESHES - refresh.used),
    refreshCost: DUEL_REFRESH_COST,
  };
};

/** Five opponents in the asker's tier, at today's cursor. Reading the lobby
 *  never moves it - only REFRESH does, and that is metered. */
api.get('/duel/opponents', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const [profile, refresh] = await Promise.all([
    loadProfile(me.userId, me.username),
    readRefresh(me.userId),
  ]);
  return c.json<DuelOpponentsResponse>({
    type: 'opponents',
    ...(await lobbyFor(me.userId, profile.trophies, refresh)),
  });
});

/** REFRESH: the first DUEL_FREE_REFRESHES a day are free, every one after
 *  costs DUEL_REFRESH_COST coins. A wallet that cannot cover it gets the
 *  refresh handed back and the lobby left where it was. */
api.post('/duel/refresh', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const now = Date.now();
  const n = await claimRefresh(me.userId, now);
  const cost = duelRefreshCost(n);
  const profile = await loadProfile(me.userId, me.username);
  if (profile.coins < cost) {
    await releaseRefresh(me.userId, now);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'Not enough coins to refresh (' + cost + ' coins).',
      },
      400
    );
  }
  if (cost > 0) {
    await saveProfile(me.userId, { coins: profile.coins - cost });
    await recordSpend(me.userId, me.username, 'duel_refresh', 'coins', cost);
  }
  const cursor = await advanceRefreshCursor(me.userId, now);
  const after = await loadProfile(me.userId, me.username);
  return c.json<DuelRefreshResponse>({
    type: 'refresh',
    profile: after,
    ...(await lobbyFor(me.userId, after.trophies, { used: n, cursor })),
  });
});

/** The snoovatar a challenge post carries. A missing one is not an error - the
 *  card falls back to the duellist's class art. */
const snoovatarOf = async (username: string): Promise<string> => {
  try {
    return (await reddit.getSnoovatarUrl(username)) ?? '';
  } catch {
    return '';
  }
};

/** Challenge posts one player may make per UTC day. Each is a real post in
 *  the subreddit, so an unbounded endpoint would be a spam cannon. */
const CHALLENGE_POSTS_PER_DAY = 3;

/** Share a new loadout as a post, so the challenge reaches people who are not
 *  in the app. Only a LISTED player can post one - a challenge nobody can
 *  answer from the lobby would be an empty invitation. */
api.post('/duel/challenge', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const profile = await loadProfile(me.userId, me.username);
  if (!profile.duelListed || !profile.duelCls)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'list your loadout before challenging' },
      400
    );
  // Counted before posting, so requests racing in together cannot all slip
  // under the cap; handed back if the post itself fails.
  const capKey = `challengeday:${me.userId}:${duelDayOf(Date.now())}`;
  const posted = await redis.incrBy(capKey, 1);
  if (posted === 1) await redis.expire(capKey, 2 * 24 * 60 * 60);
  if (posted > CHALLENGE_POSTS_PER_DAY) {
    await redis.incrBy(capKey, -1);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          'You have posted ' +
          CHALLENGE_POSTS_PER_DAY +
          ' challenges today - try again tomorrow.',
      },
      429
    );
  }
  try {
    const post = await createChallengePost(
      me.userId,
      me.username,
      profile.trophies,
      profile.duelCls,
      profile.duelPicked,
      await snoovatarOf(me.username)
    );
    await recordEvent('challenge_posts');
    return c.json<DuelChallengeResponse>({
      type: 'challenge',
      url: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
    });
  } catch (e) {
    console.error('challenge post failed: ' + String(e));
    await redis.incrBy(capKey, -1).catch(() => undefined);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'could not post that challenge' },
      500
    );
  }
});

/** The duel in progress, as /duel/start stamped it. One per player: starting
 *  another replaces it, so only the latest duel can report. */
const duelKey = (userId: string) => `duel:${userId}`;

/** One more ranked duel today; returns today's count including it. */
const countRankedDuel = async (userId: string, now: number) => {
  const key = `duelday:${userId}:${duelDayOf(now)}`;
  const n = await redis.incrBy(key, 1);
  await redis.expire(key, 2 * 86_400);
  return n;
};

/** Start a duel: a one-shot token, and the server's own start stamp for the
 *  result to be timed against. */
api.post('/duel/start', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const token = `${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffffff).toString(36)}`;
  await redis.set(
    duelKey(me.userId),
    JSON.stringify({ token, startedAt: Date.now() }),
    {
      expiration: new Date(
        Date.now() + (DUEL_MATCH_SECONDS + DUEL_RESULT_GRACE_SECONDS) * 1000
      ),
    }
  );
  return c.json<DuelStartResponse>({ type: 'duelStart', token });
});

/** The start stamp a token was issued with, or null if it is not the one. */
const parseDuelStart = (
  raw: string | undefined,
  token: string
): number | null => {
  if (!raw) return null;
  try {
    const p: unknown = JSON.parse(raw);
    return p &&
      typeof p === 'object' &&
      'token' in p &&
      p.token === token &&
      'startedAt' in p &&
      typeof p.startedAt === 'number'
      ? p.startedAt
      : null;
  } catch {
    return null;
  }
};

/**
 * Duel outcome. A duel runs against a local AI on a real-time clock, so there
 * is no move list to replay - `won` is reported, not verified. It is bounded
 * instead: the trophy delta is fixed, the match is timed by the server from
 * the token /duel/start issued (each token reports once), a "win" faster than
 * a duel can physically be played is refused, and only so many ranked duels
 * a day count.
 */
api.post('/duel/result', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as DuelResultRequest | null;
  if (!body || typeof body.token !== 'string')
    return c.json<ErrorResponse>({ status: 'error', message: 'bad body' }, 400);
  const token = body.token;
  const raw = await takeOnce(
    duelKey(me.userId),
    (r) => parseDuelStart(r, token) !== null
  );
  const startedAt = parseDuelStart(raw, token);
  if (startedAt === null)
    return c.json<ErrorResponse>(
      { status: 'error', message: 'that duel has already been reported' },
      400
    );

  const now = Date.now();
  const seconds = (now - startedAt) / 1000;
  const profile = await loadProfile(me.userId, me.username);
  const credible = duelSecondsCredible(seconds);
  // An implausible win still costs nothing and gains nothing, rather than
  // erroring - the duel is already over on the client either way.
  // Only a player entered in this week's league plays for trophies; anyone
  // else's duel is a friendly one. Otherwise a lead could be kept by duelling from
  // outside the pool, where nobody can challenge it. Past the day's cap a duel
  // is friendly too.
  const ranked =
    credible &&
    profile.duelListed &&
    (await countRankedDuel(me.userId, now)) <= DUEL_RANKED_PER_DAY;
  const delta = !ranked
    ? 0
    : body.won
      ? DUEL_WIN_TROPHIES
      : -DUEL_LOSS_TROPHIES;
  // Held inside the current tier: crossing a tier line only happens at the
  // weekly reset, from level 3 up or level 1 down.
  const trophies = applyDuelDelta(profile.trophies, delta);
  await saveProfile(me.userId, { trophies });
  // The pool is scored by trophies, so a result that moves them has to move the
  // band this player is matched in - otherwise a climber keeps being offered to
  // the rung they left.
  if (trophies !== profile.trophies) await syncPoolScore(me.userId, trophies);
  // Quests count the same bounded result the trophies do: an implausible
  // duel advances neither, and nor does a friendly one, which has no daily
  // cap to bound a reported win.
  if (ranked) await countDuel(me.userId);
  if (credible) await recordDuel(ranked, !!body.won);
  if (ranked)
    await recordQuestEvents(me.userId, [
      { metric: 'duels', amount: 1 },
      { metric: 'duelWins', amount: body.won ? 1 : 0 },
    ]);
  const after = await loadProfile(me.userId, me.username);
  return c.json(profileJson(await syncUnlocks(me.userId, after)));
});

/**
 * What this post's inline view should draw. A challenge post answers with the
 * duellist who made it; every other GearLink post answers with null and gets
 * the plain splash. Deliberately unauthenticated: the feed shows this card to
 * logged-out visitors too, and it exposes nothing the post title does not.
 */
api.get('/challenge', async (c) => {
  const { postId, username, userId } = context;
  if (!postId)
    return c.json<ChallengeResponse>({
      type: 'challengeCard',
      card: null,
      poster: null,
      chest: null,
      viewer: null,
    });
  // The reader fills the open side of the plate, so they are looked up with
  // the card. A logged-out visitor has no handle and gets no face, which the
  // card already draws as the anonymous seat.
  const [card, poster, chestWeek, avatar, isModerator] = await Promise.all([
    // While duels are off a challenge post made earlier opens like any other
    // post, rather than inviting readers into a mode they cannot play.
    DUEL_ENABLED ? readChallengeCard(postId) : Promise.resolve(null),
    readPoster(postId),
    readWarChestWeek(postId).catch(() => null),
    username ? snoovatarOf(username) : Promise.resolve(''),
    isModeratorSafe(userId),
  ]);
  // A War Chest post draws its own week's chest and the reader's wallet, so
  // giving can happen right there in the feed.
  const chest =
    chestWeek === null
      ? null
      : {
          chest: await loadWarChest(userId, chestWeek),
          ended: chestWeek < duelWeekOf(Date.now()),
          coins: userId ? await peekCoins(userId) : null,
        };
  return c.json<ChallengeResponse>({
    type: 'challengeCard',
    card,
    poster: card ? null : poster,
    chest,
    viewer: username ? { username, avatar, isModerator } : null,
  });
});

/** The weekly prize was paid at the reset; this only clears its notice. */
api.post('/duel/prize/seen', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  await dismissPrize(me.userId);
  return c.json(profileJson(await loadProfile(me.userId, me.username)));
});

/** The two coaching flows are each seen once per ACCOUNT, not once per device. */
api.post('/ftue/seen', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req.json().catch(() => null)) as {
    which?: string;
  } | null;
  if (body?.which === 'duel')
    await saveProfile(me.userId, { seenDuelFtue: true });
  else if (body?.which === 'duelSetup')
    await saveProfile(me.userId, { seenDuelSetup: true });
  else if (body?.which === 'fight')
    await saveProfile(me.userId, { seenFtueFight: true });
  else {
    // Counted once per account: the coaching can be replayed, the first
    // finish only happens once.
    const seen = await redis.hGet(profileKey(me.userId), 'seenFtue');
    await saveProfile(me.userId, { seenFtue: true });
    if (seen !== '1') await recordEvent('ftue_done');
  }
  return c.json(profileJson(await loadProfile(me.userId, me.username)));
});

/* ---------- quests ---------- */

api.get('/quests', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<QuestsResponse>({
    type: 'quests',
    board: await loadQuestBoard(me.userId),
  });
});

/** Pay out one finished quest. Progress is the server's own count, so the only
 *  thing the client names is which quest. */
api.post('/quests/claim', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as ClaimQuestRequest | null;
  const res = await claimQuest(me.userId, me.username, body?.questId ?? '');
  if (!res.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: res.message },
      400
    );
  await recordQuestClaim(body?.questId ?? '');
  const [profile, board] = await Promise.all([
    loadProfile(me.userId, me.username),
    loadQuestBoard(me.userId),
  ]);
  return c.json<ClaimQuestResponse>({
    type: 'questClaim',
    profile,
    board,
    message: res.message,
  });
});

/* ---------- daily login streak ---------- */

/** Pay today's login reward. The day and the streak are the server's own, so
 *  the client names nothing. */
api.post('/streak/claim', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const res = await claimDailyStreak(me.userId, me.username);
  if (!res.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: res.message },
      400
    );
  const [profile, streak] = await Promise.all([
    loadProfile(me.userId, me.username),
    loadStreak(me.userId),
  ]);
  await recordStreakClaim(streak.count);
  return c.json<StreakClaimResponse>({
    type: 'streakClaim',
    profile,
    streak,
    rewards: res.rewards,
    milestone: res.milestone,
    message: res.message,
  });
});

/* ---------- invite a friend ---------- */

api.get('/referral', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<ReferralResponse>({
    type: 'referral',
    board: await loadReferralBoard(me.userId, me.username),
  });
});

/** The app was opened from someone's invite link: attach the reader to them
 *  if they are new here. Every refusal is a quiet 200 - the reader did
 *  nothing wrong by opening a link, and there is nothing to show them. */
api.post('/referral/attach', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = await c.req
    .json<Partial<ReferralAttachRequest>>()
    .catch((): Partial<ReferralAttachRequest> => ({}));
  const data = typeof body.data === 'string' ? body.data.slice(0, 1024) : '';
  const res = await attachReferral(me.userId, me.username, data);
  const profile = await loadProfile(me.userId, me.username);
  return c.json<ReferralAttachResponse>({
    type: 'referralAttach',
    outcome: res.outcome,
    inviter: res.inviter,
    profile,
    message: res.message,
  });
});

/** Pay everything the player's recruits have earned so far. */
api.post('/referral/claim', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const res = await claimReferralRewards(me.userId, me.username);
  if (!res.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: res.message },
      400
    );
  const [board, profile] = await Promise.all([
    loadReferralBoard(me.userId, me.username),
    loadProfile(me.userId, me.username).then((p) => syncUnlocks(me.userId, p)),
  ]);
  return c.json<ReferralClaimResponse>({
    type: 'referralClaim',
    board,
    profile,
    message: res.message,
  });
});

/* ---------- flair ---------- */

/** Wear an unlocked flair in the subreddit, or null to take it off. The unlock
 *  is the server's own record, so the only thing the client names is which. */
api.post('/flair/equip', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as EquipFlairRequest | null;
  // A missing id is a bad body, not a request to strip the player's flair.
  const flairId = body?.flairId;
  if (flairId !== null && typeof flairId !== 'string')
    return c.json<ErrorResponse>({ status: 'error', message: 'bad body' }, 400);
  const profile = await loadProfile(me.userId, me.username);
  const res = await equipFlair(me.userId, me.username, profile, flairId);
  if (!res.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: res.message },
      400
    );
  return c.json(
    profileJson(await loadProfile(me.userId, me.username), res.message)
  );
});

/* ---------- outfits ---------- */

/** Wear an owned outfit. The class is the outfit's own, so the only thing the
 *  client names is which. */
api.post('/skin/equip', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req
    .json()
    .catch(() => null)) as EquipSkinRequest | null;
  if (typeof body?.skinId !== 'string')
    return c.json<ErrorResponse>({ status: 'error', message: 'bad body' }, 400);
  const profile = await loadProfile(me.userId, me.username);
  const res = await equipSkin(me.userId, profile, body.skinId);
  if (!res.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: res.message },
      400
    );
  return c.json(
    profileJson(await loadProfile(me.userId, me.username), res.message)
  );
});

/** Buy a shop-exclusive outfit with gems, and wear it straight away. */
api.post('/skin/buy', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body = (await c.req.json().catch(() => null)) as BuySkinRequest | null;
  if (typeof body?.skinId !== 'string')
    return c.json<ErrorResponse>({ status: 'error', message: 'bad body' }, 400);
  const profile = await loadProfile(me.userId, me.username);
  const res = await buySkin(me.userId, profile, body.skinId);
  // Short on gems is an answer, not a fault: the wallet comes back with it.
  if (!res.ok) return c.json(profileJson(profile, res.message));
  await recordSpend(
    me.userId,
    me.username,
    skinSku(body.skinId),
    'gems',
    res.price ?? 0
  );
  return c.json(
    profileJson(await loadProfile(me.userId, me.username), res.message)
  );
});

/* ---------- war chest ---------- */

api.get('/warchest', async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  return c.json<WarChestResponse>({
    type: 'warChest',
    chest: await loadWarChest(me.userId),
  });
});

/** Give coins to the subreddit's war chest. The amount is the only thing the
 *  client names; the wallet and the chest are both the server's. */
api.post('/warchest/donate', locked, async (c) => {
  const me = who();
  if (!me) return unauthorised(c);
  const body: unknown = await c.req.json().catch(() => null);
  const amount =
    body && typeof body === 'object' && 'amount' in body ? body.amount : null;
  if (typeof amount !== 'number' || !donationIsLegal(amount))
    return c.json<ErrorResponse>(
      { status: 'error', message: 'not a donation the chest takes' },
      400
    );
  // Giving from the feed can be someone's first touch of the game, so it
  // counts as a visit before the profile read writes one.
  await recordVisit(me.userId, me.username);
  const profile = await loadProfile(me.userId, me.username);
  const res = await donate(me.userId, me.username, profile, amount);
  if (!res.ok)
    return c.json<ErrorResponse>(
      { status: 'error', message: res.message },
      400
    );
  await recordSpend(me.userId, me.username, 'warchest', 'coins', amount);
  const [after, chest] = await Promise.all([
    loadProfile(me.userId, me.username).then((p) => syncUnlocks(me.userId, p)),
    loadWarChest(me.userId),
  ]);
  return c.json<DonateResponse>({
    type: 'warChestDonate',
    chest,
    profile: after,
    message: res.message,
  });
});
