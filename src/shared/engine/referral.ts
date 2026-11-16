/**
 * Invite a friend: the rules both ends share.
 *
 * A player's INVITE opens Reddit's share sheet on the post with their user id
 * folded into the link's deep-link data. Whoever opens that link and has never
 * played before is attached to them as a recruit, and gets a welcome gift on
 * the spot. The inviter is paid once the recruit has actually played - reached
 * QUALIFY_LEVEL - so a link spammed at accounts that open the post and leave
 * earns nothing, and an alt has to grind real battles to count.
 *
 * Inviter rewards come in two kinds, both claimed from the invite sheet:
 *   - a per-recruit reward for every qualified recruit, up to MAX_PAID_RECRUITS
 *   - one-off milestone rewards at 1, 3, 5 and 10 qualified recruits
 * Two milestones also unlock subreddit flair (see flair.ts, kind 'recruits').
 *
 * Every number here is a tuning knob; ids are stored against claims, so a
 * retuned milestone keeps its `at` and only its rewards change.
 */
import type { QuestReward } from './quests.js';

/** A recruit counts for their inviter once they reach this player level -
 *  roughly ten battles, won or lost. */
export const QUALIFY_LEVEL = 5;

/** How long after a player is first seen an invite link can still attach
 *  them. Long enough to open the link, poke around and come back tomorrow;
 *  short enough that a veteran cannot be "recruited" by a friend. */
export const ATTACH_WINDOW_MS = 72 * 60 * 60 * 1000;

/** What a newcomer gets for arriving through a friend's link. */
export const WELCOME_GIFT: readonly QuestReward[] = [
  { kind: 'gems', amount: 40 },
  { kind: 'pack', packId: 'bronze' },
];

/** Paid to the inviter for each recruit who qualifies. */
export const PER_RECRUIT_REWARD: readonly QuestReward[] = [
  { kind: 'gems', amount: 50 },
];

/** Past this many, recruits still count toward milestones and flair but the
 *  per-recruit gems stop - a farm of alts tops out. */
export const MAX_PAID_RECRUITS = 25;

export type ReferralMilestone = {
  /** Qualified recruits it takes. Also its id. */
  at: number;
  rewards: readonly QuestReward[];
  /** A flair this milestone unlocks, for the sheet to name. The unlock itself
   *  is the flair catalogue's own rule. */
  flairId?: string;
};

export const REFERRAL_MILESTONES: readonly ReferralMilestone[] = [
  { at: 1, rewards: [{ kind: 'pack', packId: 'silver' }] },
  {
    at: 3,
    rewards: [
      { kind: 'gems', amount: 100 },
      { kind: 'pack', packId: 'gold' },
    ],
    flairId: 'recruiter',
  },
  { at: 5, rewards: [{ kind: 'gems', amount: 200 }] },
  {
    at: 10,
    rewards: [
      { kind: 'gems', amount: 400 },
      { kind: 'pack', packId: 'gold' },
    ],
    flairId: 'warlord',
  },
];

/** What the inviter has already been paid. */
export type ReferralClaims = {
  /** Per-recruit rewards paid so far. */
  paidRecruits: number;
  /** `at` of every milestone already claimed. */
  milestones: readonly number[];
};

export const NO_CLAIMS: ReferralClaims = { paidRecruits: 0, milestones: [] };

export type ReferralPayout = {
  /** Per-recruit rewards this claim pays. */
  recruits: number;
  /** Milestones this claim pays. */
  milestones: number[];
  /** Everything it pays, flattened. */
  rewards: QuestReward[];
  /** The claims record after it. */
  next: ReferralClaims;
};

/** Everything `qualified` recruits have earned that `claims` has not paid,
 *  or null when there is nothing to claim. */
export const referralPayout = (
  qualified: number,
  claims: ReferralClaims
): ReferralPayout | null => {
  const payable = Math.min(Math.max(0, qualified), MAX_PAID_RECRUITS);
  const recruits = Math.max(0, payable - claims.paidRecruits);
  const due = REFERRAL_MILESTONES.filter(
    (m) => m.at <= qualified && !claims.milestones.includes(m.at)
  );
  if (!recruits && !due.length) return null;
  const rewards: QuestReward[] = [];
  for (let i = 0; i < recruits; i++) rewards.push(...PER_RECRUIT_REWARD);
  for (const m of due) rewards.push(...m.rewards);
  return {
    recruits,
    milestones: due.map((m) => m.at),
    rewards: mergeRewards(rewards),
    next: {
      paidRecruits: claims.paidRecruits + recruits,
      milestones: [...claims.milestones, ...due.map((m) => m.at)],
    },
  };
};

/** Coins and gems added up, packs kept one per entry - so ten recruits read
 *  as "+500 gems" rather than ten chips. */
export const mergeRewards = (rs: readonly QuestReward[]): QuestReward[] => {
  let coins = 0;
  let gems = 0;
  const packs: QuestReward[] = [];
  for (const r of rs) {
    if (r.kind === 'coins') coins += r.amount;
    else if (r.kind === 'gems') gems += r.amount;
    else packs.push(r);
  }
  return [
    ...(gems ? [{ kind: 'gems' as const, amount: gems }] : []),
    ...(coins ? [{ kind: 'coins' as const, amount: coins }] : []),
    ...packs,
  ];
};

/* ---------- the link's deep-link data ---------- */

/** Bumped if the payload ever changes shape; old links still parse. */
const SHARE_VERSION = 1;

/** The deep-link data an INVITE carries: just who sent it. */
export const encodeInvite = (userId: string): string =>
  JSON.stringify({ v: SHARE_VERSION, ref: userId });

/** The inviter's user id from a link's deep-link data, or null for data that
 *  is not an invite (another feature's share, junk, nothing). */
export const decodeInvite = (
  data: string | null | undefined
): string | null => {
  if (!data) return null;
  let o: unknown;
  try {
    o = JSON.parse(data);
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object' || !('ref' in o)) return null;
  const ref = o.ref;
  return typeof ref === 'string' && /^t2_[a-z0-9]{1,16}$/i.test(ref)
    ? ref
    : null;
};
