/**
 * Invite a friend: the sheet that shares the invite link and pays what the
 * player's recruits have earned, and the strip on the quests screen that
 * opens it. Pure render off `InviteUi` - every string comes from
 * `inviteView.ts`.
 */
import { RewardChip } from './Leaderboard.js';
import type { InviteMilestoneUi, InviteUi } from './inviteView.js';

const PIXEL = 'VolterTitle,Volter,monospace';
const BODY = 'Volter,ui-monospace,monospace';

const stroked = (size: string, color: string, stroke = 5) => ({
  fontFamily: PIXEL,
  fontSize: size,
  lineHeight: '1',
  color,
  WebkitTextStroke: stroke + 'px #000000',
  paintOrder: 'stroke fill' as const,
});

const panel = {
  alignSelf: 'stretch',
  display: 'flex',
  flexDirection: 'column' as const,
  gap: '6px',
  padding: '8px',
  borderRadius: '4px',
  background: 'rgba(0,0,0,.35)',
};

const caption = {
  fontSize: '8px',
  letterSpacing: '.1em',
  color: '#9DB4D4',
};

const Milestone = ({ m }: { m: InviteMilestoneUi }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      padding: '5px 6px',
      border: '2px solid #000',
      borderRadius: '8px 2px 8px 2px',
      background: m.state === 'ready' ? '#4A4A8A' : '#1D2956',
      boxShadow:
        m.state === 'ready'
          ? '0 0 0 2px #FCE370 inset'
          : '0 -3px 0 0 rgba(0,0,0,.35) inset',
      opacity: m.state === 'claimed' ? 0.45 : 1,
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
      <span
        style={{
          fontFamily: PIXEL,
          fontSize: '12px',
          color: m.state === 'locked' ? '#CBD9EC' : '#FCE370',
        }}
      >
        {m.label}
      </span>
      {m.flair ? (
        <span style={{ fontSize: '7px', color: '#8FE3FF' }}>
          + FLAIR: {m.flair}
        </span>
      ) : null}
    </div>
    <div
      style={{
        marginLeft: 'auto',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: '4px',
      }}
    >
      {m.rewards.map((r, i) => (
        <RewardChip key={i} r={r} />
      ))}
    </div>
    {m.state === 'claimed' ? (
      <span style={{ fontSize: '7px', color: '#AEE45D' }}>DONE</span>
    ) : null}
  </div>
);

const Button = ({
  label,
  onClick,
  primary,
  dim,
}: {
  label: string;
  onClick: () => void;
  primary: boolean;
  dim?: boolean;
}) => (
  <div
    onClick={onClick}
    style={{
      cursor: 'pointer',
      alignSelf: 'stretch',
      minHeight: '42px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: '2px solid #000',
      borderRadius: '8px 2px 8px 2px',
      background: primary ? '#FCE270' : '#B5C0FF',
      boxShadow: primary
        ? '0 -3px 0 0 #FF961D inset, 0 2px 0 0 #FFF inset'
        : '0 -3px 0 0 #7E84E6 inset, 0 2px 0 0 #FFF inset',
      fontFamily: PIXEL,
      fontSize: '16px',
      color: '#000',
      opacity: dim ? 0.6 : 1,
      animation:
        primary && !dim ? 'glClaimBounce 2s ease-in-out infinite' : undefined,
    }}
  >
    {label}
  </div>
);

/** The invite sheet, opened from the quests strip. */
export const InviteNotice = ({
  iv,
  stop,
}: {
  iv: InviteUi;
  stop: (e: { stopPropagation: () => void }) => void;
}) =>
  iv.show ? (
    <div
      onClick={iv.close}
      style={{
        position: 'absolute',
        inset: '0',
        zIndex: '39',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        background: 'rgba(6,12,30,.8)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        onClick={stop}
        className="gl-lb-in"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '340px',
          maxHeight: '100%',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
          boxSizing: 'border-box',
          padding: '18px 14px 14px',
          border: '3px solid #000',
          borderRadius: '12px 4px 12px 4px',
          background: 'linear-gradient(180deg, #2B3A7A 0%, #1D2956 100%)',
          boxShadow: '0 0 0 2px #8FE3FF inset, 0 0 0 4px #000 inset',
          fontFamily: BODY,
        }}
      >
        <div
          onClick={iv.close}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '8px',
            right: '10px',
            cursor: 'pointer',
            fontFamily: PIXEL,
            fontSize: '14px',
            color: '#9DB4D4',
            padding: '2px 4px',
          }}
        >
          X
        </div>
        <div style={{ ...caption, fontSize: '9px', letterSpacing: '.14em' }}>
          INVITE FRIENDS
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
          <span style={stroked('30px', '#8FE3FF', 6)}>{iv.qualified}</span>
          <span style={stroked('14px', '#FFFFFF', 4)}>RECRUITED</span>
        </div>
        {iv.joined > iv.qualified ? (
          <div style={{ fontSize: '8px', color: '#CBD9EC' }}>
            {iv.joined - iv.qualified} more on the way
          </div>
        ) : null}

        <div style={panel}>
          <div style={caption}>YOU GET</div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
            }}
          >
            <span
              style={{ fontSize: '8px', color: '#FFFFFF', lineHeight: 1.5 }}
            >
              {iv.perRecruitNote}
            </span>
            <span style={{ display: 'flex', gap: '4px' }}>
              {iv.perRecruit.map((r, i) => (
                <RewardChip key={i} r={r} />
              ))}
            </span>
          </div>
          <div style={caption}>THEY GET</div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
            }}
          >
            <span
              style={{ fontSize: '8px', color: '#FFFFFF', lineHeight: 1.5 }}
            >
              A welcome gift when they open your link
            </span>
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {iv.welcome.map((r, i) => (
                <RewardChip key={i} r={r} />
              ))}
            </span>
          </div>
        </div>

        <div
          style={{
            alignSelf: 'stretch',
            display: 'flex',
            flexDirection: 'column',
            gap: '5px',
          }}
        >
          <div style={caption}>RECRUIT BONUSES</div>
          {iv.milestones.map((m) => (
            <Milestone key={m.key} m={m} />
          ))}
        </div>

        {iv.recruits.length ? (
          <div style={panel}>
            <div style={caption}>YOUR RECRUITS</div>
            {iv.recruits.map((r) => (
              <div
                key={r.key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '6px',
                  fontSize: '8px',
                }}
              >
                <span style={{ color: '#FFFFFF' }}>{r.name}</span>
                <span style={{ color: r.qualified ? '#AEE45D' : '#9DB4D4' }}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {iv.invitedBy ? (
          <div style={{ fontSize: '7px', color: '#9DB4D4' }}>
            {iv.invitedBy}
          </div>
        ) : null}

        {iv.claimable.length ? (
          <>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '4px',
              }}
            >
              {iv.claimable.map((r, i) => (
                <RewardChip key={i} r={r} />
              ))}
            </div>
            <Button
              label={iv.claimLabel}
              onClick={iv.claim}
              primary
              dim={iv.claiming}
            />
          </>
        ) : null}
        <Button
          label="SHARE INVITE LINK"
          onClick={iv.share}
          primary={!iv.claimable.length}
        />
        <div
          style={{
            fontSize: '7px',
            lineHeight: '1.5',
            color: '#9DB4D4',
            textAlign: 'center',
          }}
        >
          Only new players count. Friends must open your link before they start
          playing.
        </div>
      </div>
    </div>
  ) : null;

/** The quests screen's way into the invite sheet. */
export const InviteStrip = ({ iv }: { iv: InviteUi }) => (
  <div
    onClick={iv.open}
    className={iv.alert ? 'gl-streak-today' : undefined}
    style={{
      cursor: 'pointer',
      flexShrink: '0',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '6px 8px',
      border: '2px solid #000',
      borderRadius: '8px 2px 8px 2px',
      background: 'linear-gradient(180deg, #2B3A7A 0%, #1D2956 100%)',
      boxShadow: iv.alert
        ? '0 0 0 2px #FCE370 inset'
        : '0 0 0 1px #3A4C74 inset',
      fontFamily: BODY,
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
      <span style={{ fontFamily: PIXEL, fontSize: '13px', color: '#8FE3FF' }}>
        INVITE FRIENDS
      </span>
      <span
        style={{ fontSize: '8px', color: iv.alert ? '#AEE45D' : '#9DB4D4' }}
      >
        {iv.stripLabel}
      </span>
    </div>
    <div
      style={{
        marginLeft: 'auto',
        display: 'flex',
        alignItems: 'center',
        minHeight: '26px',
        padding: '0 10px',
        border: '1px solid #000',
        borderRadius: '8px 2px 8px 2px',
        background: iv.alert ? '#FCE270' : '#B5C0FF',
        boxShadow: iv.alert
          ? '0 -2px 0 0 #FF961D inset, 0 2px 0 0 #FFF inset'
          : '0 -2px 0 0 #7E84E6 inset, 0 2px 0 0 #FFF inset',
        fontFamily: PIXEL,
        fontSize: '13px',
        color: '#000',
      }}
    >
      {iv.alert ? 'CLAIM' : 'INVITE'}
    </div>
  </div>
);
