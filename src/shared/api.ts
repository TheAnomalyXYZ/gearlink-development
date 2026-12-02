import type { HeroClass } from './engine/types.js';
import type { Shards } from './engine/upgrade.js';
import type { Hearts } from './engine/hearts.js';
import type { PulledCard } from './engine/economy.js';
import type { Deal } from './engine/deals.js';
import type { DuelFoe } from './engine/duel.js';
import type { SeasonPrize } from './engine/season.js';
import type { SoloPrize, SoloTierId, SoloTitle } from './engine/solo.js';
import type { DivisionId } from './engine/division.js';
import type { QuestPeriod, QuestReward } from './engine/quests.js';
import type { XpResult } from './engine/level.js';
import type { StreakView } from './engine/streak.js';

/** Everything the client needs to boot: who the player is, what they own, and
 *  where this post's ladder currently stands. */
export type Profile = {
  username: string;
  coins: number;
  gems: number;
  /** Gems still owed from a refunded purchase whose gems were already spent.
   *  Gems earned or bought later pay this off before they reach `gems`. */
  gemDebt?: number;
  trophies: number;
  /** cardId -> copies owned. Copies past the first are spare, and spare
   *  copies plus coins are what level a card up. */
  gear: Record<string, number>;
  /** cardId -> gear level. A card missing here is level 1. */
  gearLevels: Record<string, number>;
  /** Salvaged copies, by rarity: each stands in for a missing copy when any
   *  card of that rarity levels up. */
  shards: Shards;
  /** packId -> unopened count. */
  packs: Record<string, number>;
  best: BestRun | null;
  /** How many times The King has fallen. Scales every battle on the map. */
  ascension: number;
  /** Unspent heart pieces. A shared pool: three of them buy one container for
   *  whichever class you choose. */
  heartPieces: number;
  /** Heart containers applied, PER CLASS - building a hero up is a choice, so
   *  swapping class does not carry the pool with it. */
  hearts: Hearts;
  /** How far along the map this ascension has got: locations 0..progress are
   *  open, and progress === LOCATIONS.length means the map is finished. */
  progress: number;
  /** Whether this account has been shown the first-run coaching. */
  seenFtue: boolean;
  /** Whether its first half - the tutorial fight - is done. A new player is
   *  dropped straight into that fight; the map and the build come after. */
  seenFtueFight: boolean;
  seenDuelFtue: boolean;
  /** Whether the duel SETUP flow (hero, five, opt-in) has been walked once. */
  seenDuelSetup: boolean;
  /** The duel loadout, kept apart from the run one so climbing the ladder
   *  never means rebuilding the run you like. Null until it is first built. */
  duelCls: HeroClass | null;
  duelPicked: string[];
  /** Listed in the opponent pool: other players can draw you as a foe. Opting
   *  out does not stop you duelling, it only hides you from their lobbies. */
  duelListed: boolean;
  /** Duels reported this week - the weekly prize needs SEASON_MIN_DUELS. */
  duelWeekDuels: number;
  /** Last week's league prize, already paid, until the notice is dismissed. */
  duelPrize: SeasonPrize | null;
  /** Last week's leaderboard prize, already paid, until the notice is
   *  dismissed. */
  soloPrize: SoloPrize | null;
  /** The weekly division this player plays their group in. */
  soloDiv: DivisionId;
  /** The leaderboard title this player holds this week, or null. Its flair is
   *  in `flairs` for exactly as long as this is set. */
  soloTitle: SoloTitle | null;
  /** Ids of the subreddit flairs this player has unlocked, kept for good. */
  flairs: string[];
  /** The unlocked flair this player chose to wear, or null for none. */
  flair: string | null;
  /** Ids of the hero outfits this player has unlocked, kept for good. Each
   *  class's Classic look is free and never listed. */
  skins: string[];
  /** The outfit each class wears. A class missing here wears its Classic. */
  skinWorn: Partial<Record<HeroClass, string>>;
  /** Coins this player has given to the subreddit's war chest, over all weeks. */
  donated: number;
  /** Friends this player invited who went on to reach QUALIFY_LEVEL. */
  recruits: number;
  /** Player level, fed by XP from every location attempt. */
  level: number;
  /** XP into the current level. */
  xp: number;
};

export type BestRun = {
  score: number;
  waves: number;
  chain: number;
  hero: HeroClass;
};

export type LeaderboardEntry = {
  rank: number;
  username: string;
  score: number;
  waves: number;
  chain: number;
  hero: HeroClass;
  /** True for the row belonging to the player asking. */
  isYou: boolean;
};

/** One row of the weekly solo leaderboard. */
export type SoloEntry = {
  /** 1-based. 0 for a player who has run this week but not scored yet. */
  rank: number;
  username: string;
  /** Every location's best battle score this week, added up. */
  points: number;
  hero: HeroClass;
  /** Longest link this week. */
  chain: number;
  /** Battles banked this week - a prize needs SOLO_MIN_RUNS. */
  runs: number;
  isYou: boolean;
};

/** One week of the solo leaderboard. */
export type SoloBoard = {
  week: number;
  startsAt: number;
  /** The Monday reset that closes it, in ms. */
  endsAt: number;
  /** Players on the ladder. */
  players: number;
  entries: SoloEntry[];
  /** The viewer's own row, even when it is below the shown rows. */
  you: SoloEntry | null;
  /** The rows either side of the viewer's, wherever they sit. */
  above: SoloEntry | null;
  below: SoloEntry | null;
  /** The next tier up from the viewer's place, and what reaching it takes. */
  chase: SoloChase | null;
};

/** A tier the viewer can still climb into: the rank that earns it and the
 *  points whoever holds that rank has now. */
export type SoloChase = { tier: SoloTierId; rank: number; points: number };

/** Who passed the viewer in their group since they last played or looked -
 *  the reason to come back and take the place again. Ranks are the group's. */
export type SoloAlert = {
  week: number;
  /** Newest first, at most three. */
  passers: string[];
  /** Everyone who passed, for "and 4 others". */
  count: number;
  rank: number | null;
  players: number;
  /** Whoever now sits directly above, and the points to pass them. */
  above: { username: string; gap: number } | null;
};

/** What one banked battle did to the viewer's week. */
export type SoloRunResult = {
  week: number;
  points: number;
  /** How much this run raised the week - only what it beat a location's best by. */
  gained: number;
  rank: number | null;
  players: number;
  /** The same, in the player's group. */
  groupRank: number | null;
  groupSize: number;
};

/** A player's group this week, in full. */
export type SoloGroupBoard = {
  week: number;
  div: DivisionId;
  /** 1-based within the division, for "GROUP 3". */
  group: number;
  endsAt: number;
  /** Players in the group who have scored. */
  size: number;
  entries: SoloEntry[];
  you: SoloEntry | null;
  /** The last rank that promotes and the first rank that drops; 0 for a
   *  zone the group does not have. */
  promote: number;
  demote: number;
};

export type SoloBoardsResponse = {
  type: 'solo';
  current: SoloBoard;
  last: SoloBoard;
  /** Null until the viewer's first run this week seats them. */
  group: SoloGroupBoard | null;
};

/** A Daily Battle post's fight: its number, the location it is fought at,
 *  and when it closes (the UTC midnight after its day, in ms). */
export type DailyBattle = { day: number; locationId: string; endsAt: number };

export type InitResponse = {
  type: 'init';
  postId: string;
  profile: Profile;
  leaderboard: LeaderboardEntry[];
  /** The duellist who made this post, when it is a challenge post the reader
   *  did not make themself. Opening it goes straight to the duel. */
  challenger: DuelFoe | null;
  /** The Daily Battle this post holds, when it is one. Opening it goes
   *  straight to that fight, even past the reader's own climb. */
  daily: DailyBattle | null;
  /** Moderators of the subreddit get the admin panel in settings. */
  isModerator: boolean;
  /** True on a War Chest post: opening it goes straight to the chest. */
  warChestPost: boolean;
  /** This week's solo leaderboard, for the floating button's badge. */
  solo: SoloBoard;
  /** The viewer's group this week, if they are seated in one. */
  soloGroup: SoloGroupBoard | null;
  /** Players who passed the viewer in their group, if any did. */
  soloAlert: SoloAlert | null;
  /** The daily login streak, and whether today's reward is waiting. */
  streak: StreakView;
  /** The seed the next battle must be fought on. The server owns it, so it is
   *  handed over ahead of time and a battle starts without a round trip. */
  nextSeed: number;
};

/** The pending battle seed, for a client that does not hold one. */
export type RunSeedResponse = { type: 'runSeed'; seed: number };

/** What SHARE did: commented, found it already done, or found no battle on
 *  the post to tell of yet. */
export type ShareOutcome = 'shared' | 'already' | 'nothing';
export type ShareDailyResponse = { type: 'shareDaily'; outcome: ShareOutcome };

/** A finished run, as the client played it. The server re-runs the moves; the
 *  client never reports its own score. */
export type SubmitRunRequest = {
  seed: number;
  heroClass: HeroClass;
  picked: string[];
  moves: number[][];
  /** Which location was fought. */
  locationId: string;
  /** The ascension the client played at. It has to match the profile, or the
   *  replay would be scored against different monsters than were fought. */
  ascension: number;
  /** Heart containers the chosen class has. Checked against the profile. */
  hearts: number;
  /** Each picked piece's gear level, parallel to `picked`. Checked against
   *  the profile. */
  levels: number[];
};

/** CONTINUE: pay for one more revive in the battle with this seed. */
export type ReviveRunRequest = {
  seed: number;
};

export type SubmitRunResponse = {
  type: 'run';
  /** The score the server's replay produced, scaled by map depth and ascension. */
  score: number;
  waves: number;
  chain: number;
  /** Already includes the war chest's bonus. */
  coinsEarned: number;
  /** The war chest bonus this battle was paid at, in percent; 0 for none. */
  chestBonusPct: number;
  isBest: boolean;
  rank: number | null;
  /** The location's boss fell. */
  won: boolean;
  /** How many waves the battle held, for the end screen's "3/4" readout. */
  waveCount: number;
  /** True when this win was The King's: the map resets one ascension higher. */
  ascended: boolean;
  /** Heart pieces the boss dropped. Only a location's FIRST clear this
   *  ascension pays, so a cleared location cannot be farmed. */
  heartPiecesEarned: number;
  /** XP lines, the bar before and after, and the books each level-up granted
   *  (already in the profile's packs). The victory screen animates from it. */
  xp: XpResult;
  /** This run's best link beat the profile's previous best. */
  isBestLink: boolean;
  profile: Profile;
  leaderboard: LeaderboardEntry[];
  /** What the battle did on the weekly solo leaderboard. */
  solo: SoloRunResult;
  soloBoard: SoloBoard;
  soloGroup: SoloGroupBoard | null;
  /** The seed for the battle after this one. */
  nextSeed: number;
};

/** A run refused because its seed is not the pending one - banked already
 *  (another window, a retry) or expired. Carries the seed to fight on next. */
export type RunSeedErrorResponse = ErrorResponse & { nextSeed: number };

/** Spend three pieces on one more container for this class. */
export type ApplyHeartRequest = { cls: HeroClass };

export type UpgradeGearRequest = { id: string };

/** Salvage SALVAGE_COPIES_PER_SHARD spare copies of a card into one shard. */
export type SalvageGearRequest = { id: string };

export type BuyPackRequest = { packId: string };
/** `heroClass` is the hero the player is on: the pack leans toward its cards. */
export type OpenPackRequest = { packId: string; heroClass?: HeroClass };

export type OpenPackResponse = {
  type: 'openPack';
  packId: string;
  cards: PulledCard[];
  /** The nonce this open is held under; COLLECT must echo it back. */
  token: string;
};

export type CollectPackRequest = { token: string };

export type BuyBundleRequest = { bundleId: string };

/** A daily deal as the shop shows it: the offer, and whether it is gone. */
export type DealView = Deal & { bought: boolean };

/** Today's deals for the asking player, and when they turn over. */
export type DealsBoard = { dayKey: string; resetAt: number; deals: DealView[] };

export type DealsResponse = { type: 'deals'; board: DealsBoard };

/** `dayKey` is the day the board on screen was drawn for. */
export type BuyDealRequest = { dealId: string; dayKey?: string };

/** A bought deal: the wallet after it, today's board with the slot sold, and
 *  for a pack deal the pack id the client should open straight away. */
export type BuyDealResponse = {
  type: 'dealBuy';
  profile: Profile;
  board: DealsBoard;
  message?: string;
  openPackId?: string;
};

export type SaveDuelLoadoutRequest = {
  cls: HeroClass;
  picked: string[];
  /** Whether to list this loadout in the opponent pool. */
  listed: boolean;
};

export type DuelListedRequest = { listed: boolean };

/** One lobby row. `isYou` never appears here - the pool excludes the asker. */
export type DuelOpponentsResponse = {
  type: 'opponents';
  opponents: DuelFoe[];
  /** True when the pool had nobody close and the list was padded with bots. */
  padded: boolean;
  /** Free REFRESHes left today. At 0, each one costs `refreshCost` coins. */
  freeRefreshes: number;
  refreshCost: number;
};

/** REFRESH: the next window, and the wallet it may have been paid from. */
export type DuelRefreshResponse = Omit<DuelOpponentsResponse, 'type'> & {
  type: 'refresh';
  profile: Profile;
};

export type DuelChallengeResponse = {
  type: 'challenge';
  /** Permalink of the post that was created. */
  url: string;
};

/**
 * What the inline view of a CHALLENGE post draws.
 *
 * Every image url is resolved on the SERVER. The feed view has to stay small -
 * no engine, no card table - so it is handed finished paths rather than the ids
 * it would need the gear and rank tables to turn into art.
 */
export type ChallengeCard = {
  /** Reddit handle, without the u/ prefix. */
  username: string;
  /** Snoovatar, or empty when the account has none - the card then draws
   *  Reddit's default snoo, never the game's class art. */
  avatar: string;
  trophies: number;
  leagueName: string;
  leagueIcon: string;
  /** I, II or III - empty at Knight, which is a single rung. */
  leagueNumeral: string;
  leagueColor: string;
  leagueShade: string;
  /** The duellist's class and the perk line that goes with it. */
  cls: HeroClass;
  heroPerk: string;
  /** Their five, as art plus the orb colour each becomes on the board. */
  gear: { icon: string; tint: string; name: string; effect: string }[];
};

/** The reader of a challenge post, as the card draws them on the open side.
 *  Null when the feed view is being shown to a logged-out visitor, who gets
 *  the anonymous placeholder instead of a face. */
export type ChallengeViewer = {
  /** Reddit handle, without the u/ prefix. */
  username: string;
  /** Snoovatar, or empty when the account has none. */
  avatar: string;
  /** Moderates this subreddit: shows the build chip. */
  isModerator: boolean;
};

/**
 * What the inline view of a Daily Battle post draws: the day's poster. Like
 * the challenge card, every path is finished on the server so the feed view
 * needs no engine.
 */
export type DailyPoster = {
  /** Daily Battle number, counted from the first one. */
  day: number;
  /** Short date for the chip, e.g. "OCT 1". */
  dateLabel: string;
  /** Three-letter UTC weekday of the post's day, e.g. "THU". */
  weekday: string;
  /** When the day's battle closes: the UTC midnight after its day, in ms. */
  endsAt: number;
  /** The foe on the poster, the stage it stands on, and its light. */
  foe: string;
  foeArt: string;
  region: string;
  backdrop: string;
  accent: string;
  tagline: string;
  /** The top of this post's own ladder, best first. Empty when nobody has run.
   *  `avatar` is the player's snoovatar, '' when Reddit has none. */
  top: { username: string; score: number; avatar: string }[];
  /** How many players are on this post's ladder. */
  players: number;
  /** The day's five tile kinds, for the board the poster leads with. */
  tiles: { icon: string; effect: string }[];
};

export type ChallengeResponse = {
  type: 'challengeCard';
  /** Null on any post that is not a challenge. */
  card: ChallengeCard | null;
  /** The day's poster on a Daily Battle post. Null on any other post - a
   *  challenge post draws `card`, and a general post draws the plain splash. */
  poster: DailyPoster | null;
  /** The chest on a War Chest post. Null on any other post. */
  chest: WarChestPost | null;
  /** Who is reading, when Reddit says. Null for a logged-out visitor. */
  viewer: ChallengeViewer | null;
};

export type DuelResultRequest = {
  foe: string;
  /** Reddit user id of the opponent, when it was a listed player. */
  foeId?: string;
  won: boolean;
  /** The one-shot token /duel/start issued. The server times the match from
   *  its own start stamp, so nothing about the clock is the client's. */
  token: string;
};

export type ProfileResponse = {
  type: 'profile';
  profile: Profile;
  message?: string;
};

export type LeaderboardResponse = {
  type: 'leaderboard';
  leaderboard: LeaderboardEntry[];
};

/** One row of the quest board, resolved against this player's progress. */
export type QuestView = {
  id: string;
  period: QuestPeriod;
  title: string;
  blurb: string;
  /** Capped at `target`. */
  progress: number;
  target: number;
  reward: QuestReward;
  claimed: boolean;
  claimable: boolean;
};

export type QuestBoard = {
  /** Sorted: claimable, then in progress, then claimed. */
  daily: QuestView[];
  weekly: QuestView[];
  /** When each set rolls over, in epoch ms (UTC midnight / Monday). */
  dailyResetAt: number;
  weeklyResetAt: number;
};

export type QuestsResponse = { type: 'quests'; board: QuestBoard };

export type ClaimQuestRequest = { questId: string };

export type ClaimQuestResponse = {
  type: 'questClaim';
  profile: Profile;
  board: QuestBoard;
  message: string;
};

export type StreakClaimResponse = {
  type: 'streakClaim';
  profile: Profile;
  streak: StreakView;
  /** Everything the claim paid, milestone included. */
  rewards: QuestReward[];
  /** The streak milestone this claim hit, if any. */
  milestone: number | null;
  message: string;
};

/** One named donor on the war chest. */
export type WarChestDonor = {
  username: string;
  amount: number;
  /** True for the row belonging to the player asking. */
  isYou: boolean;
};

/** This week's war chest, as the asking player sees it. The tiers themselves
 *  are static and live in `shared/engine/warchest.ts`. */
export type WarChest = {
  /** Which week this is, counted the way `duelWeekOf` counts. */
  week: number;
  /** Coins in the chest this week. */
  total: number;
  /** The battle-coin bonus live right now, in percent. */
  bonusPct: number;
  /** What the asking player has given this week. */
  yours: number;
  /** Biggest donors this week, biggest first. */
  top: WarChestDonor[];
  /** How many players have given anything this week. */
  donors: number;
  /** When the chest empties, in epoch ms (Monday 00:00 UTC). */
  resetAt: number;
};

/** What the inline view of a War Chest post draws. */
export type WarChestPost = {
  /** The chest of the week the post was made for. */
  chest: WarChest;
  /** That week is over: the post shows its final tally, and giving goes to
   *  the current week's chest from inside the game. */
  ended: boolean;
  /** The reader's wallet, or null for a logged-out visitor. */
  coins: number | null;
};

export type WarChestResponse = { type: 'warChest'; chest: WarChest };

export type DonateRequest = { amount: number };

export type DonateResponse = {
  type: 'warChestDonate';
  chest: WarChest;
  profile: Profile;
  message: string;
};

/** Wear an unlocked flair in the subreddit, or null to take it off. */
export type EquipFlairRequest = { flairId: string | null };

/** Wear an owned outfit on its own class. */
export type EquipSkinRequest = { skinId: string };

/** Buy a shop-exclusive outfit with gems. */
export type BuySkinRequest = { skinId: string };

export type ErrorResponse = { status: 'error'; message: string };

/** A duel is about to start: the token its result must carry back. */
export type DuelStartResponse = { type: 'duelStart'; token: string };

/* ---------- invite a friend ---------- */

/** One friend who arrived through the asking player's invite link. */
export type Recruit = {
  username: string;
  /** Reached QUALIFY_LEVEL: their reward is (or was) the inviter's. */
  qualified: boolean;
  /** When they arrived, in ms. */
  at: number;
};

/** The asking player's invite sheet. The tuning (gift, milestones, cap) is
 *  static and lives in `shared/engine/referral.ts`. */
export type ReferralBoard = {
  /** Newest first, at most REFERRAL_LIST_MAX. */
  recruits: Recruit[];
  /** Everyone who has arrived through the link, qualified or not. */
  joined: number;
  qualified: number;
  /** Per-recruit rewards paid so far. */
  paidRecruits: number;
  /** `at` of every milestone already claimed. */
  milestones: number[];
  /** Everything waiting to be claimed, merged; empty for nothing. */
  claimable: QuestReward[];
  /** Who invited the asking player, if anyone did. */
  invitedBy: string | null;
};

export type ReferralResponse = { type: 'referral'; board: ReferralBoard };

/** The deep-link data the app was opened with, handed over as-is. */
export type ReferralAttachRequest = { data: string };

/** What opening an invite link did: `attached` pays the welcome gift. The
 *  other outcomes are silent - the link simply does nothing. */
export type ReferralAttachOutcome =
  'attached' | 'already' | 'self' | 'not-new' | 'unknown-inviter' | 'invalid';

export type ReferralAttachResponse = {
  type: 'referralAttach';
  outcome: ReferralAttachOutcome;
  /** The inviter's handle, when attached. */
  inviter: string | null;
  profile: Profile;
  message: string | null;
};

export type ReferralClaimResponse = {
  type: 'referralClaim';
  board: ReferralBoard;
  profile: Profile;
  message: string;
};
