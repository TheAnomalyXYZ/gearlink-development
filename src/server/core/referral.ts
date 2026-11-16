/**
 * Invite a friend, in Redis:
 *
 *   ref:by:{userId}         who invited this player: {by, at}. Set once, kept
 *   ref:list:{userId}       zset of the players this one invited, by arrival
 *   ref:q:{userId}          set once this player has qualified for their inviter
 *   ref:claims:{userId}     ReferralClaims: what the inviter has been paid
 *   profile:{userId}.recruits   qualified recruits, counted on the profile
 *                               so flair can unlock off it like `donated`
 *
 * The rules - who counts as new, what qualifies, what pays - are in
 * `shared/engine/referral.ts`. Nothing here trusts the client beyond the raw
 * deep-link data it was opened with, and that only names an inviter: the
 * server decides whether the reader is new, whether the inviter is a real
 * player, and when the recruit has played enough to count.
 */
import { redis } from '@devvit/web/server';
import type {
  ReferralAttachOutcome,
  ReferralBoard,
  Recruit,
} from '../../shared/api.js';
import {
  ATTACH_WINDOW_MS,
  NO_CLAIMS,
  QUALIFY_LEVEL,
  WELCOME_GIFT,
  decodeInvite,
  referralPayout,
  rewardLabel,
} from '../../shared/engine/index.js';
import type { QuestReward, ReferralClaims } from '../../shared/engine/index.js';
import { loadProfile, profileKey, saveProfile } from './profile.js';
import { PLAYERS_FIRST, PLAYERS_HANDLES, recordEvent } from './stats.js';

const byKey = (userId: string) => `ref:by:${userId}`;
const listKey = (userId: string) => `ref:list:${userId}`;
const qualifiedKey = (userId: string) => `ref:q:${userId}`;
const claimsKey = (userId: string) => `ref:claims:${userId}`;

/** How many recruits the sheet lists. */
const LIST_MAX = 20;

/** SET NX with the winner told apart by read-back, as dailyshare does: the
 *  reply to a refused NX is not something to branch on. */
const setOnce = async (key: string, value: string): Promise<boolean> => {
  const token = value + '#' + String(Math.random());
  await redis.set(key, token, { nx: true });
  return (await redis.get(key)) === token;
};

const handleOf = async (userId: string): Promise<string | null> =>
  (await redis.hGet(PLAYERS_HANDLES, userId)) ?? null;

const readInviter = async (userId: string): Promise<string | null> => {
  const raw = await redis.get(byKey(userId));
  if (!raw) return null;
  try {
    // The stored value carries setOnce's '#token' tail after the JSON.
    const o: unknown = JSON.parse(raw.slice(0, raw.lastIndexOf('#')));
    return o && typeof o === 'object' && 'by' in o && typeof o.by === 'string'
      ? o.by
      : null;
  } catch {
    return null;
  }
};

const readClaims = async (userId: string): Promise<ReferralClaims> => {
  const raw = await redis.get(claimsKey(userId));
  if (!raw) return NO_CLAIMS;
  try {
    const o: unknown = JSON.parse(raw);
    if (!o || typeof o !== 'object') return NO_CLAIMS;
    const paid = 'paidRecruits' in o ? Number(o.paidRecruits) : 0;
    const ms =
      'milestones' in o && Array.isArray(o.milestones) ? o.milestones : [];
    return {
      paidRecruits: Number.isFinite(paid) ? Math.max(0, Math.floor(paid)) : 0,
      milestones: ms.filter((x): x is number => typeof x === 'number'),
    };
  } catch {
    return NO_CLAIMS;
  }
};

const applyRewards = async (
  userId: string,
  username: string,
  rewards: readonly QuestReward[]
): Promise<void> => {
  const p = await loadProfile(userId, username);
  let coins = p.coins;
  let gems = p.gems;
  const packs = { ...p.packs };
  for (const r of rewards) {
    if (r.kind === 'coins') coins += r.amount;
    else if (r.kind === 'gems') gems += r.amount;
    else packs[r.packId] = (packs[r.packId] ?? 0) + 1;
  }
  await saveProfile(userId, { coins, gems, packs });
};

export type AttachResult = {
  outcome: ReferralAttachOutcome;
  inviter: string | null;
  message: string | null;
};

/**
 * Attach the reader to whoever's invite link they opened, and pay the welcome
 * gift - once, for good. Runs holding the reader's profile lock.
 *
 * Only a NEW player attaches: first seen within ATTACH_WINDOW_MS and still
 * short of QUALIFY_LEVEL. The inviter has to be someone who has played here,
 * so a link cannot name an arbitrary account.
 */
export const attachReferral = async (
  userId: string,
  username: string,
  data: string,
  now = Date.now()
): Promise<AttachResult> => {
  const quiet = (outcome: ReferralAttachOutcome): AttachResult => ({
    outcome,
    inviter: null,
    message: null,
  });
  const inviterId = decodeInvite(data);
  if (!inviterId) return quiet('invalid');
  if (inviterId === userId) return quiet('self');
  if (await redis.exists(byKey(userId))) return quiet('already');

  const [first, profile, inviter] = await Promise.all([
    redis.zScore(PLAYERS_FIRST, userId),
    loadProfile(userId, username),
    handleOf(inviterId),
  ]);
  // No first-seen stamp yet means this is the very first open.
  if (first !== undefined && now - first > ATTACH_WINDOW_MS)
    return quiet('not-new');
  if (profile.level >= QUALIFY_LEVEL) return quiet('not-new');
  if (!inviter) return quiet('unknown-inviter');

  // Claimed by NX: two entry points racing on the same open attach once.
  const claimed = await setOnce(
    byKey(userId),
    JSON.stringify({ by: inviterId, at: now })
  );
  if (!claimed) return quiet('already');

  await redis.zAdd(listKey(inviterId), { member: userId, score: now });
  await applyRewards(userId, username, WELCOME_GIFT);
  await recordEvent('referrals_joined');
  return {
    outcome: 'attached',
    inviter,
    message:
      'u/' +
      inviter +
      ' invited you! Welcome gift: ' +
      WELCOME_GIFT.map(rewardLabel).join(', ') +
      '.',
  };
};

/**
 * Called after a run moves the player's level. The first time a recruit
 * reaches QUALIFY_LEVEL, their inviter's count goes up by one. Never fails
 * the run that triggered it.
 */
export const qualifyIfRecruit = async (
  userId: string,
  levelBefore: number,
  levelAfter: number
): Promise<void> => {
  if (levelBefore >= QUALIFY_LEVEL || levelAfter < QUALIFY_LEVEL) return;
  try {
    const inviterId = await readInviter(userId);
    if (!inviterId) return;
    if (!(await setOnce(qualifiedKey(userId), '1'))) return;
    // An increment, not a read-modify-write: it lands on the inviter's
    // profile without their lock, the way war chest donations do.
    await redis.hIncrBy(profileKey(inviterId), 'recruits', 1);
    await recordEvent('referrals_qualified');
  } catch (err) {
    console.error('referral qualify failed: ' + String(err));
  }
};

/** The asking player's invite sheet. */
export const loadReferralBoard = async (
  userId: string,
  username: string
): Promise<ReferralBoard> => {
  const [profile, claims, rows, joined, inviterId] = await Promise.all([
    loadProfile(userId, username),
    readClaims(userId),
    redis
      .zRange(listKey(userId), 0, LIST_MAX - 1, { by: 'rank', reverse: true })
      .catch(() => []),
    redis.zCard(listKey(userId)).catch(() => 0),
    readInviter(userId),
  ]);
  const ids = rows.map((r) => r.member);
  const [names, marks, invitedBy] = await Promise.all([
    ids.length ? redis.hMGet(PLAYERS_HANDLES, ids) : Promise.resolve([]),
    ids.length
      ? redis.mGet(ids.map(qualifiedKey))
      : Promise.resolve([] as (string | null)[]),
    inviterId ? handleOf(inviterId) : Promise.resolve(null),
  ]);
  const recruits: Recruit[] = rows.map((r, i) => ({
    username: names[i] ?? 'someone',
    qualified: !!marks[i],
    at: r.score,
  }));
  return {
    recruits,
    joined,
    qualified: profile.recruits,
    paidRecruits: claims.paidRecruits,
    milestones: [...claims.milestones],
    claimable: referralPayout(profile.recruits, claims)?.rewards ?? [],
    invitedBy,
  };
};

export type ReferralClaimResult =
  { ok: true; message: string } | { ok: false; message: string };

/**
 * Pay everything the inviter's recruits have earned. Runs holding the
 * inviter's profile lock, and the claims record is written BEFORE the
 * rewards land, so a retry after a failure can under-pay but never pay twice.
 */
export const claimReferralRewards = async (
  userId: string,
  username: string
): Promise<ReferralClaimResult> => {
  const [profile, claims] = await Promise.all([
    loadProfile(userId, username),
    readClaims(userId),
  ]);
  const payout = referralPayout(profile.recruits, claims);
  if (!payout) return { ok: false, message: 'Nothing to claim yet.' };
  await redis.set(claimsKey(userId), JSON.stringify(payout.next));
  await applyRewards(userId, username, payout.rewards);
  await recordEvent('referral_claims');
  return {
    ok: true,
    message:
      'Invite rewards: ' + payout.rewards.map(rewardLabel).join(', ') + '.',
  };
};

/** Forget this player's side of invites, as for a fresh account. Their own
 *  recruits stay attached to them; the count lives on the profile hash, which
 *  the reset drops, and is not rebuilt. */
export const resetReferral = async (userId: string): Promise<void> => {
  await redis.del(byKey(userId), qualifiedKey(userId), claimsKey(userId));
};
