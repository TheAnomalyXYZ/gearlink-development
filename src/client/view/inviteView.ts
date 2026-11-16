/**
 * The invite sheet and its strip on the quests screen, as plain data for
 * `Invite.tsx`. The rules are the server's (see `shared/engine/referral.ts`);
 * this only words what it sent.
 */
import type { ViewApp } from './viewApp.js';
import type { AppState } from '../state/appState.js';
import {
  MAX_PAID_RECRUITS,
  PER_RECRUIT_REWARD,
  QUALIFY_LEVEL,
  REFERRAL_MILESTONES,
  WELCOME_GIFT,
  flairById,
  rewardLabel,
} from '../../shared/engine/index.js';
import type { QuestReward } from '../../shared/engine/index.js';
import { rewardIcon } from './leaderboardView.js';
import type { LbReward } from './leaderboardView.js';

export type InviteMilestoneUi = {
  key: number;
  label: string;
  rewards: LbReward[];
  /** A flair it unlocks, named for the row. */
  flair: string;
  state: 'claimed' | 'ready' | 'locked';
};

export type InviteRecruitUi = {
  key: string;
  name: string;
  status: string;
  qualified: boolean;
};

export type InviteUi = {
  show: boolean;
  /** The board has loaded. */
  ready: boolean;
  qualified: number;
  joined: number;
  /** "Each friend who reaches level 5: +50 gems". */
  perRecruit: LbReward[];
  perRecruitNote: string;
  welcome: LbReward[];
  milestones: InviteMilestoneUi[];
  recruits: InviteRecruitUi[];
  invitedBy: string;
  claimable: LbReward[];
  claiming: boolean;
  claimLabel: string;
  /** The strip on the quests screen: a short status, and whether to ring. */
  stripLabel: string;
  alert: boolean;
  open: () => void;
  close: () => void;
  claim: () => void;
  share: () => void;
};

const chips = (rs: readonly QuestReward[]): LbReward[] =>
  rs.map((r) => ({ label: rewardLabel(r), icon: rewardIcon(r) }));

export const inviteUi = (st: AppState, app: ViewApp): InviteUi => {
  const b = st.referral;
  const qualified = b?.qualified ?? st.profile.recruits;
  const claimed = new Set(b?.milestones ?? []);
  const claimable = b?.claimable ?? [];
  const next = REFERRAL_MILESTONES.find((m) => m.at > qualified);
  return {
    // Never over a battle or a duel: like the calendar, a home-screen moment.
    show:
      st.inviteOpen && st.ready && st.phase !== 'battle' && st.phase !== 'duel',
    ready: !!b,
    qualified,
    joined: b?.joined ?? 0,
    perRecruit: chips(PER_RECRUIT_REWARD),
    perRecruitNote:
      'For each friend who reaches level ' +
      QUALIFY_LEVEL +
      ' (first ' +
      MAX_PAID_RECRUITS +
      ')',
    welcome: chips(WELCOME_GIFT),
    milestones: REFERRAL_MILESTONES.map((m) => ({
      key: m.at,
      label: m.at + (m.at === 1 ? ' FRIEND' : ' FRIENDS'),
      rewards: chips(m.rewards),
      flair: m.flairId ? (flairById(m.flairId)?.text ?? '') : '',
      state: claimed.has(m.at)
        ? 'claimed'
        : m.at <= qualified
          ? 'ready'
          : 'locked',
    })),
    recruits: (b?.recruits ?? []).map((r) => ({
      key: r.username + r.at,
      name: 'u/' + r.username,
      status: r.qualified
        ? 'COUNTED'
        : 'PLAYING - LV ' + QUALIFY_LEVEL + ' TO COUNT',
      qualified: r.qualified,
    })),
    invitedBy: b?.invitedBy ? 'You were invited by u/' + b.invitedBy : '',
    claimable: chips(claimable),
    claiming: st.inviteClaiming,
    claimLabel: st.inviteClaiming ? 'CLAIMING...' : 'CLAIM REWARDS',
    stripLabel: claimable.length
      ? 'REWARDS READY!'
      : next
        ? qualified + '/' + next.at + ' TO NEXT BONUS'
        : qualified + ' FRIENDS RECRUITED',
    alert: claimable.length > 0,
    open: app.openInvite,
    close: app.closeInvite,
    claim: app.claimInvite,
    share: app.shareInvite,
  };
};
