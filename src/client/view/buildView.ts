/**
 * The view model: every string, colour, flag and handler the UI renders.
 *
 * This is the design's `renderVals` - kept as one function on purpose. The app
 * owns state and behaviour, `Screen` owns markup, and this is the single seam
 * between them, so neither side has to know anything about the other.
 */
import type { ViewApp } from './viewApp.js';
import type { QuestReward } from '../../shared/engine/quests.js';
import type {
  Gear,
  HeroPerk,
  RiderKind,
  DuelState,
  RunState,
  SkinDef,
} from '../../shared/engine/index.js';
import type { AppState, GearFilter, ShopTab } from '../state/appState.js';
import type { WarChest } from '../../shared/api.js';
import type { FxEvent } from '../fx/screens.js';
import type { DealTileUi, DealsUi } from './DailyDeals.js';
import {
  AFFIX_BLURB,
  AFFIX_TINT,
  BTN,
  COIN_BUNDLES,
  COIN_ICON,
  DUEL_FTUE_STEPS,
  DUEL_SETUP_STEPS,
  DUEL_HP,
  DUEL_JUNK_MIN_LINK,
  DUEL_LOSS_TROPHIES,
  DUEL_WIN_TROPHIES,
  DUEL_MATCH_SECONDS,
  EFFECT_COLOR,
  EFFECT_ICON,
  EFFECT_LABEL,
  EFFECT_TINTS,
  GEAR,
  GEM_BUNDLES,
  GEM_ICON,
  HEART_PIECE_ICON,
  HEART_PIECES_PER_CONTAINER,
  HP_PER_HEART_CONTAINER,
  MAX_HEART_CONTAINERS,
  heartsFor,
  maxHpFor,
  GRID_COLS,
  GRID_ROWS,
  HERO_CLASSES,
  HERO_PERKS,
  HERO_STATUS,
  INTENT_ICON,
  JUNK_ICON,
  MONSTER_STATUS,
  NO_STATUS,
  PACKS,
  QUESTS,
  FLAIRS,
  GEAR_SETS,
  setPiecesOwned,
  SKINS,
  skinOwned,
  skinUnlockLine,
  skinsFor,
  wornSkin,
  DONATION_AMOUNTS,
  WAR_CHEST_ART,
  WAR_CHEST_TIERS,
  RARITY_ORDER,
  RARITY_OUTLINE,
  RIDERS,
  colOf,
  PRIZE_TABLE,
  SEASON_MIN_DUELS,
  prizeLabel,
  seasonPrizeFor,
  DEMOTE_LEVEL,
  LEAGUES,
  duelSeasonEndsAt,
  foeLoadout,
  leagueOf,
  leagueProgress,
  nextLeague,
  toNextLeague,
  LOCATIONS,
  MAP_ART,
  mapPinUrlFor,
  getGearImageUrl,
  isJunk,
  isSuper,
  junkDamage,
  magnitudeFor,
  IDLE_FRAMES,
  monsterUrlFor,
  orbTypeOf,
  packById,
  bundleBonusPct,
  bookFor,
  xpToNext,
  riderOf,
  rowOf,
  rewardLabel,
  atLevel,
  baseIdOf,
  gearTierOf,
  isPromotion,
  levelLabel,
  spareCopies,
  tierLevelOf,
  tierMaxOf,
  upgradeBlock,
  upgradeCost,
  canSalvage,
  SALVAGE_COPIES_PER_SHARD,
  GEAR_BY_ID,
  TIER_COLOR,
  TIER_LEVELS,
  DUEL_ENABLED,
} from '../../shared/engine/index.js';
import { DEFAULT_SNOO, GEARLINK_ICON, NAV_ICON } from './assets.js';
import { postVm } from './postLayout.js';
import { leaderboardView, rewardIcon } from './leaderboardView.js';
import { streakUi } from './streakView.js';
import { inviteUi } from './inviteView.js';
import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  BOMB_PAL,
  BOMB_TILE,
  EMPTY_PAL,
  JUNK_CRACKED,
  JUNK_PAL,
  liftT,
  paletteFor,
  snapPx,
  stepDelays,
  tileIcon,
  tileVars,
} from './tilePalette.js';
import { crisp, preloadCrisp, setCrispNotify } from './crispIcon.js';
import * as fx from '../fx/fx.js';
import { setScenesNotify, syncPackStage, syncVictory } from '../fx/scenes.js';
import * as fxs from '../fx/screens.js';
import * as gearUp from '../fx/gearUpgrade.js';
import { reviveUi } from './reviveView.js';
import {
  DUEL_SETUP_PHASE,
  FTUE_COPY,
  FTUE_POST_COPY,
  FTUE_DOING,
  FTUE_FIGHT,
  FTUE_LEGEND,
  ftueHalf,
} from '../ftue.js';

/** Every icon a loadout can put on a tile, so crispIcon can upscale them before
 *  the board first draws. */
const loadoutIcons = (lo: (Gear | null | undefined)[]): string[] =>
  (lo || [])
    .filter((g): g is Gear => !!g)
    .map(
      (g) =>
        tileIcon(getGearImageUrl(g.id) || EFFECT_ICON[g.effect] || '', false)[0]
    )
    .concat([BOMB_TILE[0], tileIcon(JUNK_ICON, false)[0]]);
/* ---------- hero pick and loadout: heroes stand as 2D cutouts on the
   tilted world map ---------- */
/** Sprite width, height and the sticker's border, in source px. */
const HS_B: Record<string, readonly [number, number, number]> = {
  Hero: [126, 186, 2],
  Archer: [124, 168, 2],
  Mage: [124, 186, 2],
};
const heroStand = (
  k: string,
  hi: number,
  on: boolean,
  containers: number,
  body: string
) => {
  const [w, h, bb] = HS_B[k] ?? [126, 186, 2];
  return {
    // The worn outfit: every one shares its class's sprite size and sticker.
    body,
    sticker: '/fx/hero-sticker/' + k + '.png',
    ar: w + '/' + h,
    stL: (-bb / w) * 100 + '%',
    stT: (-bb / h) * 100 + '%',
    stW: ((w + 2 * bb) / w) * 100 + '%',
    stH: ((h + 2 * bb) / h) * 100 + '%',
    standT: on
      ? 'translate3d(0,-6%,0) scale(1.12)'
      : 'translate3d(0,4%,0) scale(.86)',
    standO: on ? 1 : 0.8,
    z: on ? 3 : 1,
    dealDelay: hi * 90 + 'ms',
    sway:
      'glHSway ' +
      (on ? 2.6 : 3.4) +
      's ease-in-out ' +
      -hi * 0.9 +
      's infinite',
    float:
      'glHFloat ' +
      (on ? 2.1 : 2.8) +
      's ease-in-out ' +
      -hi * 0.7 +
      's infinite',
    raysO: on ? 1 : 0,
    stickO: on ? 1 : 0,
    shineD: on ? 'block' : 'none',
    tagColor: on ? '#000000' : '#CBD9EC',
    tagBg: on ? '#FCE270' : 'rgba(8,12,24,.8)',
    tagBd: on ? '#000000' : '#3A4C74',
    plateDisplay: on ? 'flex' : 'none',
    pips: Array.from({ length: MAX_HEART_CONTAINERS }, (_, i) => ({
      bg: i < containers ? '#FF5C6C' : '#2A1E33',
      bd: i < containers ? '#FFB0B8' : '#3A2A44',
    })),
  };
};
/** Pixel stars over the hero scenes' night sky. */
const STARFIELD =
  '0.0cqw 8.4cqh 0 0px #CBD9EC,59.8cqw 18.1cqh 0 1px #FFF2B0,3.8cqw 24.5cqh 0 1px #CBD9EC,49.3cqw 1.1cqh 0 1px #CBD9EC,1.3cqw 0.1cqh 0 1px #FFF2B0,25.2cqw 0.5cqh 0 0px #CBD9EC,53.9cqw 15.0cqh 0 0px #CBD9EC,24.8cqw 1.1cqh 0 0px #FFF2B0,78.7cqw 1.8cqh 0 1px #CBD9EC,89.8cqw 4.7cqh 0 0px #FFF2B0,74.1cqw 31.4cqh 0 1px #FFF2B0,95.5cqw 3.5cqh 0 0px #CBD9EC,81.8cqw 5.8cqh 0 0px #CBD9EC,71.3cqw 25.5cqh 0 1px #CBD9EC,46.0cqw 19.6cqh 0 0px #FFF2B0,71.4cqw 12.5cqh 0 0px #CBD9EC,96.0cqw 11.4cqh 0 0px #FFF2B0,84.3cqw 3.5cqh 0 0px #FFF2B0,83.1cqw 21.7cqh 0 0px #CBD9EC,82.3cqw 2.0cqh 0 0px #CBD9EC,48.3cqw 7.8cqh 0 1px #FFF2B0,60.5cqw 28.5cqh 0 1px #FFF2B0,99.8cqw 18.5cqh 0 0px #CBD9EC,5.3cqw 13.5cqh 0 0px #CBD9EC,23.6cqw 12.9cqh 0 0px #FFF2B0,61.2cqw 8.7cqh 0 0px #CBD9EC,46.1cqw 20.6cqh 0 0px #FFF2B0,60.3cqw 11.9cqh 0 0px #FFF2B0,66.4cqw 18.7cqh 0 0px #CBD9EC,47.9cqw 17.3cqh 0 1px #CBD9EC,27.3cqw 25.4cqh 0 1px #FFF2B0,8.1cqw 1.6cqh 0 0px #CBD9EC,54.3cqw 31.6cqh 0 0px #CBD9EC,45.1cqw 0.3cqh 0 1px #FFF2B0,49.9cqw 10.0cqh 0 0px #CBD9EC,77.0cqw 27.4cqh 0 0px #CBD9EC,95.0cqw 3.7cqh 0 0px #CBD9EC,75.6cqw 10.8cqh 0 0px #CBD9EC,37.8cqw 15.8cqh 0 0px #CBD9EC,38.0cqw 31.7cqh 0 0px #CBD9EC';
/** Each location's map sticker and where it sits on the 384x852 map art. */
const HS_PIN: Record<string, readonly [string, number, number, string]> = {
  forest: ['02_Forest', 0.2754, 0.81, '152/128'],
  bridge: ['03_Bridge', 0.769, 0.65, '110/102'],
  caves: ['04_Caves', 0.2097, 0.575, '138/132'],
  ghost: ['05_Ghost_Town', 0.7746, 0.4676, '152/162'],
  mountain: ['06_Mountain', 0.2483, 0.3987, '160/148'],
  castle: ['07_Castle', 0.774, 0.2597, '164/200'],
};
/** The map tilted back like a table, centred on the chosen location. */
const heroScene = (locationId: string) => {
  const [pin, ax, ay, ar] = HS_PIN[locationId] ?? [
    '02_Forest',
    0.2754,
    0.81,
    '152/128',
  ];
  const PW = 170,
    PH = (PW * 852) / 384,
    above = PH * ay;
  return {
    planeL: 'calc(50cqw - ' + (PW * ax).toFixed(2) + 'cqw)',
    planeT: 'calc(36cqh - ' + above.toFixed(2) + 'cqw)',
    planeW: PW + 'cqw',
    planeH: (above + 60).toFixed(2) + 'cqw',
    bgSize: PW + 'cqw ' + PH.toFixed(2) + 'cqw',
    origin: (ax * 100).toFixed(2) + '% ' + above.toFixed(2) + 'cqw',
    map: '/art/PocketKnights/Map/Base.png',
    loc: '/art/PocketKnights/Map/' + pin + '_Active.png',
    locAr: ar,
    stars: STARFIELD,
  };
};
/** The level strip on the map: badge, bar, the next level's book, and the
 *  stack of unopened books (tapping it opens them in turn). */
const levelStrip = (p: {
  level: number;
  xp: number;
  packs: Record<string, number>;
}) => {
  const need = xpToNext(p.level);
  const held = PACKS.filter((k) => (p.packs[k.id] ?? 0) > 0);
  const books = held.reduce((n, k) => n + (p.packs[k.id] ?? 0), 0);
  return {
    lvNum: String(p.level),
    lvTitle: 'Level ' + p.level + ' - ' + p.xp + ' / ' + need + ' XP',
    lvFrac: Math.min(1, p.xp / Math.max(1, need)).toFixed(3),
    lvNextImg: packById(bookFor(p.level + 1))?.img ?? '',
    lvBooks: String(books),
    lvBooksDisplay: books > 0 ? 'flex' : 'none',
    lvStackImg: held[0]?.img ?? '',
  };
};
/**
 * Bring the DOM-only scenes (the pack stage, the victory sequence) in line
 * with the app's state, and point the effect layers' redraw hooks at it.
 * Called after React commits - never from render, which must not touch the
 * page and which StrictMode runs twice.
 */
export const syncScenes = (app: ViewApp): void => {
  const bump = () => app.setState((s) => ({ fxGen: (s.fxGen || 0) + 1 }));
  fx.setRollNotify(bump);
  setScenesNotify(bump);
  syncPackStage(app, fxHelpers());
  syncVictory(app, { ...fxHelpers(), heartIcon: HEART_PIECE_ICON });
};

/** What the FX layer needs from the asset tables. */
const fxHelpers = () => ({
  packById,
  coinIcon: COIN_ICON,
  gemIcon: GEM_ICON,
  gearImage: getGearImageUrl,
  crisp,
  packImg: (id: string) => packById(id)?.img || '',
});
/** The glow layer above the tile face: the cell's own inset shadow would be
 *  hidden under the frame, so the super and arm glows live on their own div. */
const glowOf = (a: string): string =>
  /^glSuper/.test(a)
    ? 'glSuperGlow 1.4s ease-in-out infinite'
    : /^glArm/.test(a)
      ? 'glArmGlow 360ms ease-in forwards'
      : 'none';
/** The combo chips under the board: power x mult = value, shown only while a
 *  full link (3+) is drawn and the monster is not mid-swing. */
const chipsFor = (st: AppState) => {
  const p = st.preview;
  const on = !!(p && p.mult && st.chain.length >= 3 && !st.swing);
  const mx = p && p.mult ? p.mult / 100 : 0;
  const pop = (n: number) =>
    'glChipPop' + (n % 2 ? 'A' : 'B') + ' 220ms cubic-bezier(.3,1.8,.5,1)';
  return {
    chipsDisplay: on ? 'flex' : 'none',
    previewDisplay: on ? 'none' : 'block',
    chipPower: on && p ? String(p.power) : '',
    chipMult: on
      ? '×' + (Number.isInteger(mx) ? mx : mx.toFixed(2).replace(/0$/, ''))
      : '',
    chipRest: on && p ? '= ' + p.val + ' ' + (p.label || '') : '',
    chipExtra: on && p ? p.extra || '' : '',
    chipExtraDisplay: on && p?.extra ? 'block' : 'none',
    chipBombDisplay: on && p?.bomb ? 'flex' : 'none',
    chipPowerAnim: on && p ? pop(p.power ?? 0) : 'none',
    chipMultAnim: on ? pop(st.chain.length) : 'none',
  };
};
/* ---------- the board under a finger ----------
   A drag step moves only the chain and its preview. Everything those two feed
   is built by the functions below, which buildView spreads in and `dragView`
   rebuilds on its own on top of the last full view. */

/** The wave the HUD shows: the fallen monster's, through its death beat. */
const shownWave = (st: AppState, bs: RunState): number =>
  (st.monPhase === 'dying' || st.monPhase === 'combo') && !!st.dying
    ? Math.max(1, bs.wave - 1)
    : bs.wave;

/** Where the link line runs, in the board's 0-100 viewBox. */
const chainPoints = (chain: number[]): string =>
  chain
    .map((i) => {
      const x = ((colOf(i) + 0.5) / GRID_COLS) * 100;
      const y = ((rowOf(i) + 0.5) / GRID_ROWS) * 100;
      return x + ',' + y;
    })
    .join(' ');

/** One tile of a duel board, before its animation. Yours and your foe's are
 *  drawn the same way, off each side's own loadout. */
const duelCell = (v: number, i: number, loadout: Gear[], chainIdx: number) => {
  const junk = isJunk(v);
  const sup = isSuper(v);
  const type = orbTypeOf(v);
  const orb = (loadout[type] || loadout[0])!;
  let ord = 0;
  for (let k = 0; k < type; k++)
    if (loadout[k] && loadout[k]!.effect === orb.effect) ord++;
  const jd = junk ? junkDamage(v) : 0;
  return {
    i,
    ...tileVars(
      junk
        ? jd > 0
          ? JUNK_CRACKED
          : JUNK_PAL
        : sup
          ? BOMB_PAL
          : paletteFor(loadout)[type] || EMPTY_PAL,
      chainIdx >= 0
    ),
    crackDisplay: jd > 0 ? 'block' : 'none',
    icon: crisp(
      tileIcon(
        junk
          ? JUNK_ICON
          : sup
            ? ''
            : getGearImageUrl(orb.id) || EFFECT_ICON[orb.effect] || '',
        sup && !junk
      )[0]
    ),
    bd: chainIdx >= 0 ? '#FFFFFF' : junk ? '#20262F' : 'rgba(0,0,0,.3)',
    scale: chainIdx >= 0 ? liftT(i) : 'none',
    order: chainIdx >= 0 ? String(chainIdx + 1) : '',
    opacity: junk ? (jd > 0 ? 0.7 : 0.85) : 1,
    glowAnim: 'none',
  };
};

/** Your side of a duel: the board, its link line and the readout under it. */
const duelBoard = (app: ViewApp, d: DuelState) => {
  const st = app.state;
  const clearDd = clearDelays(st.clearOrder || []);
  const drop = st.drop;
  const suffix = drop && drop.gen % 2 === 0 ? 'B' : 'A';
  const duelCells = d.me.board.map((v: number, i: number) => {
    const idx = st.chain.indexOf(i);
    const c = duelCell(v, i, d.me.loadout, idx);
    const fell = drop ? drop.dist[i] || 0 : 0;
    const anim =
      st.clearing.indexOf(i) >= 0
        ? 'glClearW 420ms ease-in ' + (clearDd[i] ?? clearDd.last) + 'ms both'
        : st.rejecting.indexOf(i) >= 0
          ? 'glReject 300ms ease-in-out'
          : drop && drop.spawn === i
            ? 'glSpawn' + suffix + ' 520ms ease-out forwards'
            : fell > 0
              ? 'glDrop' +
                suffix +
                Math.min(fell, 5) +
                ' ' +
                (150 + fell * 55) +
                'ms linear ' +
                colOf(i) * 18 +
                'ms both'
              : isSuper(v)
                ? 'glSuper 1.4s ease-in-out infinite'
                : 'none';
    return { ...c, anim, glowAnim: glowOf(anim) };
  });
  return {
    duelCells,
    duelChainPoints: chainPoints(st.chain),
    duelLineOpacity: st.chain.length >= 2 ? 1 : 0,
    duelPreview: st.preview
      ? st.preview.text
      : st.busy
        ? 'RESOLVING...'
        : 'DRAG TO LINK 3+  -  NO TURNS, LINK ANY TIME',
    duelPreviewColor: st.preview
      ? st.preview.color
      : st.busy
        ? '#FFC24B'
        : '#9DB4D4',
  };
};

/** The campaign board, its link line, and the readout and chips under it. */
const battleBoard = (app: ViewApp, bs: RunState) => {
  const st = app.state;
  const loadout = app.loadout();
  const disp = app.waveDisplay(shownWave(st, bs));
  const ftueHint = app.ftueHint();
  const dragging = st.ftueStep === 'drag' && ftueHint !== null;
  const pal3 = paletteFor(loadout);
  const clearD = clearDelays(st.clearOrder || []);
  const cells = bs.board.map((v: number, i: number) => {
    const type = orbTypeOf(v);
    const orb = (loadout[type] || loadout[0])!;
    let ordinal = 0;
    for (let k = 0; k < type; k++)
      if (loadout[k] && loadout[k]!.effect === orb.effect) ordinal++;
    const inChain = st.chain.indexOf(i);
    const sup = isSuper(v);
    const fell = st.drop ? st.drop.dist[i] || 0 : 0;
    const suffix = st.drop && st.drop.gen % 2 === 0 ? 'B' : 'A';
    let anim = 'none';
    let ring = 'none';
    if (st.clearing.indexOf(i) >= 0)
      anim = 'glClearW 420ms ease-in ' + (clearD[i] ?? clearD.last) + 'ms both';
    else if (st.arming.indexOf(i) >= 0) anim = 'glArm 360ms ease-in forwards';
    else if (st.detonating.indexOf(i) >= 0) {
      anim = 'glDetonate 460ms ease-out forwards';
      ring = 'glShock 460ms ease-out forwards';
    } else if (st.blasting.indexOf(i) >= 0)
      anim = 'glBlast 460ms ease-in forwards';
    else if (st.rejecting.indexOf(i) >= 0) anim = 'glReject 300ms ease-in-out';
    else if (st.drop && st.drop.spawn === i)
      anim = 'glSpawn' + suffix + ' 520ms ease-out forwards';
    else if (fell > 0)
      anim =
        'glDrop' +
        suffix +
        Math.min(fell, 5) +
        ' ' +
        (150 + fell * 55) +
        'ms linear ' +
        colOf(i) * 18 +
        'ms both';
    else if (sup) anim = 'glSuper 1.4s ease-in-out infinite';
    // The newest link pops; alternating the name restarts the animation.
    if (
      anim === 'none' &&
      inChain >= 0 &&
      inChain === st.chain.length - 1 &&
      st.chain.length > 1
    )
      anim =
        'glLinkPop' +
        (st.chain.length % 2 ? 'A' : 'B') +
        ' 200ms cubic-bezier(.3,1.6,.5,1)';
    const isHint = dragging && ftueHint.indexOf(i) >= 0;
    return {
      i,
      ...tileVars(sup ? BOMB_PAL : pal3[type] || EMPTY_PAL, inChain >= 0),
      glowAnim: glowOf(anim),
      icon: crisp(
        tileIcon(
          sup ? '' : getGearImageUrl(orb.id) || EFFECT_ICON[orb.effect] || '',
          sup
        )[0]
      ),
      bd: inChain >= 0 ? '#FFFFFF' : isHint ? '#FFF2B0' : 'rgba(0,0,0,.3)',
      scale: inChain >= 0 ? liftT(i) : 'none',
      order: inChain >= 0 ? String(inChain + 1) : '',
      z:
        st.detonating.indexOf(i) >= 0 || st.arming.indexOf(i) >= 0
          ? 5
          : st.clearing.indexOf(i) >= 0 || st.blasting.indexOf(i) >= 0
            ? 3
            : isHint
              ? 4
              : 1,
      ring,
      ringOpacity: ring === 'none' ? 0 : 1,
      cellOpacity: dragging && !isHint ? 0.35 : 1,
      hintAnim: isHint ? 'glHint 1.1s ease-in-out infinite' : 'none',
      hintOpacity: isHint ? 1 : 0,
      anim,
    };
  });

  return {
    cells,
    chainPoints: chainPoints(st.chain),
    // The link line takes the chain's colour and thickens as it grows; at
    // six (a bomb) it goes white-hot and dashed.
    ...(() => {
      const n = st.chain.length;
      const h = n
        ? pal3[orbTypeOf(bs.board[st.chain[0]!]!)] || EMPTY_PAL
        : EMPTY_PAL;
      const hot = n >= 6;
      const w = 8 + Math.min(6, n);
      return {
        chainColor: hot ? '#FFFFFF' : h.rim,
        chainW: String(w),
        chainUnderW: String(w + 4),
        chainGlow: hot
          ? 'drop-shadow(0 0 6px ' + h.rim + ') drop-shadow(0 0 2px #FFFFFF)'
          : 'none',
        chainDash: hot ? '6 4' : '10 6',
      };
    })(),
    lineOpacity: st.chain.length >= 2 ? 1 : 0,
    /* One readout for the whole turn: what a link will do, or WHY the board
         is not taking input. Silence during a resolve read as a dead board. */
    ...(() => {
      const sw = st.swing;
      if (sw === 'attack' || sw === 'heavy') {
        return {
          previewText:
            sw === 'heavy'
              ? 'HEAVY BLOW INCOMING'
              : disp.name.toUpperCase() + ' IS STRIKING',
          previewColor: sw === 'heavy' ? '#FFC24B' : '#FF9EA1',
          boardOpacity: 0.45,
        };
      }
      if (sw === 'landed') {
        const dmg = st.lastSwing || { damage: 0, blocked: 0 };
        return {
          previewText:
            dmg.damage > 0
              ? 'YOU TOOK ' +
                dmg.damage +
                (dmg.blocked > 0 ? '  (' + dmg.blocked + ' BLOCKED)' : '')
              : 'YOUR BLOCK HELD',
          previewColor: dmg.damage > 0 ? '#FF9EA1' : '#89BCFF',
          boardOpacity: 0.45,
        };
      }
      if (st.preview)
        return {
          previewText: st.preview.text,
          previewColor: st.preview.color,
          boardOpacity: 1,
        };
      // The three death beats read as one sentence: the kill, then the wait.
      if (st.monPhase === 'dying')
        return {
          previewText: 'WAVE CLEARED',
          previewColor: '#AEE45D',
          boardOpacity: 0.45,
        };
      if (st.monPhase === 'empty' || st.monPhase === 'spawning') {
        return {
          previewText: 'WAVE ' + bs.wave + ' INCOMING...',
          previewColor: '#FFC24B',
          boardOpacity: 0.45,
        };
      }
      if (st.busy)
        return {
          previewText: 'RESOLVING...',
          previewColor: '#9DB4D4',
          boardOpacity: 0.55,
        };
      return {
        previewText: 'DRAG TO LINK 3+',
        previewColor: '#9DB4D4',
        boardOpacity: 1,
      };
    })(),
    ...chipsFor(st),
  };
};

/** Combo colours climb with the count: gold, then amber, then hot red. */
const comboTint = (n: number): string =>
  n >= 6 ? '#FF6B6B' : n >= 4 ? '#FFC24B' : '#FFF2B0';
/** Where hit `i`'s number lands over the monster: scattered so a flurry reads
 *  as many hits, not one number being replaced. Deterministic per index. */
const STRIKE_SPOTS: readonly (readonly [number, number])[] = [
  [50, 34],
  [30, 22],
  [70, 26],
  [38, 46],
  [64, 44],
  [24, 36],
  [76, 38],
  [46, 16],
];
/** The multi-hit layer over the monster: each hit's number, and the climbing
 *  HITS counter with its running total. */
const strikeFor = (st: AppState, maxHp: number) => {
  const c = st.combo;
  const scale = (v: number) => Math.min(1, v / Math.max(1, maxHp));
  return {
    strikePops: st.strikePops.map((p) => {
      const spot = STRIKE_SPOTS[p.i % STRIKE_SPOTS.length]!;
      const big = p.last && !!c && c.of > 1;
      return {
        key: p.i,
        text: '-' + p.dmg,
        left: spot[0] + '%',
        top: spot[1] + '%',
        color: big ? comboTint(c.of) : '#FFFFFF',
        size: Math.round((big ? 30 : 20) + 14 * scale(p.dmg)) + 'px',
        anim:
          (big ? 'glStrikeBig 900ms' : 'glStrikeNum 620ms') +
          ' cubic-bezier(.2,.9,.3,1) forwards',
      };
    }),
    strikeComboDisplay: c && c.n >= 2 ? 'flex' : 'none',
    strikeComboCount: c ? String(c.n) : '',
    strikeComboColor: c ? comboTint(c.n) : '#FFF2B0',
    strikeComboSize: c ? Math.min(54, 30 + 3 * c.n) + 'px' : '30px',
    // Alternating names so every new count punches in again.
    strikeComboAnim: c
      ? 'glComboPunch' +
        (c.n % 2 ? 'A' : 'B') +
        ' 240ms cubic-bezier(.3,1.8,.5,1) both'
      : 'none',
    strikeComboTotal: c && c.n === c.of ? c.total + ' DMG' : '',
    strikeComboTotalDisplay: c && c.n === c.of ? 'block' : 'none',
  };
};
/** A coin bundle's art is a stack that grows with the bundle: 2 coins for the
 *  smallest, up to 6, zig-zagged. */
const coinStack = (k: number) => {
  const n = Math.min(6, 2 + k);
  return {
    stackH: 26 + (n - 1) * 5 + 'px',
    stack: Array.from({ length: n }, (_, i) => ({
      x: (i % 2 ? 8 : 4) + 'px',
      y: i * 5 + 'px',
    })),
  };
};
/** Per-cell delay for a staggered clear, keyed by cell index, in link order. */
const clearDelays = (
  order: number[]
): Record<number, number> & { last: number } => {
  const d = stepDelays(order.length);
  const m: Record<number, number> = {};
  order.forEach((c, k) => {
    m[c] = d[k] ?? 0;
  });
  return Object.assign(m, { last: d[d.length - 1] ?? 0 });
};

/* The bag is as wide as Screen reads it: Screen indexes it by name and owns
   its markup, so a typed key list here would only restate that file. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type View = Record<string, any>;

/** One line of a modal's list: a row, or a heading between groups of rows. */
type ModalRow =
  | {
      title: string;
      detail: string;
      meta: string;
      metaColor: string;
      run?: (() => void) | undefined;
    }
  | { heading: string };
type ModalSlider = { label: string; value: number; set: (v: number) => void };
type ModalBar = {
  art: string;
  w: string;
  label: string;
  status: string;
  statusColor: string;
  ticks: { left: string; reached: boolean }[];
};
type ModalChip = {
  label: string;
  icon: string;
  run: (() => void) | undefined;
  bg: string;
  shadow: string;
  opacity: number;
};

// Full words, never mixed with abbreviations, so the chip row reads as one set.
const GEAR_FILTER_LABEL: Record<GearFilter, string> = {
  all: 'ALL',
  owned: 'OWNED',
  attack: 'ATTACK',
  block: 'BLOCK',
  effect: 'HEAL',
};

const GEAR_FILTERS: GearFilter[] = [
  'all',
  'owned',
  'attack',
  'block',
  'effect',
];

/** The Bag > Gear grid, narrowed by its filter chip. The card-info arrows
 *  walk this same list, so prev/next never jumps to a hidden card. */
const gearInFilter = (f: GearFilter, owned: Record<string, number>): Gear[] =>
  f === 'all'
    ? GEAR
    : f === 'owned'
      ? GEAR.filter((g) => (owned[g.id] || 0) > 0)
      : GEAR.filter((g) => g.effect === f);

const BTN_BLUE = {
  bg: '#B5C0FF',
  shadow:
    '0 -4px 0 0 #7E84E6 inset, 0 4px 0 0 #FFF inset, 0 2px 0 0 rgba(0,0,0,.25)',
};
const BTN_GOLD = {
  bg: '#FCE270',
  shadow:
    '0 -4px 0 0 #FF961D inset, 0 4px 0 0 #FFF inset, 0 2px 0 0 rgba(0,0,0,.25)',
};

export const buildView = (app: ViewApp): View => {
  /** A card as it fights at the profile's level for it. */
  const lv = (g: Gear): Gear => atLevel(g, app.gearLevel(g.id));
  /* This function indexes the engine's tables by values the UI computes at
     runtime (an orb's effect, a rider's kind, the current hero). A widened
     alias keeps that honest in one place instead of a check per lookup. */
  const PERKS: Record<string, HeroPerk> = HERO_PERKS;
  const RID = RIDERS;
  const st = app.state;
  /** An opponent's face: their snoovatar, Reddit's plain snoo when they have
   *  none, and class art only for a house bot, which has no account. */
  const faceOf = (f: { kind: string; avatar: string; cls: string }) =>
    f.kind === 'player'
      ? f.avatar || DEFAULT_SNOO
      : (PERKS[f.cls] || PERKS['Hero']!).img;
  const loadout = app.loadout();
  const myLeague = leagueOf(st.profile.trophies);
  const upLeague = nextLeague(st.profile.trophies);
  const toNext = toNextLeague(st.profile.trophies);
  const entered = !!st.profile.duelListed;
  /** "3d 4h" to the Monday reset - when entry lapses and prizes pay. */
  const resetIn = (() => {
    const left = Math.max(0, duelSeasonEndsAt(Date.now()) - Date.now());
    const d = Math.floor(left / 86_400_000);
    const h = Math.floor((left % 86_400_000) / 3_600_000);
    return (d > 0 ? d + 'd ' : '') + h + 'h';
  })();
  /** The three prizes this tier pays, with what the reset does at each. */
  const tierPrizes = LEAGUES.filter((l) => l.tier === myLeague.tier).map(
    (l) => {
      const up = l.level === 3 ? LEAGUES[l.idx + 1] : null;
      const down =
        l.level === 1 && l.idx > 0
          ? LEAGUES[l.idx - 3 + (DEMOTE_LEVEL - 1)]
          : null;
      const mine = l.idx === myLeague.idx;
      return {
        league: l.name.toUpperCase(),
        color: l.color,
        label: prizeLabel(seasonPrizeFor(l.floor)),
        note: up
          ? 'and promote to ' + up.name
          : down
            ? 'then drop to ' + down.name
            : l.level === 0
              ? 'and hold Knight'
              : 'and stay',
        tag: mine ? 'YOU' : '',
        bg: mine ? 'rgba(252,227,112,.14)' : 'rgba(0,0,0,.25)',
        border: mine ? '1px solid #FCE370' : '1px solid transparent',
      };
    }
  );
  const questBoard = st.quests;
  const questClaimable = questBoard
    ? [...questBoard.daily, ...questBoard.weekly].filter((q) => q.claimable)
        .length
    : 0;

  /** Five read-only gear tiles, for the screens that SHOW a loadout rather
   *  than edit it - the opt-in card and the lobby's own row. */
  const duelSlotTiles = (picked: string[]) =>
    [0, 1, 2, 3, 4].map((i) => {
      const id = picked[i];
      const g = id ? GEAR.find((x) => x.id === id) : null;
      let ordinal = 0;
      if (g)
        for (let k = 0; k < i; k++) {
          const p = GEAR.find((x) => x.id === picked[k]);
          if (p && p.effect === g.effect) ordinal++;
        }
      return {
        icon: g ? getGearImageUrl(g.id) || EFFECT_ICON[g.effect] : '',
        bg: g
          ? EFFECT_TINTS[g.effect]![Math.min(ordinal, 2)]
          : 'rgba(0,0,0,.4)',
        opacity: g ? 1 : 0.35,
      };
    });
  const perk = app.perk();
  const bs = st.bs;

  /* Heart containers are per class, so the hero card is where they belong:
     you are already choosing a class there, and the card is the only place the
     two numbers that matter - this hero's pool and what one more costs - sit
     side by side. The duel flow borrows these cards but fights at a fixed
     duel HP, so the upgrade row stays hidden there. */
  const pieces = st.profile.heartPieces;
  const heroCards = HERO_CLASSES.map((k, hi) => {
    const p = PERKS[k]!;
    const on = st.heroClass === k;
    const containers = heartsFor(st.profile.hearts, k);
    const capped = containers >= MAX_HEART_CONTAINERS;
    const affordable = pieces >= HEART_PIECES_PER_CONTAINER;
    const canUp = !capped && affordable && !st.heartUpgrading;
    return {
      name: k,
      img: p.img,
      perkLine: p.line,
      pick: app.pickHero(k),
      bd: on ? '#FFF2B0' : '#213854',
      bg: on ? '#1D2956' : '#182238',
      tick: on ? '+' : '',
      tickBg: on ? '#FCE370' : 'transparent',
      hpLabel: 'HP ' + maxHpFor(containers),
      heartsLabel: containers + '/' + MAX_HEART_CONTAINERS,
      // Only the selected class shows a button, so there is never a question
      // about which hero an upgrade would land on.
      upgradeDisplay: on && st.flow !== 'duel' ? 'flex' : 'none',
      upgradeLabel: capped
        ? 'FULL HEALTH'
        : st.heartUpgrading
          ? 'UPGRADING...'
          : affordable
            ? '+' + HP_PER_HEART_CONTAINER + ' MAX HP'
            : // Says what the pieces are FOR, not just that more are missing.
              'GET ' +
              (HEART_PIECES_PER_CONTAINER - pieces) +
              ' MORE FOR +' +
              HP_PER_HEART_CONTAINER +
              ' HP',
      // A dead handler rather than a live one that the server would refuse.
      upgradeRun: canUp ? app.upgradeHp(k) : null,
      upgradeBg: canUp ? BTN.tertiary.bg : BTN.disabled.bg,
      upgradeShadow: canUp ? BTN.tertiary.shadow : BTN.disabled.shadow,
      upgradeCursor: canUp ? 'pointer' : 'default',
      upgradeOpacity: canUp ? 1 : 0.65,
      // Progress toward the next container, so the bar reads as a meter.
      upgradeCost: capped
        ? ''
        : affordable
          ? 'USES ' + HEART_PIECES_PER_CONTAINER + ' PIECES'
          : pieces + '/' + HEART_PIECES_PER_CONTAINER + ' PIECES',
      // Outfits are per class and purely cosmetic, so the duel flow offers
      // them too. The knights page lays them out in full instead.
      skinDisplay: on && st.phase !== 'knights' ? 'flex' : 'none',
      skinCount:
        skinsFor(k).filter((d) => skinOwned(d, st.profile.skins)).length +
        '/' +
        skinsFor(k).length,
      skinRun: app.openSkins,
      ...heroStand(
        k,
        hi,
        on,
        containers,
        wornSkin(k, st.profile.skinWorn, st.profile.skins).img
      ),
    };
  });

  const counts: Record<string, number> = { attack: 0, block: 0, effect: 0 };
  st.picked.forEach((p: string) => {
    const g = GEAR.find((x) => x.id === p);
    if (g) counts[g.effect] = (counts[g.effect] ?? 0) + 1;
  });

  const tabs = (['attack', 'block', 'effect'] as const).map((eff) => ({
    label: EFFECT_LABEL[eff],
    count: counts[eff] + '/2',
    pick: app.pickTab(eff),
    bg: st.tab === eff ? '#FCE370' : 'transparent',
    fg: st.tab === eff ? '#000000' : 'rgba(255,255,255,.6)',
  }));

  const FAN_Y = [4, 1, 0, 1, 4];
  const FAN_R = [-6, -3, 0, 3, 6];
  const slots = [0, 1, 2, 3, 4].map((i) => {
    const id = st.picked[i];
    const g = id ? GEAR.find((x) => x.id === id) : null;
    let ordinal = 0;
    if (g)
      for (let k = 0; k < i; k++) {
        const p = GEAR.find((x) => x.id === st.picked[k]);
        if (p && p.effect === g.effect) ordinal++;
      }
    return {
      icon: g ? getGearImageUrl(g.id) || EFFECT_ICON[g.effect] : '',
      typeIcon: g ? EFFECT_ICON[g.effect] : '',
      bg: g ? EFFECT_TINTS[g.effect]![Math.min(ordinal, 2)] : 'rgba(0,0,0,.5)',
      bd: g ? '#485E9C' : 'transparent',
      iconOpacity: g ? 1 : 0,
      emptyOpacity: g ? 0 : 1,
      cursor: g ? 'pointer' : 'default',
      infoDisplay: g ? 'flex' : 'none',
      ring: g && st.lastGear === g.id ? '0 0 0 2px #FCE370' : 'none',
      // The five slots fan like a hand; filling one snaps it up into place.
      slotT: g
        ? 'translateY(' + FAN_Y[i] + 'px) rotate(' + FAN_R[i] + 'deg) scale(1)'
        : 'translateY(' + ((FAN_Y[i] ?? 0) + 3) + 'px) rotate(0deg) scale(.9)',
      inspect: g ? app.selectGear(g.id) : null,
      clear: g ? app.clearSlot(g.id) : null,
    };
  });

  /* One row per rider carried by gear in the OPEN tab, so the tradeoff the tab
       presents is spelled out where the choice is being made. */
  const riderRows = GEAR.filter(
    (g) => g.cls === st.heroClass && g.effect === st.tab
  )
    .map((g) => ({ g, rd: riderOf(g.id) }))
    .filter((x) => x.rd)
    .map(({ g, rd }) => {
      const R = RID[rd!.r]!;
      return {
        color: R.color,
        tag: R.label,
        icon: R.icon,
        gear: g.name.replace(/^(Warrior|Archer|Mage) /, '') + ':',
        text: 'link ' + rd!.at + '+ to ' + R.verb(rd!.v),
      };
    });

  const SLOT_ORDER = ['Weapon', 'Off-Hand', 'Chest', 'Hat', 'Necklace'];
  const gearCards = GEAR.filter(
    (g) => g.cls === st.heroClass && g.effect === st.tab
  )
    // The HEAL tab now holds three slots, so group by slot then rarity rather
    // than leaving Chest/Hat/Necklace interleaved.
    .sort(
      (a, b) =>
        SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot) ||
        RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity)
    )
    .map((g0, gi) => {
      const g = lv(g0);
      const rd = riderOf(g.id);
      const ownedN = st.profile.gear[g.id] || 0;
      const on = st.picked.indexOf(g.id) >= 0;
      let ordinal = 0;
      if (on) {
        const at = st.picked.indexOf(g.id);
        for (let k = 0; k < at; k++) {
          const p = GEAR.find((x) => x.id === st.picked[k]);
          if (p && p.effect === g.effect) ordinal++;
        }
      }
      const sameEffect = st.picked
        .map((p: string) => GEAR.find((x) => x.id === p))
        .filter((x) => x && x.effect === g.effect).length;
      // Unowned gear stays on the shelf but cannot be equipped - the pack is the
      // only way in, which is what makes the collection matter.
      const locked = ownedN <= 0;
      // Its variant (or base) already equipped: a tap swaps, never blocked.
      const twinOn = st.picked.some(
        (p: string) =>
          p !== g.id &&
          !!GEAR_BY_ID[p] &&
          baseIdOf(GEAR_BY_ID[p]) === baseIdOf(g)
      );
      const blocked =
        (locked && !on) ||
        (!on && !twinOn && (st.picked.length >= 5 || sameEffect >= 2));
      return {
        name: g.name,
        // The shelf deals in card by card when the tab opens.
        dealDelay: gi * 28 + 'ms',
        power: g.power,
        icon: getGearImageUrl(g.id) || EFFECT_ICON[g.effect],
        color: EFFECT_COLOR[g.effect],
        typeIcon: EFFECT_ICON[g.effect],
        rarityColor: locked ? '#304A69' : RARITY_OUTLINE[g.rarity],
        levelName: locked
          ? 'LOCKED'
          : g.rarity === 'Legendary'
            ? 'LEGEND'
            : g.rarity.toUpperCase(),
        lockFilter: locked ? 'grayscale(1) brightness(.5)' : 'none',
        tick: on ? 'X' : '',
        tickOpacity: on ? 1 : 0,
        cursor: blocked ? 'not-allowed' : 'pointer',
        label: EFFECT_LABEL[g.effect],
        inspect: app.inspectGear(g.id),
        infoBg: st.peek === g.id ? '#AEE45D' : '#FCE370',
        riderDisplay: rd && !locked ? 'flex' : 'none',
        riderColor: rd ? RID[rd.r]!.color : 'transparent',
        riderTag: rd ? RID[rd.r]!.label + ' ' + rd.at + '+' : '',
        base: magnitudeFor(g.power, 3, app.mflags()),
        bd: on ? '#FFF2B0' : locked ? '#304A69' : RARITY_OUTLINE[g.rarity],
        opacity: locked ? 0.5 : blocked ? 0.4 : 1,
        // An EQUIPPED card must always be removable, even if it is not owned -
        // gating removal too can deadlock the picker when a save predates a card.
        toggle: locked && !on ? null : app.toggleGear(g.id),
      };
    });

  let battle = {};
  if (bs) {
    /* The kill advances bs.wave immediately, but the fallen monster stays on
         screen through the death beat - so EVERYTHING the HUD shows is derived
         from this one held wave, not from bs.wave. */
    const held =
      (st.monPhase === 'dying' || st.monPhase === 'combo') && !!st.dying;
    const showWave = shownWave(st, bs);
    const enemy = app.enemyAt(null, showWave);
    const disp = app.waveDisplay(showWave);
    const sxNow = Object.assign({}, NO_STATUS, bs.stx || {});
    // Frost stalls the meter, so the telegraph must not claim an imminent swing.
    const intent =
      sxNow.frost > 0 ? 'charge' : app.intentFor(enemy, bs.meter, bs.waveHits);
    const notches = [];
    for (let i = 0; i < enemy.period; i++) {
      notches.push({
        fill:
          i < bs.meter
            ? '#FFF2B0'
            : i === enemy.period - 1
              ? '#7A3038'
              : '#213854',
      });
    }
    setCrispNotify(() =>
      app.setState((s) => ({ crispGen: (s.crispGen || 0) + 1 }))
    );
    preloadCrisp(loadoutIcons(loadout));
    const cell3 = snapPx(((st.boardW || 340) - 20) / 6);

    battle = {
      waveNo: showWave,
      /* A battle is 3-5 waves now, so the HUD says how far through it is -
         "WAVE 3/4" is the pacing the whole mode is built on. */
      waveOf: app.waveCount(),
      waveLabel: 'WAVE ' + showWave + '/' + app.waveCount(),
      locationName: app.locationName(),
      isBossWave: app.isBossWave(showWave),
      bossFlagDisplay: app.isBossWave(showWave) ? 'flex' : 'none',
      bossFlagLabel: app.isKingWave(showWave) ? 'THE KING' : 'ELITE',
      scoreLabel: 'SCORE',
      score: app.scoreOf(bs).toLocaleString(),
      turns: bs.turnsUsed,
      bgUrl: held && st.dying ? st.dying.bg : disp.bg,
      monsterUrl: held && st.dying ? st.dying.url : disp.url,
      /* Living monsters play their 8-frame idle sheet; the dying one falls
         back to its still so the death tween reads cleanly. */
      monsterSheet: st.monPhase === 'dying' ? '' : disp.sheet,
      monsterIdleAnim:
        st.monPhase === 'dying' || !disp.sheet
          ? 'none'
          : 'glFrames ' +
            disp.idleSec +
            's steps(' +
            IDLE_FRAMES +
            ') infinite',
      monsterName: held && st.dying ? st.dying.name : disp.name,
      monsterOpacity: st.monPhase === 'empty' ? 0 : 1,
      monsterAnim:
        st.monPhase === 'dying'
          ? 'glDie 700ms ease-in forwards'
          : st.monPhase === 'spawning'
            ? 'glSpawnIn 460ms ease-out both'
            : st.swing === 'attack' || st.swing === 'heavy'
              ? 'glWindUp 600ms ease-in both'
              : st.swing === 'landed'
                ? 'glStrike 520ms ease-out both'
                : st.hitWho === 'monster'
                  ? // Alternating names so each hit of a flurry restarts it.
                    ((st.slashGen || 0) % 2 ? 'glHitV3' : 'glHitV3B') +
                    ' .42s ease-out'
                  : intent === 'charge'
                    ? 'none'
                    : 'glLoom 1200ms ease-in-out infinite',
      intentAnim:
        intent === 'charge'
          ? 'none'
          : 'glIntentPulse 700ms ease-in-out infinite',
      telegraphColor:
        intent === 'heavy' ? 'rgba(255,194,75,.55)' : 'rgba(226,86,74,.5)',
      telegraphAnim:
        intent === 'charge'
          ? 'none'
          : 'glTelegraph 1400ms ease-in-out infinite',
      telegraphOpacity: intent === 'charge' ? 0 : 1,
      playerAnim: st.hitWho === 'player' ? 'glHit .3s ease' : 'none',
      affixLabel: enemy.affix === 'none' ? '' : enemy.affix.toUpperCase(),
      affixColor: AFFIX_TINT[enemy.affix] || '#9DB4D4',
      affixBd: (AFFIX_TINT[enemy.affix] || '#9DB4D4') + '66',
      affixBg: (AFFIX_TINT[enemy.affix] || '#9DB4D4') + '1A',
      affixOpacity: enemy.affix === 'none' ? 0 : 1,
      enemyHp: Math.max(0, bs.enemyHp),
      enemyMaxHp: enemy.hp,
      enemyStr: enemy.strength,
      enemyHpShown: Math.max(0, st.hpShown == null ? bs.enemyHp : st.hpShown),
      enemyHpAnim:
        st.hitWho === 'monster' ? 'glHpFlash 400ms ease-out' : 'none',
      enemyBarAnim:
        st.hitWho === 'monster' ? 'glBarHit 400ms ease-out' : 'none',
      // Alternating names so a repeat hit restarts the stroke rather than
      // being swallowed as "same animation already running".
      slashDisplay: st.hitWho === 'monster' ? 'flex' : 'none',
      slashAnimA:
        st.hitWho === 'monster'
          ? 'glSlash' +
            ((st.slashGen || 0) % 2 ? 'A' : 'B') +
            ' 340ms ease-out both'
          : 'none',
      slashAnimB:
        st.hitWho === 'monster'
          ? 'glSlash' +
            ((st.slashGen || 0) % 2 ? 'B' : 'A') +
            ' 340ms 90ms ease-out both'
          : 'none',
      ...strikeFor(st, enemy.hp),
      enemyFrac: Math.max(
        0,
        Math.min(1, (st.hpShown == null ? bs.enemyHp : st.hpShown) / enemy.hp)
      ),
      enemyPct: Math.max(
        0,
        Math.round(
          ((st.hpShown == null ? bs.enemyHp : st.hpShown) / enemy.hp) * 100
        )
      ),
      intentIcon: INTENT_ICON[intent],
      intentLabel:
        intent === 'charge'
          ? 'WINDING UP'
          : intent === 'heavy'
            ? 'HEAVY ' + app.swingStrength(enemy, bs.waveHits)
            : 'HITS ' + enemy.strength,
      intentValue:
        intent === 'charge'
          ? ''
          : String(app.swingStrength(enemy, bs.waveHits)),
      /** The swing that lands this turn, before block - the post's "YOU WILL
       *  TAKE" line subtracts block from it. */
      intentSwing: app.swingStrength(enemy, bs.waveHits),
      intentColor:
        intent === 'heavy'
          ? '#FFC24B'
          : intent === 'attack'
            ? '#FF9EA1'
            : '#9DB4D4',
      meterNotches: notches,
      playerHp: st.pHpShown == null ? bs.playerHp : st.pHpShown,
      playerMaxHp: app.maxHp(),
      playerPct: Math.max(
        0,
        Math.round(
          ((st.pHpShown == null ? bs.playerHp : st.pHpShown) / app.maxHp()) *
            100
        )
      ),
      intentEnter: app.intentEnter,
      intentLeave: app.intentLeave,
      intentTap: app.intentTap,
      intentTipDisplay: st.hoverStatus === 'intent' ? 'flex' : 'none',
      intentTipName:
        intent === 'charge'
          ? 'WINDING UP'
          : intent === 'heavy'
            ? 'HEAVY ATTACK'
            : 'ATTACK',
      intentTipText: (() => {
        const swing =
          enemy.heavyEvery > 0 && (bs.waveHits + 1) % enemy.heavyEvery === 0
            ? Math.round((enemy.strength * enemy.heavyX100) / 100)
            : enemy.strength;
        const left = Math.max(0, enemy.period - bs.meter);
        if (sxNow.frost > 0)
          return (
            'Frost is holding the charge. It will not advance for ' +
            sxNow.frost +
            ' more turn' +
            (sxNow.frost === 1 ? '' : 's') +
            ', then it swings for ' +
            swing +
            '.'
          );
        if (intent === 'charge')
          return (
            'Charging. It swings in ' +
            left +
            ' turn' +
            (left === 1 ? '' : 's') +
            ', for ' +
            swing +
            '. Raise block or heal before then.'
          );
        if (intent === 'heavy')
          return (
            'Swings THIS turn for ' +
            swing +
            ' - every ' +
            enemy.heavyEvery +
            'th hit from an elite is a heavy. Block only reduces what lands.'
          );
        return (
          'Swings THIS turn for ' +
          swing +
          '. Block soaks that damage and is spent doing it.'
        );
      })(),
      blockLabel: String(bs.block),
      ...(() => {
        /* Block rides in the hero strip as one more icon - same 16px sprite and
             stroked count as Strength and Grit, no boxed counter. */
        const BLOCK_STATUS = {
          label: 'BLOCK',
          icon: '/art/PocketKnights/Battle/Effects/Shield.png',
          blurb:
            "Soaks the enemy's next swing, then is spent on it. Block also resets when a wave dies.",
        };
        const chip = (
          k: string,
          def: { icon: string; label: string },
          value: number
        ) => ({
          icon: def.icon,
          value,
          name: def.label,
          key: k,
          enter: app.hoverStatus(k),
          leave: app.hoverStatus(null),
          tap: app.toggleStatusTip(k),
        });
        const mon = MONSTER_STATUS.filter((k) => sxNow[k] > 0).map((k) =>
          chip(k, RID[k]!, sxNow[k])
        );
        const hero = HERO_STATUS.filter((k) => sxNow[k] > 0).map((k) =>
          chip(k, RID[k]!, sxNow[k])
        );
        hero.unshift(chip('block', BLOCK_STATUS, bs.block));
        const tip = st.hoverStatus;
        const def = tip === 'block' ? BLOCK_STATUS : tip ? RID[tip] : null;
        const onMon = tip && MONSTER_STATUS.some((k) => k === tip);
        return {
          monsterStatuses: mon,
          monsterStatusDisplay: mon.length ? 'flex' : 'none',
          heroStatuses: hero,
          heroStatusDisplay: 'flex',
          monsterTipDisplay: def && onMon ? 'flex' : 'none',
          monsterTipName: def && onMon ? def.label : '',
          monsterTipText: def && onMon ? def.blurb : '',
          heroTipDisplay: def && !onMon ? 'flex' : 'none',
          heroTipName: def && !onMon ? def.label : '',
          heroTipText: def && !onMon ? def.blurb : '',
        };
      })(),
      perkText:
        perk.heroClass.toUpperCase() +
        (perk.attackX100 !== 100
          ? ' +' + (perk.attackX100 - 100) + '% ATK'
          : perk.blockX100 !== 100
            ? ' +' + (perk.blockX100 - 100) + '% BLK'
            : ' +' + (perk.healX100 - 100) + '% HEAL'),
      ...battleBoard(app, bs),
      boardWrapRef: app.boardWrapRef,
      // Snapped to whole pixels per cell so tile art lands on the pixel grid.
      boardW: cell3 * 6 + 20,
      boardH: snapPx(((st.boardH || 283) - 16) / 5) * 5 + 16,
      boardAnim: st.kick ? 'glKick 260ms ease-in-out' : 'none',
      pops: (st.pops || []).map((p) => ({
        text: p.text,
        color: p.color,
        top: p.top,
        anim: 'glDmgPop 760ms cubic-bezier(.2,.9,.3,1) forwards',
        // Bigger hits pop bigger, scaled against the monster's max HP.
        size: (() => {
          const m = /(\d+)/.exec(p.text || '');
          const v = m ? +m[1]! : 0;
          return (
            Math.round(22 + 12 * Math.min(1, v / Math.max(1, enemy.hp))) + 'px'
          );
        })(),
      })),
      boardHint:
        enemy.affix === 'none'
          ? 'Link 6+ to forge a bomb. Tap a bomb to detonate a 3x3.'
          : AFFIX_BLURB[enemy.affix] || '',
    };
  }

  /** One outfit card: its sprite, how it is earned, and the button that wears
   *  or buys it. Shared by the outfit picker, the knights page and the shop,
   *  so the three can never disagree on what a tap does. `sub` names the class
   *  for lists that mix heroes. */
  const skinTile = (d: SkinDef, sub = '') => {
    const cls = d.cls;
    const worn = wornSkin(cls, st.profile.skinWorn, st.profile.skins);
    const owned = skinOwned(d, st.profile.skins);
    const on = worn.id === d.id;
    const u = d.unlock;
    const set =
      u.kind === 'set' ? GEAR_SETS.find((g) => g.id === u.set) : undefined;
    const afford = u.kind === 'gems' && st.profile.gems >= u.price;
    const btn = on
      ? { label: 'WEARING', run: undefined, ...BTN.disabled, opacity: 1 }
      : owned
        ? {
            label: 'WEAR',
            run: app.equipSkin(d.id),
            ...BTN.tertiary,
            opacity: 1,
          }
        : u.kind === 'gems'
          ? {
              label: String(u.price),
              icon: GEM_ICON,
              run: afford ? app.buySkin(d.id) : undefined,
              ...(afford ? BTN_GOLD : BTN.disabled),
              opacity: afford ? 1 : 0.6,
            }
          : null;
    return {
      name: d.name,
      sub,
      img: d.img,
      ar: (HS_B[cls] ?? [126, 186])[0] + '/' + (HS_B[cls] ?? [126, 186])[1],
      // A locked outfit shows as a rim-lit silhouette of itself: what it is,
      // not yet who wears it.
      filter:
        owned || u.kind === 'gems'
          ? 'drop-shadow(0 3px 0 rgba(0,0,0,.45))'
          : 'brightness(0) drop-shadow(0 0 1px #8A9BBF) drop-shadow(0 0 1px #8A9BBF)',
      // The stage behind the sprite: gold for the one worn, violet for a shop
      // exclusive, a cool wash for the rest, and no light at all while locked.
      glow: on
        ? 'rgba(255,226,112,.55)'
        : u.kind === 'gems'
          ? 'rgba(181,120,255,.45)'
          : owned
            ? 'rgba(143,227,255,.28)'
            : 'rgba(0,0,0,0)',
      bd: on ? '#FCE370' : u.kind === 'gems' && !owned ? '#B578FF' : '#3A4C74',
      badge: u.kind === 'gems' && !owned ? 'EXCLUSIVE' : '',
      badgeBg: '#B578FF',
      line: owned
        ? d.tag
        : set
          ? set.name +
            ' ' +
            setPiecesOwned(set, st.profile.gear) +
            '/' +
            set.pieces.length
          : skinUnlockLine(d),
      lineColor: owned ? '#9DB4D4' : u.kind === 'gems' ? '#FFC24B' : '#8A9BBF',
      btn,
    };
  };

  let modalTitle = '',
    modalRows: ModalRow[] = [],
    modalSliders: ModalSlider[] = [],
    modalBar: ModalBar | null = null,
    modalChips: ModalChip[] = [],
    modalSkins: ReturnType<typeof skinTile>[] = [],
    modalFooter = '',
    modalClose = app.closeModal,
    modalActions = [
      {
        label: 'CLOSE',
        run: app.closeModal,
        bg: BTN.secondary.bg,
        shadow: BTN.secondary.shadow,
      },
    ];
  if (st.modal === 'pause') {
    modalTitle = 'PAUSED';
    modalRows = [
      {
        title: 'Wave ' + (bs ? bs.wave : 1),
        detail:
          'Turn ' +
          (bs ? bs.turnsUsed : 0) +
          ', best link ' +
          (bs ? bs.maxChain : 0) +
          '.',
        meta: bs ? app.scoreOf(bs).toLocaleString() : '0',
        metaColor: '#FFC24B',
      },
      {
        title: 'Quitting forfeits the run',
        detail:
          'A ranked entry is spent whether you finish or walk out, and nothing is banked.',
        meta: '',
        metaColor: '#9DB4D4',
      },
    ];
    modalActions = [
      {
        label: 'RESUME',
        run: app.resume,
        bg: BTN.primary.bg,
        shadow: BTN.primary.shadow,
      },
      {
        label: 'HOW TO PLAY',
        run: app.openHow,
        bg: BTN.tertiary.bg,
        shadow: BTN.tertiary.shadow,
      },
      {
        label: 'SETTINGS',
        run: app.openSettings,
        bg: BTN.tertiary.bg,
        shadow: BTN.tertiary.shadow,
      },
      {
        label: 'QUIT RUN',
        run: app.quitRun,
        bg: BTN.disabled.bg,
        shadow: BTN.disabled.shadow,
      },
    ];
  } else if (st.modal === 'how') {
    modalTitle = 'HOW TO PLAY';
    modalRows = [
      {
        title: 'Link the gear',
        detail:
          'Drag through 3 or more touching orbs of the same gear, any direction including diagonals. A 3-link pays the gear\u2019s power, and each extra orb adds a little more.',
        meta: '3+',
        metaColor: '#FFF2B0',
      },
      {
        title: 'Colour is the effect',
        detail:
          'Red attacks, blue raises block, green heals. Two cards of the same type are separate colours and never link together.',
        meta: 'ATK\nBLOCK\nHEAL',
        metaColor: '#9DB4D4',
      },
      {
        title: 'Gear effects',
        detail:
          'Most gear carries an effect that only fires at a longer link. The strongest gear in each slot carries none, so raw power and an effect are a real trade.',
        meta: 'RIDER',
        metaColor: '#FF6BD6',
      },
      {
        title: 'Burn, Mark, Frost',
        detail:
          'On the enemy. Burn ticks its value at the end of every turn, then decays by 1. Mark is consumed by your next attack link: x1.5 at one stack, x1.75 at two, x2.25 at three. Frost stalls the charge meter for up to 2 turns, and cannot be reapplied until the enemy thaws and charges once.',
        meta: 'ENEMY',
        metaColor: '#FF8A3D',
      },
      {
        title: 'Strength and Grit',
        detail:
          'On you, and permanent for the run: Strength adds flat damage to every attack link, Grit adds flat block to every block link. They survive a wave clear, so they compound the deeper you go.',
        meta: 'YOU',
        metaColor: '#FFC24B',
      },
      {
        title: 'Bombs',
        detail:
          'A link of six or more leaves a bomb behind. Tap it to blow a 3x3; a blast that catches another bomb chains into it.',
        meta: '6+',
        metaColor: '#FFC24B',
      },
      {
        title: 'The clock is the enemy',
        detail:
          'Every link is a turn. The notches show how long until it swings. Block absorbs the swing and is spent on it, and resets on a kill.',
        meta: 'PERIOD',
        metaColor: '#FF9EA1',
      },
      {
        title: 'Affixes',
        detail:
          'ARMORED cuts 35% off every link. BRUTE hits 80% harder but winds up a beat longer. SWARM has a much smaller pool. WARDEN caps your block. LEECH halves your heals.',
        meta: 'WAVE\nTWIST',
        metaColor: '#B79CFF',
      },
      {
        title: 'The run ends',
        detail:
          'HP never resets between waves. You die, or the board locks with no legal link and no bomb left.',
        meta: 'ENDLESS',
        metaColor: '#9DB4D4',
      },
    ];
  } else if (st.modal === 'settings') {
    const ver = app.versionInfo();
    modalTitle = 'SETTINGS';
    modalClose = app.closeSettings;
    modalSliders = [
      {
        label: 'Background Music',
        value: st.volumes.music,
        set: app.setMusicVolume,
      },
      {
        label: 'Sound Effects',
        value: st.volumes.sfx,
        set: app.setSfxVolume,
      },
    ];
    modalFooter = 'Version ' + ver.app + '\nBuild ' + ver.build;
    modalActions = [
      ...(st.isMod
        ? [
            {
              label: 'ADMIN',
              run: app.openAdmin,
              bg: BTN.primary.bg,
              shadow: BTN.primary.shadow,
            },
          ]
        : []),
      {
        label: 'CLOSE',
        run: app.closeSettings,
        bg: BTN.secondary.bg,
        shadow: BTN.secondary.shadow,
      },
    ];
  } else if (st.modal === 'warchest') {
    /* The subreddit's shared pot. A bar filling toward the top tier, one row
       per tier saying what it pays everyone, the week's biggest donors, and
       the give buttons underneath. */
    const chest: WarChest | null = st.warChest;
    const top = WAR_CHEST_TIERS[WAR_CHEST_TIERS.length - 1]!;
    const fmt = (n: number) => n.toLocaleString('en-US');
    const total = chest ? chest.total : 0;
    modalTitle = 'WAR CHEST';
    modalBar = {
      art: WAR_CHEST_ART,
      w: Math.min(100, (total / top.at) * 100) + '%',
      label: fmt(total) + ' / ' + fmt(top.at),
      status:
        chest && chest.bonusPct > 0
          ? '+' + chest.bonusPct + '% BATTLE COINS LIVE'
          : 'NO BONUS YET',
      statusColor: chest && chest.bonusPct > 0 ? '#3FAF6E' : '#8B7355',
      ticks: WAR_CHEST_TIERS.map((t) => ({
        left: (t.at / top.at) * 100 + '%',
        reached: total >= t.at,
      })),
    };
    const tierRows = WAR_CHEST_TIERS.map((t) => {
      const live = total >= t.at;
      return {
        title: '+' + t.bonusPct + '% battle coins',
        detail:
          'At ' +
          fmt(t.at) +
          ' coins, gives bonus to all active players this week.',
        meta: live ? 'LIVE' : fmt(t.at - total) + '\nTO GO',
        metaColor: live ? '#3FAF6E' : '#9DB4D4',
      };
    });
    const donorRows = !chest
      ? []
      : chest.top.length
        ? chest.top.map((d, i) => ({
            title: '#' + (i + 1) + ' ' + d.username + (d.isYou ? ' (you)' : ''),
            detail: '',
            meta: fmt(d.amount),
            metaColor: d.isYou ? '#428FFB' : '#8A5A2B',
          }))
        : [
            {
              title: 'No donors yet',
              detail: 'Be the first to fill the chest this week.',
              meta: '',
              metaColor: '#9DB4D4',
            },
          ];
    modalRows = chest
      ? [...tierRows, { heading: 'TOP DONORS THIS WEEK' }, ...donorRows]
      : [
          {
            title: 'Opening the chest...',
            detail: '',
            meta: '',
            metaColor: '#9DB4D4',
          },
        ];
    modalChips = DONATION_AMOUNTS.map((amount) => {
      const afford = st.profile.coins >= amount;
      const busy = st.donating === amount;
      return {
        label: busy ? '...' : 'GIVE ' + fmt(amount),
        icon: COIN_ICON,
        run: chest && afford ? app.donate(amount) : undefined,
        bg: afford ? BTN_GOLD.bg : BTN.disabled.bg,
        shadow: afford ? BTN_GOLD.shadow : BTN.disabled.shadow,
        opacity: chest && afford ? 1 : 0.55,
      };
    });
    const left = chest ? Math.max(0, chest.resetAt - Date.now()) : 0;
    const days = Math.floor(left / 86_400_000);
    const hours = Math.floor((left % 86_400_000) / 3_600_000);
    modalFooter = chest
      ? 'You gave ' +
        fmt(chest.yours) +
        ' this week. ' +
        chest.donors +
        (chest.donors === 1 ? ' donor' : ' donors') +
        '.\nEmpties in ' +
        days +
        'D ' +
        hours +
        'H. Coins given are spent for good.'
      : '';
  } else if (st.modal === 'flair') {
    /* Every flair in the catalogue, locked ones included, so the picker also
       says what is left to earn. Tapping an unlocked row wears it. */
    const owned = new Set(st.profile.flairs);
    modalTitle = 'FLAIR';
    modalRows = FLAIRS.map((f) => {
      const worn = st.profile.flair === f.id;
      const open = owned.has(f.id);
      return {
        title: f.text,
        detail: f.blurb,
        meta: worn ? 'WEARING' : open ? 'WEAR' : 'LOCKED',
        // A deep green: the old lime was unreadable on the light panel.
        metaColor: worn ? '#2E8B57' : open ? '#428FFB' : '#9DB4D4',
        run: open && !worn ? app.equipFlair(f.id) : undefined,
      };
    });
    modalFooter = 'Flair shows next to your name\nin this subreddit.';
    modalActions = [
      ...(st.profile.flair
        ? [
            {
              label: 'REMOVE',
              run: app.equipFlair(null),
              bg: BTN.primary.bg,
              shadow: BTN.primary.shadow,
            },
          ]
        : []),
      {
        label: 'CLOSE',
        run: app.closeModal,
        bg: BTN.secondary.bg,
        shadow: BTN.secondary.shadow,
      },
    ];
  } else if (st.modal === 'skins') {
    /* Every outfit for the selected hero, locked ones included, so the picker
       also says what is left to earn and how. */
    const cls = st.heroClass;
    modalTitle = cls.toUpperCase() + ' OUTFITS';
    modalSkins = skinsFor(cls).map((d) => skinTile(d));
    modalFooter = 'Outfits change the look, never the stats.';
  }

  const endBs = bs || {
    wavesCleared: 0,
    maxChain: 0,
    turnsUsed: 0,
    damageDealt: 0,
    waveBonus: 0,
  };

  /* A Daily Battle's end screen reports the day's fight - its ladder, its
     crown - rather than what the run did to the map. */
  const daily = st.daily;
  const dailyRun = !!daily && st.locationId === daily.locationId;
  const dailyName = daily ? 'DAILY BATTLE #' + daily.day : '';
  const dailyOutcome =
    st.endReason === 'won'
      ? 'The elite fell and the day is yours to defend.'
      : st.endReason === 'stuck'
        ? 'The board locked before the elite fell.'
        : st.endReason === 'ended'
          ? 'You walked out mid-battle.'
          : 'You fell before the elite did.';
  const dailyStanding =
    st.runBanked === 'pending'
      ? "Banking your score on today's ladder..."
      : st.runBanked === 'failed'
        ? "This run did not reach today's ladder."
        : st.runBanked === 'none' || st.runRank === null
          ? "Nothing reached today's ladder. Play again to post a score."
          : st.runRank === 1
            ? st.runBest
              ? "New best - you hold today's crown."
              : "You still hold today's crown."
            : st.runBest
              ? 'New best today - #' + st.runRank + " on today's ladder."
              : 'Not your best today. Your best holds #' +
                st.runRank +
                " on today's ladder.";
  const dailyRankLabel =
    st.runBanked === 'pending'
      ? '...'
      : st.runRank === null
        ? '-'
        : '#' + st.runRank;

  const stat = (
    label: string,
    value: string | number,
    color: string,
    i: number
  ) => ({
    label,
    value,
    color,
    icon: '',
    anim: 'glPop 320ms ' + i * 80 + 'ms ease-out both',
  });
  const waves = app.rollUp(endBs.wavesCleared);
  const link = app.rollUp(endBs.maxChain);
  const score = app.rollUp(bs ? app.scoreOf(bs) : 0).toLocaleString();
  const runStats = [
    stat('WAVES CLEARED', waves, '#3C63FF', 0),
    stat('BEST LINK', link, '#1D2956', 1),
    stat('TURNS', app.rollUp(endBs.turnsUsed), '#1D2956', 2),
    stat('SCORE', score, '#2E8B57', 3),
  ];
  // Rank and score lead: they are what the day's ladder is about.
  const dailyStats = [
    stat(
      "TODAY'S RANK",
      dailyRankLabel,
      st.runRank === 1 ? '#C8901A' : '#3C63FF',
      0
    ),
    stat('SCORE', score, '#2E8B57', 1),
    stat('WAVES CLEARED', waves, '#3C63FF', 2),
    stat('BEST LINK', link, '#1D2956', 3),
  ];

  /** The coaching step the player completes by acting: no scrim, no NEXT. */
  const ftueDoing = st.ftueStep !== null && !!FTUE_DOING[st.ftueStep];

  /** ENTER on the diorama, and the map's NEXT BATTLE button: the same
   *  pickLocation a pin panel did. */
  const wmEnter = (id: string): void => {
    const i = LOCATIONS.findIndex((loc) => loc.id === id);
    const open =
      i >= 0 && (i <= st.profile.progress || id === st.daily?.locationId);
    app.setState({ wmFocused: false });
    // The post's first ENTER is its intro battle (see enterPost).
    if (app.postMode && !app.postIntroDone) app.enterPost(id);
    else if (open) app.pickLocation(id)();
  };

  /** The map's one thing to press: the battle the climb is up to, its boss
   *  and a FIGHT button that goes straight there. A returning player lands
   *  on the map, and a map with only pins on it does not say what to do. */
  const nextCta = (() => {
    // Today's login reward comes first: it is free, it is gone at midnight,
    // and claiming it is what brings a player back tomorrow. Once claimed the
    // card turns back into the battle.
    const sk = st.streak;
    if (sk?.claimable) {
      const today = sk.slots.find((x) => x.state === 'today');
      const first = today?.rewards[0];
      const day = today?.day ?? sk.count + 1;
      return {
        claim: true,
        kicker: 'DAILY REWARD',
        name: 'DAY ' + day + ' READY',
        stage: sk.count > 0 && !sk.broken ? sk.count + ' DAY STREAK' : '',
        art: first ? rewardIcon(first) : COIN_ICON,
        artAlt: first ? rewardLabel(first) : 'Reward',
        label: 'CLAIM',
        run: app.openStreak,
        glow: 'rgba(255,214,80,.85)',
        btnBg: BTN.tertiary.bg,
        btnShadow: BTN.tertiary.shadow,
        artAnim: 'glBob 1.6s ease-in-out infinite',
      };
    }
    const i = Math.min(st.profile.progress, LOCATIONS.length - 1);
    const loc = LOCATIONS[i];
    if (!loc) return null;
    const cleared = st.profile.progress >= LOCATIONS.length;
    return {
      claim: false,
      kicker: cleared ? 'FIGHT AGAIN' : 'NEXT BATTLE',
      name: loc.name,
      stage: 'STAGE ' + (i + 1) + '/' + LOCATIONS.length,
      art: monsterUrlFor(loc.boss),
      artAlt: loc.boss.toUpperCase(),
      label: 'FIGHT',
      run: () => wmEnter(loc.id),
      glow: 'rgba(255,96,64,.7)',
      btnBg: BTN.primary.bg,
      btnShadow: BTN.primary.shadow,
      artAnim: 'none',
    };
  })();

  return {
    /* Wallet figures the shop header and the duel lobby read straight off the
       profile the server sent. */
    coins: st.profile.coins,
    trophies: st.profile.trophies,

    /* ---------- FTUE ---------- */
    ftueOn: st.ftueStep !== null,
    ftueInteractive: ftueDoing,
    ftueScrimOpacity: st.ftueStep !== null && !ftueDoing ? 1 : 0,
    ftueTitle: st.ftueStep ? FTUE_COPY[st.ftueStep]!.title : '',
    ftueBody:
      st.ftueStep === 'damage'
        ? st.ftueSample.killed
          ? 'Your link struck for ' +
            st.ftueSample.damage +
            ' and finished the enemy off - its HP bar emptied and the next one is walking in.'
          : 'Your link struck for ' +
            st.ftueSample.damage +
            " and the enemy's HP bar above dropped by that much. Each extra orb in a link adds a little more."
        : st.ftueStep
          ? (
              (app.postMode ? FTUE_POST_COPY[st.ftueStep] : undefined) ??
              FTUE_COPY[st.ftueStep]!
            ).body
          : '',
    ftueLegendOpacity: st.ftueStep === 'orbs' ? 1 : 0,
    ftueLegendDisplay: st.ftueStep === 'orbs' ? 'flex' : 'none',
    ftueLegend: (st.ftueStep === 'orbs' ? loadout : []).map((orb, type) => {
      let ord = 0;
      for (let k = 0; k < type; k++)
        if (loadout[k] && loadout[k]!.effect === orb.effect) ord++;
      return {
        tint: EFFECT_TINTS[orb.effect]![Math.min(ord, 2)],
        icon: getGearImageUrl(orb.id) || EFFECT_ICON[orb.effect],
        label: FTUE_LEGEND[orb.effect]!.label,
        blurb: FTUE_LEGEND[orb.effect]!.blurb,
      };
    }),
    ftueDots: ftueHalf(st.ftueStep).map((s) => ({
      bg: s === st.ftueStep ? '#141D2E' : 'rgba(20,29,46,.25)',
    })),
    ftueNextLabel:
      st.ftueStep === FTUE_FIGHT[FTUE_FIGHT.length - 1] ? 'FIGHT!' : 'NEXT',
    ftueNextDisplay: ftueDoing ? 'none' : 'flex',
    // Hidden until measured, so it never flashes at the wrong offset.
    ftueCardVis: st.ftuePlace ? 'visible' : 'hidden',
    ftueCardTop:
      st.ftuePlace && st.ftuePlace.side === 'below'
        ? st.ftuePlace.offset + 'px'
        : 'auto',
    ftueCardBottom:
      st.ftuePlace && st.ftuePlace.side === 'above'
        ? st.ftuePlace.offset + 'px'
        : 'auto',
    ftueArrowUp: st.ftuePlace && st.ftuePlace.side === 'below' ? 1 : 0,
    ftueArrowDown: st.ftuePlace && st.ftuePlace.side === 'above' ? 1 : 0,
    // Scrim as four panels around the spotlit element, so the target stays
    // bright without fighting the arena's nested stacking contexts.
    ftueScrim:
      st.ftuePlace && !ftueDoing
        ? (() => {
            const h = st.ftuePlace.hole,
              pad = 6;
            const t = Math.max(0, h.top - pad),
              l = Math.max(0, h.left - pad);
            const b = h.top + h.h + pad,
              r = h.left + h.w + pad;
            return [
              {
                top: '0px',
                left: '0px',
                right: '0px',
                height: t + 'px',
                width: 'auto',
              },
              {
                top: b + 'px',
                left: '0px',
                right: '0px',
                height: 'auto',
                width: 'auto',
                bottom: '0px',
              },
              {
                top: t + 'px',
                left: '0px',
                right: 'auto',
                height: b - t + 'px',
                width: l + 'px',
              },
              {
                top: t + 'px',
                left: r + 'px',
                right: '0px',
                height: b - t + 'px',
                width: 'auto',
              },
            ];
          })()
        : [],
    ftueRingTop: st.ftuePlace ? st.ftuePlace.hole.top - 6 + 'px' : '0px',
    ftueRingLeft: st.ftuePlace ? st.ftuePlace.hole.left - 6 + 'px' : '0px',
    ftueRingW: st.ftuePlace ? st.ftuePlace.hole.w + 12 + 'px' : '0px',
    ftueRingH: st.ftuePlace ? st.ftuePlace.hole.h + 12 + 'px' : '0px',
    ftueRingOpacity:
      st.ftuePlace && st.ftueStep && st.ftueStep !== 'drag' ? 1 : 0,
    ftueRingColor: ftueDoing ? '#AEE45D' : '#FFF2B0',
    setFtueRoot: app.setFtueRoot,
    setFtueBoard: app.setFtueBoard,
    setFtueEnemy: app.setFtueEnemy,
    setFtueTrack: app.setFtueTrack,
    setFtueCard: app.setFtueCard,
    setFtueMap: app.setFtueMap,
    setFtueHero: app.setFtueHero,
    setFtueGear: app.setFtueGear,
    setFtueSlots: app.setFtueSlots,
    setFtueHomeNav: app.setFtueHomeNav,
    setFtueHeroCta: app.setFtueHeroCta,
    setFtueGearCta: app.setFtueGearCta,
    advanceFtue: app.advanceFtue,
    endFtue: app.endFtue,
    gearlinkIcon: GEARLINK_ICON,
    /* ---------- DUEL ---------- */
    isDuelLobby: st.phase === 'duelLobby',
    isDuelConfirm: st.phase === 'duelConfirm',
    isDuel: st.phase === 'duel',
    // Both boards need this, and the ranked view model only exists when a wave
    // does - so it belongs at the top level, not inside `battle`.
    boardWrapRef: app.boardWrapRef,
    goHome: app.goStep('home'),
    goDuelLobby: app.goDuelLobby,
    leaveDuel: app.leaveDuel,
    duelAgain: app.duelAgain,

    /* ---------- the ladder ---------- */
    leagueName: myLeague.name.toUpperCase(),
    leagueColor: myLeague.color,
    leagueShade: myLeague.shade,
    /* The rank sprite, same art the challenge post and Neura Knights use. */
    leagueIcon: myLeague.icon,
    leagueNumeral: myLeague.numeral,
    leagueNumeralDisplay: myLeague.numeral ? 'block' : 'none',
    /* One pip per level, so Bronze 2 reads as the middle rung of its tier at a
       glance. Knight is a single rung and so shows one lit pip. */
    leaguePips: (myLeague.level === 0 ? [1] : [1, 2, 3]).map((n) => ({
      bg:
        myLeague.level === 0 || n <= myLeague.level
          ? myLeague.color
          : 'rgba(255,255,255,.18)',
    })),
    leaguePct: Math.round(leagueProgress(st.profile.trophies) * 100) + '%',
    leagueNextName: upLeague
      ? upLeague.name.toUpperCase()
      : 'TOP OF THE LADDER',
    leagueNextLine: (() => {
      /* The season is weekly: trophies move you through the three levels of a
         tier, and only the reset moves you between tiers. */
      const resets = ' Resets in ' + resetIn + '.';
      if (myLeague.level === 0)
        return 'Knight is the top tier. Hold it.' + resets;
      const idx = myLeague.idx;
      const top = LEAGUES[idx - myLeague.level + 3]!;
      const nextTier = LEAGUES[idx - myLeague.level + 4];
      if (myLeague.level === 3)
        return (
          'Hold ' +
          myLeague.name +
          ' to promote to ' +
          (nextTier ? nextTier.name : 'Knight') +
          ' at the reset.' +
          resets
        );
      const climb = toNext + ' more trophies to ' + upLeague!.name + '. ';
      if (myLeague.level === 2)
        return climb + 'Reach ' + top.name + ' to promote.' + resets;
      const drop = LEAGUES[idx - 3 + (DEMOTE_LEVEL - 1)];
      return (
        climb +
        (drop
          ? 'Still here at the reset drops you to ' + drop.name + '.'
          : 'Reach ' + top.name + ' to promote.') +
        resets
      );
    })(),

    /* ---------- duel setup coaching ---------- */
    duelSetupDisplay:
      st.duelSetup !== null && DUEL_SETUP_PHASE[st.duelSetup] === st.phase
        ? 'flex'
        : 'none',
    duelSetupTitle:
      st.duelSetup === null
        ? ''
        : (DUEL_SETUP_STEPS[st.duelSetup]?.title ?? ''),
    duelSetupBody:
      st.duelSetup === null ? '' : (DUEL_SETUP_STEPS[st.duelSetup]?.body ?? ''),
    duelSetupDots: DUEL_SETUP_STEPS.map((_, i) => ({
      bg: i === st.duelSetup ? '#FCE370' : 'rgba(255,255,255,.22)',
    })),
    /* The last step IS the opt-in, and that is a real choice - so it has no
       Next to press past it with. */
    duelSetupNextDisplay:
      st.duelSetup !== null && st.duelSetup < DUEL_SETUP_STEPS.length - 1
        ? 'flex'
        : 'none',
    nextDuelSetup: app.nextDuelSetup,
    skipDuelSetup: app.skipDuelSetup,

    /* ---------- opt-in ---------- */
    isDuelOptIn: st.phase === 'duelOptIn',
    duelOptInCls: st.heroClass.toUpperCase(),
    duelOptInImg: (PERKS[st.heroClass] || PERKS['Hero']!).img,
    duelOptInPerk: (PERKS[st.heroClass] || PERKS['Hero']!).line,
    duelOptInSlots: duelSlotTiles(st.picked),
    duelOptInBusy: st.duelSaving ? 0.5 : 1,
    listAndShare: app.listAndShare,
    saveUnlisted: app.saveUnlisted,
    backToDuelGear: app.goStep('gear'),

    /* ---------- lobby ---------- */
    duelListed: !!st.profile.duelListed,
    duelListedLabel: entered ? 'ENTERED - LOCKED IN' : 'FRIENDLY DUELS',
    duelListedColor: entered ? '#AEE45D' : '#FF9EA1',
    duelListedLine: entered
      ? "You're in this week's " +
        myLeague.tier +
        ' league. Anyone in it can challenge your five until the reset in ' +
        resetIn +
        '. You can change your five, but you cannot leave.'
      : "You're duelling as a friendly challenger. Enter this week's league to climb and win the weekly prize.",
    duelListedToggleLabel: "ENTER THIS WEEK'S LEAGUE",
    duelListedToggleDisplay: entered ? 'none' : 'flex',
    toggleListed: app.toggleListed,
    postChallenge: app.postChallenge,
    openChallenge: app.openChallenge,
    challengeDisplay: st.challengeUrl ? 'flex' : 'none',
    shareDisplay: st.profile.duelListed ? 'flex' : 'none',
    editDuelLoadout: app.enterDuelSetup,
    leaveDuelSetup: app.leaveDuelSetup,
    myDuelCls: (st.profile.duelCls ?? st.heroClass).toUpperCase(),
    myDuelImg: (PERKS[st.profile.duelCls ?? st.heroClass] || PERKS['Hero']!)
      .img,
    myDuelSlots: duelSlotTiles(st.profile.duelPicked ?? []),

    refreshOpponents: app.refreshOpponents,
    refreshOpacity:
      st.duelLoading ||
      (!st.duelFreeRefreshes && st.profile.coins < st.duelRefreshCost)
        ? 0.5
        : 1,
    /* Free ones left today read as a count; past them, the button wears its
       coin price so a paid refresh is never a surprise. */
    refreshFreeLabel: st.duelFreeRefreshes + ' FREE',
    refreshFreeDisplay: st.duelFreeRefreshes ? 'block' : 'none',
    refreshCostLabel: String(st.duelRefreshCost),
    refreshCostDisplay: st.duelFreeRefreshes ? 'none' : 'flex',
    duelPaddedDisplay: st.duelPadded ? 'block' : 'none',
    duelListEmptyDisplay:
      st.duelLoading && !st.duelOpponents.length ? 'block' : 'none',
    /* Reddit handles and snoovatars, not the game's class art: the row has to
       read as a PERSON you are challenging. Class art is the fallback for the
       house bots, which have no Reddit account behind them. */
    duelFoes: (() => {
      const { challenger, duelOpponents } = app.state;
      return challenger
        ? [challenger].concat(
            duelOpponents.filter(
              (o) => o.id !== challenger.id && o.name !== challenger.name
            )
          )
        : duelOpponents;
    })().map((f) => {
      const lg = leagueOf(f.rating);
      const isChallenger = f.id === app.state.challenger?.id;
      return {
        name: f.kind === 'player' ? 'u/' + f.name : f.name,
        blurb: f.blurb,
        rating: f.rating,
        cls: f.cls.toUpperCase(),
        img: faceOf(f),
        avatarFit: 'contain',
        badge: lg.name.toUpperCase(),
        badgeColor: lg.color,
        badgeBg: lg.shade,
        tagDisplay: f.kind === 'bot' ? 'flex' : 'none',
        challengerDisplay: isChallenger ? 'flex' : 'none',
        rowBorder: isChallenger ? '2px solid #FCE370' : '2px solid #3A4C74',
        perk: (PERKS[f.cls] || PERKS['Hero']!).line,
        run: app.pickFoe(f),
      };
    }),
    /* The pre-fight screen: your five against theirs. A bot, or a listing
       whose five no longer resolve, shows the class default it will use. */
    ...(() => {
      const f = app.state.duelFoe;
      const myCls = st.profile.duelCls ?? st.heroClass;
      if (!f) return { confirmFoeSlots: [], confirmFoeName: '' };
      const lg = leagueOf(f.rating);
      return {
        confirmMeName: st.profile.username ? 'u/' + st.profile.username : 'YOU',
        confirmMeCls: myCls.toUpperCase(),
        confirmMeImg: (PERKS[myCls] || PERKS['Hero']!).img,
        confirmMePerk: (PERKS[myCls] || PERKS['Hero']!).line,
        confirmMeRating: st.profile.trophies,
        confirmMeSlots: duelSlotTiles(st.profile.duelPicked ?? []),
        confirmFoeName: f.kind === 'player' ? 'u/' + f.name : f.name,
        confirmFoeCls: f.cls.toUpperCase(),
        confirmFoeImg: faceOf(f),
        confirmFoeFit: 'contain',
        confirmFoePerk: (PERKS[f.cls] || PERKS['Hero']!).line,
        confirmFoeRating: f.rating,
        confirmFoeBadge: lg.name.toUpperCase(),
        confirmFoeBadgeColor: lg.color,
        confirmFoeBadgeBg: lg.shade,
        confirmFoeBotDisplay: f.kind === 'bot' ? 'flex' : 'none',
        confirmFoeBlurb: f.blurb,
        confirmFoeSlots: duelSlotTiles(
          foeLoadout(f.cls, f.picked).map((g) => g.id)
        ),
      };
    })(),
    editDuelForFoe: app.editDuelForFoe,
    backToLobby: app.backToLobby,
    confirmDuel: app.confirmDuel,
    /* ---------- weekly prizes ---------- */
    leaguePrizeLine: !entered
      ? 'Enter to play for ' +
        prizeLabel(seasonPrizeFor(st.profile.trophies)) +
        ' at the reset.'
      : (myLeague.level === 0 ? 'Weekly prize: ' : 'Prize at the reset: ') +
        prizeLabel(seasonPrizeFor(st.profile.trophies)) +
        (st.profile.duelWeekDuels >= SEASON_MIN_DUELS
          ? ' - qualified.'
          : ' - ' +
            st.profile.duelWeekDuels +
            '/' +
            SEASON_MIN_DUELS +
            ' duels to qualify.'),
    leaguePrizeColor:
      entered && st.profile.duelWeekDuels >= SEASON_MIN_DUELS
        ? '#AEE45D'
        : '#FCE370',

    /* ---------- entering the week's league ---------- */
    tierPrizes,
    resetIn,
    minDuels: SEASON_MIN_DUELS,
    myTier: myLeague.tier.toUpperCase(),
    optInEntered: entered,
    optInTitle: entered ? 'UPDATE YOUR FIVE' : "ENTER THIS WEEK'S LEAGUE",
    optInPrimaryLabel: entered
      ? 'SAVE MY FIVE'
      : 'ENTER THE LEAGUE & POST CHALLENGE',
    optInFriendlyDisplay: entered ? 'none' : 'flex',
    optInEnterDisplay: entered ? 'none' : 'flex',
    optInEnteredDisplay: entered ? 'flex' : 'none',
    enterConfirmDisplay: st.enterConfirm ? 'flex' : 'none',
    confirmEnter: app.confirmEnter,
    cancelEnter: app.cancelEnter,
    confirmRankLabel: entered
      ? 'RANKED - ' +
        DUEL_WIN_TROPHIES +
        ' / -' +
        DUEL_LOSS_TROPHIES +
        ' TROPHIES'
      : 'FRIENDLY CHALLENGE',
    confirmRankColor: entered ? '#AEE45D' : '#FF9EA1',
    prizeTable: PRIZE_TABLE.map((p) => ({
      league: p.league.toUpperCase(),
      color: p.color,
      label: prizeLabel(p.rewards),
      mine: p.league === myLeague.name,
      bg: p.league === myLeague.name ? 'rgba(252,227,112,.14)' : 'transparent',
    })),
    ...(() => {
      const prize = st.profile.duelPrize;
      const show =
        !!prize && st.ready && st.phase !== 'duel' && st.phase !== 'battle';
      return {
        prizeDisplay: show ? 'flex' : 'none',
        prizeLeague: prize ? prize.league.toUpperCase() : '',
        prizeRewards: (prize ? prize.rewards : []).map((r: QuestReward) => ({
          label: rewardLabel(r),
          icon:
            r.kind === 'coins'
              ? COIN_ICON
              : r.kind === 'gems'
                ? GEM_ICON
                : (packById(r.packId)?.img ?? ''),
        })),
      };
    })(),
    dismissPrize: app.dismissPrize,
    openDuelRules: app.openDuelRules,
    closeDuelRules: app.closeDuelRules,
    duelRulesDisplay: st.duelRulesOpen ? 'flex' : 'none',
    duelRules: [
      {
        k: 'ATTACK',
        t: 'Your attack links hit their HP directly. There is no monster between you.',
      },
      {
        k: 'SABOTAGE',
        t:
          'Any link of ' +
          DUEL_JUNK_MIN_LINK +
          '+ dumps junk orbs into their grid. Junk cannot be linked.',
      },
      {
        k: 'DIG OUT',
        t: 'Junk is armoured. Only an orthogonal clear cracks it, and it takes two - or one bomb straight through.',
      },
      {
        k: 'BURIED',
        t: 'Run out of legal links and you lose on the spot. Junk lands nearest the column your foe ended their link in.',
      },
      {
        k: 'NO TURNS',
        t:
          'You both link on the same ' +
          DUEL_MATCH_SECONDS / 60 +
          '-minute clock, at once. On time, higher HP wins.',
      },
    ],
    ...(() => {
      const d = st.duel;
      if (!d) {
        return {
          duelMyHp: 0,
          duelMyPct: 0,
          duelFoeHp: 0,
          duelFoePct: 0,
          duelCells: [],
          duelFoeCells: [],
          duelClockLabel: '',
          duelTurnLabel: '',
          duelTurnColor: '#9DB4D4',
          duelLogRows: [],
          duelLogTop: [],
          duelClockColor: '#FFF2B0',
          duelClockPct: 100,
          // The duel's own floats ride on `pops`, which the arena screen reads;
          // `battle` is empty outside a campaign run, so nothing clobbers them.
          pops: [],
          duelFoePops: [],
          foeBannerColor: '#8A9BBF',
          foeBannerBg: '#141D2E',
          foeBannerText: '',
          foeBannerSub: '',
          foeBannerAnim: 'none',
          foeAvatarAnim: 'none',
          foeHitDisplay: 'none',
          foeHitLabel: '',
          foeJunkDisplay: 'none',
          foeJunkLabel: '',
          foeJunkAnim: 'none',
          attackIcon: INTENT_ICON.attack,
          junkIcon: JUNK_ICON,
          blockIcon: EFFECT_ICON.block,
          duelMiniCell: '13px',
          duelFtueDisplay: 'none',
          duelFtueTitle: '',
          duelFtueBody: '',
          duelFtueNext: 'NEXT',
          duelFtueDots: [],
          nextDuelFtue: app.nextDuelFtue,
          skipDuelFtue: app.skipDuelFtue,
          duelRematchDisplay: 'flex',
          duelLobbyLabel: 'LOBBY',
          duelFoeName: '',
          duelFoeNameUpper: '',
          duelFoeImg: '',
          duelMyImg: '',
          duelMyBlock: 0,
          duelFoeBlock: 0,
          duelMyStatuses: [],
          duelFoeStatuses: [],
          duelPreview: '',
          duelPreviewColor: '#9DB4D4',
          duelChainPoints: '',
          duelLineOpacity: 0,
          duelBoardW: 300,
          duelBoardH: 250,
          foeWrapRef: app.foeWrapRef,
          duelArenaRef: app.duelArenaRef,
          duelFoePanelDisplay: 'none',
          duelFoePanelFlex: '0 0 auto',
          duelFoeWrapFlex: '0 0 0px',
          duelFoeMiniDisplay: 'none',
          duelFoeMiniCells: [],
          duelMyShake: 'none',
          duelFoeShake: 'none',
          duelJunkMine: 0,
          duelJunkTheirs: 0,
          duelOverDisplay: 'none',
          duelOverTitle: '',
          duelOverBody: '',
          duelOverDelta: '',
          duelOverColor: '#FFF2B0',
        };
      }
      const mm = Math.floor(st.duelClock / 60),
        ss = st.duelClock % 60;
      const fname = ((st.duelFoe || {}).name || 'Foe').toUpperCase();
      const stat = (side: 'me' | 'foe') => {
        const sx = Object.assign({}, NO_STATUS, d[side].stx);
        const kinds: RiderKind[] = [
          'burn',
          'mark',
          'frost',
          'strength',
          'grit',
        ];
        return kinds
          .filter((k) => sx[k] > 0)
          .map((k) => ({
            icon: RID[k]!.icon,
            value: sx[k],
            color: RID[k]!.color,
          }));
      };
      const junkCount = (b: number[]) => b.filter(isJunk).length;
      const mine = d.me.board,
        theirs = d.foe.board;
      const fDrop = st.foeDrop;
      const fSuffix = fDrop && fDrop.gen % 2 === 0 ? 'B' : 'A';
      const fChain = st.foeChain || [],
        fClear = st.foeClearing || [];
      /* Their grid animates like yours - drop, clear, spawn - so a move you
           are not making is still legible as a move. */
      const foeCell = (v: number, i: number) => {
        const idx = fChain.indexOf(i);
        const c = duelCell(v, i, d.foe.loadout, idx);
        const fell = fDrop ? fDrop.dist[i] || 0 : 0;
        const anim =
          fClear.indexOf(i) >= 0
            ? 'glClearW 460ms ease-in forwards'
            : fDrop && fDrop.spawn === i
              ? 'glSpawn' + fSuffix + ' 520ms ease-out forwards'
              : fell > 0
                ? 'glDrop' +
                  fSuffix +
                  Math.min(fell, 5) +
                  ' ' +
                  (150 + fell * 55) +
                  'ms linear ' +
                  colOf(i) * 18 +
                  'ms both'
                : idx >= 0
                  ? 'glHint 700ms ease-in-out infinite'
                  : isSuper(v)
                    ? 'glSuper 1.4s ease-in-out infinite'
                    : 'none';
        return { ...c, anim, glowAnim: glowOf(anim) };
      };
      setCrispNotify(() =>
        app.setState((s) => ({ crispGen: (s.crispGen || 0) + 1 }))
      );
      preloadCrisp(
        loadoutIcons(d.me.loadout).concat(loadoutIcons(d.foe.loadout))
      );
      const out = st.duelOutcome;
      return {
        duelFoeName: (st.duelFoe || {}).name || '',
        duelFoeNameUpper: fname,
        /* The arena keeps the face the lobby showed: a snoovatar when you are
           duelling a real account's loadout, class art for a house bot. */
        duelFoeImg: st.duelFoe
          ? faceOf(st.duelFoe)
          : (PERKS[d.foe.cls] || PERKS['Hero']!).img,
        duelMyImg: (PERKS[d.me.cls] || PERKS['Hero']!).img,
        duelMyHp: d.me.hp,
        duelFoeHp: d.foe.hp,
        duelMyPct: Math.round((d.me.hp / DUEL_HP) * 100),
        duelFoePct: Math.round((d.foe.hp / DUEL_HP) * 100),
        duelMyBlock: d.me.block,
        duelFoeBlock: d.foe.block,
        duelMyStatuses: stat('me'),
        duelFoeStatuses: stat('foe'),
        duelJunkMine: junkCount(mine),
        duelJunkTheirs: junkCount(theirs),
        duelClockLabel: mm + ':' + (ss < 10 ? '0' + ss : ss),
        duelClockColor: st.duelClock <= 30 ? '#FF9EA1' : '#FFF2B0',
        duelClockPct: Math.round((st.duelClock / DUEL_MATCH_SECONDS) * 100),
        // The status line narrates the FOE, since the player narrates itself
        // by dragging. Thinking is stated so a pause never reads as a freeze.
        ...(() => {
          const beat = st.duelOutcome ? 'over' : st.foeBeat || 'thinking';
          const linking = beat === 'linking';
          const striking = beat === 'clearing' || beat === 'landed';
          const colour =
            beat === 'over'
              ? '#9DB4D4'
              : linking
                ? '#FFC24B'
                : striking
                  ? '#FF9EA1'
                  : '#8A9BBF';
          return {
            foeBannerColor: colour,
            foeBannerBg: linking
              ? 'rgba(255,194,75,.14)'
              : striking
                ? 'rgba(209,65,65,.2)'
                : '#141D2E',
            foeBannerText:
              beat === 'over'
                ? 'MATCH OVER'
                : linking
                  ? fname + ' IS LINKING'
                  : striking
                    ? fname + ' STRIKES'
                    : fname + ' IS THINKING',
            foeBannerSub:
              beat === 'over'
                ? ''
                : linking
                  ? (st.foeSaid || '').toUpperCase()
                  : striking
                    ? 'INCOMING'
                    : 'WATCH THEIR BOARD',
            // A new animation string on every beat change is what restarts it.
            foeBannerAnim: linking
              ? 'glPop 260ms ease-out'
              : striking
                ? 'glHit .3s ease'
                : 'none',
            foeAvatarAnim: linking
              ? 'glBounce 700ms ease-in-out infinite'
              : striking
                ? 'glHit .3s ease'
                : 'none',
            foeHitDisplay:
              striking && (st.foeHitFor || 0) > 0 ? 'flex' : 'none',
            foeHitLabel: '-' + (st.foeHitFor || 0),
            foeJunkDisplay:
              (linking || striking) && (st.foeJunk || 0) > 0 ? 'flex' : 'none',
            foeJunkLabel: '+' + (st.foeJunk || 0),
            foeJunkAnim: linking ? 'glHint 700ms ease-in-out infinite' : 'none',
            attackIcon: INTENT_ICON.attack,
            junkIcon: JUNK_ICON,
            blockIcon: EFFECT_ICON.block,
            // Their grid sized off YOUR cell, so the two boards read as a pair
            // rather than a board and a legend.
            duelMiniCell: (st.duelMini || 18) + 'px',
          };
        })(),
        duelTurnLabel: st.duelOutcome
          ? 'MATCH OVER'
          : st.foeBeat === 'linking' || st.foeBeat === 'clearing'
            ? st.foeSaid || fname + ' IS LINKING'
            : st.foeBeat === 'landed'
              ? st.foeSaid || fname + ' STRUCK'
              : fname + ' IS THINKING...',
        duelTurnColor: st.duelOutcome
          ? '#9DB4D4'
          : st.foeBeat === 'linking'
            ? '#FFC24B'
            : st.foeBeat === 'clearing' || st.foeBeat === 'landed'
              ? '#FF9EA1'
              : '#8A9BBF',
        duelLogRows: (st.duelLog || []).map((t: string, i: number) => ({
          text: t,
          opacity: i === 0 ? 1 : 0.5,
        })),
        duelLogTop: (st.duelLog || [])
          .slice(0, 1)
          .map((t: string) => ({ text: t })),
        duelFoeCells: theirs.map(foeCell),
        ...duelBoard(app, d),
        pops: st.pops || [],
        duelFoePops: st.foePops || [],
        // Both bars on ONE row at every size, opponent left. Equal halves, so
        // the two are the same length and comparable at a glance.
        duelFtueDisplay:
          st.duelFtue === null || st.duelFtue === undefined ? 'none' : 'flex',
        duelFtueTitle: DUEL_FTUE_STEPS[st.duelFtue || 0]!.title,
        duelFtueBody: DUEL_FTUE_STEPS[st.duelFtue || 0]!.body,
        duelFtueNext:
          (st.duelFtue || 0) + 1 >= DUEL_FTUE_STEPS.length ? 'FIGHT!' : 'NEXT',
        duelFtueDots: DUEL_FTUE_STEPS.map((_: unknown, i: number) => ({
          bg: i === (st.duelFtue || 0) ? '#141D2E' : 'rgba(20,29,46,.25)',
        })),
        nextDuelFtue: app.nextDuelFtue,
        skipDuelFtue: app.skipDuelFtue,
        // A beaten opponent cannot be farmed: pick someone else.
        duelRematchDisplay: out && out.won ? 'none' : 'flex',
        duelLobbyLabel: out && out.won ? 'PICK NEXT OPPONENT' : 'LOBBY',
        duelBoardW: st.duelW || 300,
        duelBoardH: st.duelH || 250,
        foeWrapRef: app.foeWrapRef,
        duelArenaRef: app.duelArenaRef,
        // Equal stacked boards only where the arena can carry two of them;
        // otherwise the player keeps a full-size board and theirs is a
        // thumbnail in the info strip.
        duelFoePanelDisplay: st.duelStacked ? 'flex' : 'none',
        duelFoePanelFlex: st.duelStacked ? '1' : '0 0 auto',
        duelFoeWrapFlex: st.duelStacked ? '1' : '0 0 0px',
        duelFoeMiniDisplay: st.duelStacked ? 'none' : 'grid',
        duelFoeMiniCells: st.duelStacked ? [] : theirs.map(foeCell),
        duelMyShake: st.duelHit === 'me' ? 'glHit .3s ease' : 'none',
        duelFoeShake: st.duelHit === 'foe' ? 'glHit .3s ease' : 'none',
        duelOverDisplay: out ? 'flex' : 'none',
        duelOverTitle: out ? (out.won ? 'YOU WIN' : 'YOU LOSE') : '',
        duelOverColor: out ? (out.won ? '#AEE45D' : '#FF9EA1') : '#FFF2B0',
        duelOverDelta: !out
          ? ''
          : !out.ranked
            ? 'FRIENDLY CHALLENGE'
            : (out.delta > 0 ? '+' + out.delta : String(out.delta)) +
              ' TROPHIES',
        duelOverBody: out
          ? out.kind === 'time-win'
            ? 'Clock ran out and you were ahead on HP.'
            : out.kind === 'time-loss'
              ? 'Clock ran out and they were ahead on HP.'
              : out.kind === 'win-buried'
                ? 'They ran out of legal links. Buried them.'
                : out.kind === 'loss-buried'
                  ? 'You ran out of legal links. Too much junk.'
                  : out.won
                    ? 'Their HP hit zero first.'
                    : 'Your HP hit zero first.'
          : '',
      };
    })(),

    /* ---------- QUESTS ----------

       Neura Knights' Daily Duties and Weekly Trials, as two tabs of one
       board. Each row is the quest, a progress bar, its reward, and one
       button: CLAIM when done, DONE once paid, and GO otherwise, which walks
       to the screen where the quest is actually played. */
    isQuests: st.phase === 'quests',
    ...(() => {
      const tab = st.questTab || 'daily';
      const list = questBoard ? questBoard[tab] : [];
      const pad = (n: number) => (n < 10 ? '0' + n : String(n));
      const until = (at: number) => {
        const ms = Math.max(0, at - Date.now());
        const h = Math.floor(ms / 3_600_000);
        const m = Math.floor((ms % 3_600_000) / 60_000);
        return h >= 24
          ? Math.floor(h / 24) + 'D ' + (h % 24) + 'H'
          : h + 'H ' + pad(m) + 'M';
      };
      const count = (p: 'daily' | 'weekly') =>
        questBoard ? questBoard[p].filter((q) => q.claimable).length : 0;
      const goFor = (metric: string) =>
        metric === 'duels' || metric === 'duelWins'
          ? app.goDuelLobby
          : metric === 'packs'
            ? app.goShop
            : metric === 'dailies'
              ? null
              : app.goMap;
      const metricOf = (id: string) =>
        (QUESTS.find((q) => q.id === id) || { metric: '' }).metric;
      return {
        ...(() => {
          fxs.questSync(app);
          return fxs.metaPips(app);
        })(),
        claimAll: () => void fxs.claimAll(app, fxHelpers()),
        claimAllDisplay:
          list.filter((q) => q.claimable && !q.claimed).length >= 2
            ? 'flex'
            : 'none',
        questTabs: (['daily', 'weekly'] as const).map((id) => ({
          label: id === 'daily' ? 'DAILY DUTIES' : 'WEEKLY TRIALS',
          run: app.pickQuestTab(id),
          bg: tab === id ? '#428FFB' : 'transparent',
          fg: tab === id ? '#FFFFFF' : '#8A9BBF',
          badge: String(count(id)),
          badgeDisplay: count(id) > 0 ? 'flex' : 'none',
        })),
        questLoadingDisplay: questBoard ? 'none' : 'flex',
        questListDisplay: questBoard ? 'flex' : 'none',
        questResetLine: questBoard
          ? 'RESETS IN ' +
            until(
              tab === 'daily'
                ? questBoard.dailyResetAt
                : questBoard.weeklyResetAt
            )
          : '',
        questRows: list.map((q) => {
          const go = goFor(metricOf(q.id));
          const busy = st.questClaiming === q.id;
          const r = q.reward;
          const pack = r.kind === 'pack' ? packById(r.packId) : null;
          const state = q.claimable ? 'claim' : q.claimed ? 'done' : 'go';
          const btn =
            state === 'claim'
              ? BTN.primary
              : state === 'go' && go
                ? BTN.secondary
                : BTN.disabled;
          return {
            title: q.title,
            blurb: q.blurb,
            id: q.id,
            ...fxs.questRowFx(
              app,
              q,
              list.indexOf(q),
              q.claimed ? '#5D6B8A' : q.claimable ? '#AEE45D' : '#428FFB'
            ),
            progressLabel: q.progress + '/' + q.target,
            barW: Math.round((q.progress / Math.max(1, q.target)) * 100) + '%',
            barBg: q.claimed ? '#5D6B8A' : q.claimable ? '#AEE45D' : '#428FFB',
            rowBd: q.claimable ? '#FCE270' : '#3A4C74',
            opacity: q.claimed ? 0.55 : 1,
            rewardIcon:
              r.kind === 'coins'
                ? COIN_ICON
                : r.kind === 'gems'
                  ? GEM_ICON
                  : pack?.img || '',
            rewardText:
              r.kind === 'pack'
                ? (pack?.name || 'PACK').replace(/ PACK$/, '')
                : String(r.amount),
            rewardColor:
              r.kind === 'coins'
                ? '#FCE370'
                : r.kind === 'gems'
                  ? '#8FE3FF'
                  : pack?.tint || '#FFF2B0',
            rewardTitle: rewardLabel(r),
            btnLabel: busy
              ? '...'
              : state === 'claim'
                ? 'CLAIM'
                : state === 'done'
                  ? 'DONE'
                  : 'GO',
            run:
              state === 'claim'
                ? (e: FxEvent) => void fxs.claimQuest(app, q, e, fxHelpers())
                : state === 'go' && go
                  ? go
                  : undefined,
            btnBg: btn.bg,
            btnShadow: btn.shadow,
            cursor:
              state === 'claim' || (state === 'go' && go)
                ? 'pointer'
                : 'default',
          };
        }),
      };
    })(),

    /* ---------- SHOP / BAG / PACKS ---------- */
    isShop: st.phase === 'shop',
    isInventory: st.phase === 'inventory',
    isOpening: st.phase === 'opening',
    goShop: app.goShop,
    goInventory: app.goInventory,
    revealNext: app.revealNext,
    revealAll: app.revealAll,
    collectPack: app.collectPack,
    gems: st.profile.gems,
    // Wallet readouts roll toward the new balance instead of jumping.
    ...(() => {
      const c = fx.rolled('coins', st.profile.coins);
      const g = fx.rolled('gems', st.profile.gems);
      return {
        coinsShown: c.text,
        coinAnim: c.anim,
        gemsShown: g.text,
        gemAnim: g.anim,
      };
    })(),
    shopIcon: NAV_ICON.shop,
    coinIcon: COIN_ICON,
    gemIcon: GEM_ICON,
    shopMsg: st.shopMsg || '',
    ...(() => {
      const tab = st.shopTab || 'packs';
      const mk = (id: ShopTab, label: string, icon?: string) => ({
        label,
        run: app.pickShopTab(id),
        bg: tab === id ? '#428FFB' : 'transparent',
        fg: tab === id ? '#FFFFFF' : '#8A9BBF',
        icon: icon || '',
        iconDisplay: icon ? 'block' : 'none',
      });
      const bonus = (pct: number) => ({
        bonusLabel: pct > 0 ? '+' + pct + '% BONUS' : '',
        bonusColor: pct >= 40 ? '#FFC24B' : '#AEE45D',
        bonusDisplay: pct > 0 ? 'block' : 'none',
      });
      return {
        shopTabs: [
          mk('packs', 'PACKS'),
          mk('outfits', 'OUTFITS'),
          mk('coins', 'COINS', COIN_ICON),
          mk('gems', 'GEMS', GEM_ICON),
        ],
        packPaneDisplay: tab === 'packs' ? 'flex' : 'none',
        outfitPaneDisplay: tab === 'outfits' ? 'flex' : 'none',
        // Shop exclusives are only ever bought, so this is where they are
        // sold - the knights page offers the same ones per hero.
        shopSkins: SKINS.filter((d) => d.unlock.kind === 'gems').map((d) =>
          skinTile(d, d.cls.toUpperCase())
        ),
        coinPaneDisplay: tab === 'coins' ? 'flex' : 'none',
        gemPaneDisplay: tab === 'gems' ? 'flex' : 'none',
        coinBundles: COIN_BUNDLES.map((b) => {
          const can = st.profile.gems >= (b.gems ?? 0);
          return Object.assign(
            {
              amount: b.amount.toLocaleString(),
              gems: b.gems,
              tint: b.tint,
              buy: (e: FxEvent) => fxs.buyCoins(app, b, e, can, fxHelpers()),
              inAnim: fxs.listIn(
                'shop',
                st.phase === 'shop' && (st.shopTab || 'packs'),
                COIN_BUNDLES.indexOf(b) * 40
              ),
              ...coinStack(COIN_BUNDLES.indexOf(b)),
              cursor: can ? 'pointer' : 'not-allowed',
              opacity: can ? 1 : 0.5,
              btnBg: can ? BTN.secondary.bg : BTN.disabled.bg,
              btnShadow: can ? BTN.secondary.shadow : BTN.disabled.shadow,
            },
            bonus(bundleBonusPct(COIN_BUNDLES, b))
          );
        }),
        gemBundles: GEM_BUNDLES.map((b) =>
          Object.assign(
            {
              amount: b.amount.toLocaleString(),
              // Reddit's payment guidelines want purchase buttons to read
              // "Use N" next to the official gold icon, not a free-form price.
              priceLabel: 'Use ' + (b.gold ?? 0).toLocaleString('en-US'),
              priceAria: 'Use ' + (b.gold ?? 0) + ' Reddit Gold',
              tint: b.tint,
              buy: (e: FxEvent) => fxs.buyGems(app, b, e, fxHelpers()),
              inAnim: fxs.listIn(
                'shop',
                st.phase === 'shop' && (st.shopTab || 'packs'),
                GEM_BUNDLES.indexOf(b) * 40
              ),
            },
            bonus(bundleBonusPct(GEM_BUNDLES, b))
          )
        ),
      };
    })(),
    shopDeals: ((): DealsUi => {
      const board = st.deals;
      const tab = st.shopTab || 'packs';
      if (!board || !board.deals.length)
        return { display: 'none', resetLabel: '', tiles: [] };
      const left = Math.max(0, board.resetAt - Date.now());
      const h = Math.floor(left / 3_600_000);
      const m = Math.floor((left % 3_600_000) / 60_000);
      const tiles = board.deals.map((d, i): DealTileUi => {
        const bal = d.cur === 'gems' ? st.profile.gems : st.profile.coins;
        const can = !d.bought && bal >= d.price && !st.dealBuying;
        const g = d.kind === 'gear' ? GEAR_BY_ID[d.itemId] : undefined;
        const pk = d.kind === 'pack' ? packById(d.itemId) : null;
        const owned = g ? st.profile.gear[g.id] || 0 : 0;
        return {
          name: g ? g.name : pk ? pk.name : '???',
          kindLabel: g
            ? g.rarity.toUpperCase() + (owned ? ' CARD' : ' - NEW!')
            : 'PACK',
          img: g ? getGearImageUrl(g.id) : pk ? pk.img : '',
          isGear: !!g,
          tint: g
            ? RARITY_OUTLINE[g.rarity] || '#9FB3D1'
            : pk
              ? pk.tint
              : '#9FB3D1',
          curIcon: d.cur === 'gems' ? GEM_ICON : COIN_ICON,
          price: String(d.price),
          was: d.was > d.price ? String(d.was) : '',
          offLabel: d.pctOff > 0 ? '-' + d.pctOff + '%' : '',
          sold: d.bought,
          buy: (e) =>
            fxs.buyDeal(app, d, e, bal >= d.price && !d.bought, fxHelpers()),
          cursor: d.bought ? 'default' : can ? 'pointer' : 'not-allowed',
          opacity: can || d.bought ? 1 : 0.5,
          btnBg: d.bought
            ? BTN.disabled.bg
            : can
              ? BTN.primary.bg
              : BTN.disabled.bg,
          btnShadow: d.bought
            ? BTN.disabled.shadow
            : can
              ? BTN.primary.shadow
              : BTN.disabled.shadow,
          btnLabel: d.bought ? 'SOLD' : String(d.price),
          inAnim: fxs.listIn('shop', st.phase === 'shop' && tab, i * 40),
        };
      });
      return {
        display: tab === 'packs' ? 'flex' : 'none',
        resetLabel: 'NEW IN ' + (h > 0 ? h + 'H ' : '') + m + 'M',
        tiles,
      };
    })(),
    shopMsgDisplay: st.shopMsg ? 'block' : 'none',
    shopPacks: PACKS.map((p) => {
      const bal = p.cur === 'gems' ? st.profile.gems : st.profile.coins;
      const can = bal >= p.price;
      return {
        name: p.name,
        blurb: p.blurb,
        tint: p.tint,
        cards: p.cards,
        img: p.img,
        price: p.price,
        curIcon: p.cur === 'gems' ? GEM_ICON : COIN_ICON,
        odds: p.odds.map(([r, w]: [string, number]) => ({
          label: r.toUpperCase(),
          pct: w + '%',
          color: RARITY_OUTLINE[r] || '#9FB3D1',
        })),
        buy: (e: FxEvent) => fxs.buyPack(app, p, e, can, fxHelpers()),
        swayDelay: -(PACKS.indexOf(p) * 0.9).toFixed(1) + 's',
        inAnim: fxs.listIn(
          'shop',
          st.phase === 'shop' && (st.shopTab || 'packs'),
          PACKS.indexOf(p) * 40
        ),
        shineDelay: (PACKS.indexOf(p) * 0.7).toFixed(1) + 's',
        cursor: can ? 'pointer' : 'not-allowed',
        opacity: can ? 1 : 0.5,
        btnBg: can ? BTN.primary.bg : BTN.disabled.bg,
        btnShadow: can ? BTN.primary.shadow : BTN.disabled.shadow,
      };
    }),
    ...(() => {
      const packs = st.profile.packs;
      const gear = st.profile.gear;
      const bag = PACKS.filter((p) => (packs[p.id] || 0) > 0).map((p) => ({
        name: p.name,
        tint: p.tint,
        cards: p.cards,
        img: p.img,
        count: packs[p.id],
        open: app.openPack(p.id),
        inAnim: fxs.listIn(
          'bag',
          st.phase === 'inventory' && (st.invTab || 'packs'),
          PACKS.filter((q) => (packs[q.id] || 0) > 0).indexOf(p) * 40
        ),
      }));
      const ownedCount = GEAR.filter((g) => (gear[g.id] || 0) > 0).length;
      const tab = st.invTab || 'packs';
      const packTotal = PACKS.reduce((n, p) => n + (packs[p.id] || 0), 0);
      const filter = st.gearFilter || 'all';
      const shown = gearInFilter(filter, gear);
      return {
        bagPacks: bag,
        noPacksDisplay: bag.length ? 'none' : 'flex',
        packsPaneDisplay: tab === 'packs' ? 'flex' : 'none',
        gearPaneDisplay: tab === 'gear' ? 'flex' : 'none',
        invTabs: [
          {
            label: 'PACKS',
            count: packTotal,
            run: app.pickInvTab('packs'),
            bg: tab === 'packs' ? '#428FFB' : 'transparent',
            fg: tab === 'packs' ? '#FFFFFF' : '#8A9BBF',
          },
          {
            label: 'GEAR',
            count: ownedCount + '/' + GEAR.length,
            run: app.pickInvTab('gear'),
            bg: tab === 'gear' ? '#428FFB' : 'transparent',
            fg: tab === 'gear' ? '#FFFFFF' : '#8A9BBF',
          },
        ],
        collectionLine:
          ownedCount +
          ' of ' +
          GEAR.length +
          ' gear found. Tap a piece to inspect it - only gear you own can go in a loadout.',
        collectionCount: ownedCount + '/' + GEAR.length,
        collectionPct:
          Math.round((ownedCount / Math.max(1, GEAR.length)) * 100) + '%',
        rarityTally: RARITY_ORDER.map((r) => {
          const all = GEAR.filter((g) => g.rarity === r);
          const own = all.filter((g) => (gear[g.id] || 0) > 0).length;
          return {
            label: r.toUpperCase(),
            color: RARITY_OUTLINE[r] || '#9FB3D1',
            tally: own + '/' + all.length,
            fg: own === all.length && all.length ? '#FFF2B0' : '#CBD9EC',
          };
        }),
        gearFilters: GEAR_FILTERS.map((f) => {
          const on = filter === f;
          return {
            label: GEAR_FILTER_LABEL[f],
            count: String(gearInFilter(f, gear).length),
            run: app.pickGearFilter(f),
            bg: on ? '#FCE270' : '#1D2956',
            fg: on ? '#000000' : '#CBD9EC',
            bd: on ? '#000000' : '#304A69',
            shadow: on
              ? '0 -2px 0 0 #FF961D inset, 0 2px 0 0 #FFF inset'
              : 'none',
            badgeBg: on ? '#141D2E' : '#428FFB',
          };
        }),
        collectionEmptyDisplay: shown.length ? 'none' : 'flex',
        collectionEmptyLine:
          filter === 'owned'
            ? 'No gear yet. Open a pack to start the collection.'
            : 'Nothing here yet.',
        // Unowned cards stay VISIBLE but blacked out, so the collection reads
        // as a set with holes rather than a short list.
        collection: shown.map((g, gi) => {
          const n = gear[g.id] || 0;
          const col = RARITY_OUTLINE[g.rarity] || '#9FB3D1';
          const shiny =
            n > 0 && (g.rarity === 'Epic' || g.rarity === 'Legendary');
          const lvl = app.gearLevel(g.id);
          const next = upgradeCost(g.rarity, lvl);
          const ready = app.canUpgradeGear(g.id);
          // The bar reads spare copies toward the next level, full at max.
          const pct = !next
            ? 100
            : Math.min(100, Math.round((spareCopies(n) / next.copies) * 100));
          // The piece just levelled plays its pop once the modal closes on it.
          const leveled =
            !st.cardInfo && st.gearLeveled === g.id && !fx.reduced();
          return {
            short: g.name.replace(/^(Warrior|Archer|Mage) /, ''),
            tier: n > 0 ? g.rarity : 'none',
            tileClass: 'glb-tile' + (ready ? ' glb-tile-ready' : ''),
            ready,
            tileAnim: leveled
              ? 'glbTileLeveled 900ms cubic-bezier(.3,1.5,.5,1) 120ms both'
              : undefined,
            ringDisplay: n > 0 && g.rarity === 'Legendary' ? 'block' : 'none',
            ringColor: col,
            iconClass: 'glb-tile-icon' + (shiny ? ' glb-tile-icon-idle' : ''),
            iconDelay: ((gi % 5) * 0.3).toFixed(2) + 's',
            barDisplay: n > 0 ? 'block' : 'none',
            barPct: pct + '%',
            barBg: !next ? '#FCE370' : ready ? '#AEE45D' : '#4F92F0',
            barGlow:
              ready || !next
                ? '0 0 6px ' + (ready ? '#AEE45D' : '#FCE370')
                : 'none',
            barDelay: 260 + (gi % 8) * 40 + 'ms',
            arrowDisplay: ready ? 'flex' : 'none',
            badgeClass: ready ? 'glb-badge-ready' : undefined,
            leveledDisplay: leveled ? 'block' : 'none',
            icon: getGearImageUrl(g.id) || EFFECT_ICON[g.effect],
            typeIcon: EFFECT_ICON[g.effect],
            typeDisplay: n > 0 ? 'block' : 'none',
            bd: n > 0 ? col : '#304A69',
            opacity: n > 0 ? 1 : 0.45,
            filter: n > 0 ? 'none' : 'grayscale(1) brightness(.45)',
            // The rarity glow lives on the wrapper's pulse layer (game.css).
            glow: 'none',
            sheenDisplay: shiny ? 'block' : 'none',
            sheenDelay: ((gi % 7) * 0.45).toFixed(2) + 's',
            lockDisplay: n > 0 ? 'none' : 'flex',
            // Level in the tier's colour, and a green badge once spare copies
            // and coins buy the next.
            count: n > 0 ? 'LV' + tierLevelOf(lvl) : '',
            countDisplay: n > 0 ? 'flex' : 'none',
            countBg: ready ? '#AEE45D' : '#141212',
            countFg: ready ? '#141212' : TIER_COLOR[gearTierOf(lvl)],
            inAnim: fxs.listIn(
              'bagGear',
              st.phase === 'inventory' &&
                st.invTab === 'gear' &&
                'gear:' + filter,
              Math.floor(gi / 4) * 45 + (gi % 4) * 20
            ),
            inspect: app.inspectCard(g.id),
          };
        }),
      };
    })(),
    ...(() => {
      const op = st.openPack;
      if (!op) {
        return {
          openTitle: '',
          openTint: '#9FB3D1',
          openCards: [],
          openFooter: '',
          openGlow: '',
          openPackImg: '',
          sealedDisplay: 'none',
          cardsDisplay: 'none',
          collectDisplay: 'none',
          skipDisplay: 'none',
        };
      }
      const pack = packById(op.id)!;
      const left = op.cards.length - op.shown;
      const done = op.torn && left <= 0;
      return {
        openTitle: pack.name,
        openTint: pack.tint,
        openGlow: pack.glow,
        openPackImg: pack.img,
        sealedDisplay: op.torn ? 'none' : 'flex',
        cardsDisplay: op.torn ? 'flex' : 'none',
        collectDisplay: done ? 'flex' : 'none',
        skipDisplay:
          op.torn && left > 0 && op.cards.length > 1 ? 'flex' : 'none',
        openFooter: !op.torn
          ? ''
          : left > 0
            ? op.cards.length > 1
              ? 'Tap to reveal - ' + left + ' left'
              : 'Tap to reveal'
            : app.packSummary(op),
        openCards: op.cards.map((c, i) => {
          const shown = i < op.shown;
          const col = RARITY_OUTLINE[c.gear.rarity] || '#9FB3D1';
          return {
            short: c.gear.name.replace(/^(Warrior|Archer|Mage) /, ''),
            icon: getGearImageUrl(c.gear.id) || EFFECT_ICON[c.gear.effect],
            bd: shown ? col : '#141212',
            w: op.cards.length > 1 ? '96px' : '150px',
            anim: shown ? 'glReveal 420ms ease-out both' : 'none',
            glow:
              shown &&
              (c.gear.rarity === 'Epic' || c.gear.rarity === 'Legendary')
                ? '0 0 14px 3px ' + col
                : 'none',
            faceDisplay: shown ? 'block' : 'none',
            backDisplay: shown ? 'none' : 'flex',
            newDisplay: shown && c.isNew ? 'flex' : 'none',
            dupeDisplay: shown && !c.isNew ? 'flex' : 'none',
            owned: 'x' + c.owned,
            // Only a new card takes on the pack's tier, so only it wears it.
            tierDisplay:
              shown && c.isNew && (c.tier === 'Silver' || c.tier === 'Gold')
                ? 'flex'
                : 'none',
            tierLabel: String(c.tier || '').toUpperCase(),
            tierColor: c.tier === 'Gold' ? TIER_COLOR.Gold : TIER_COLOR.Silver,
          };
        }),
      };
    })(),

    closeCardInfo: app.closeCardInfo,
    ...(() => {
      const g0 = st.cardInfo ? GEAR.find((x) => x.id === st.cardInfo) : null;
      const g = g0 ? lv(g0) : null;
      if (!g) {
        return {
          cardInfoDisplay: 'none',
          cardInfoIcon: '',
          cardInfoName: '',
          cardInfoRarity: '',
          cardInfoRarityColor: '#8A93B5',
          cardInfoClass: '',
          cardInfoType: '',
          cardInfoTypeIcon: '',
          cardInfoTypeColor: '#8B7355',
          cardInfoOwn: '',
          cardInfoOwnColor: '#8B7355',
          cardInfoWhat: '',
          cardInfoFilter: 'none',
          cardInfoRiderDisplay: 'none',
          cardInfoRiderIcon: '',
          cardInfoRiderColor: '#CBD9EC',
          cardInfoRiderTitle: '',
          cardInfoRiderText: '',
          cardInfoKey: '',
          cardInfoGlow: '#8A93B5',
          cardInfoRaysDisplay: 'none',
          cardInfoSparkDisplay: 'none',
          cardInfoLockDisplay: 'none',
          cardInfoLinks: [],
          cardInfoPos: '',
          cardInfoNavDisplay: 'none',
          cardInfoPrev: app.closeCardInfo,
          cardInfoNext: app.closeCardInfo,
          cardInfoCta: 'CLOSE',
          cardInfoCtaRun: app.closeCardInfo,
          cardInfoCtaBg: BTN_BLUE.bg,
          cardInfoCtaShadow: BTN_BLUE.shadow,
          cardInfoCtaAnim: 'none',
          cardInfoLevel: '',
          cardInfoLevelColor: '#FFF2B0',
          cardInfoUpDisplay: 'none',
          cardInfoUpLabel: '',
          cardInfoUpCopies: '',
          cardInfoUpCopiesColor: '#CBD9EC',
          cardInfoUpCoins: '',
          cardInfoUpCoinsColor: '#CBD9EC',
          cardInfoUpCostDisplay: 'none',
          cardInfoUpRun: null,
          cardInfoUpBg: BTN.disabled.bg,
          cardInfoUpShadow: BTN.disabled.shadow,
          cardInfoUpCursor: 'default',
          cardInfoUpOpacity: 1,
          cardInfoUpClass: '',
          cardInfoUpAnim: 'none',
          cardInfoUpBandDisplay: 'none',
          cardInfoPips: [],
          cardInfoBarPct: '0%',
          cardInfoBarBg: '#4F92F0',
          cardInfoSalvageDisplay: 'none',
          cardInfoShards: '',
          cardInfoSalvageLabel: '',
          cardInfoSalvageRun: null,
          cardInfoSalvageOpacity: 1,
          cardInfoSalvageCursor: 'default',
          cardInfoBarKey: '',
          cardInfoGearMini: '',
          cardInfoLvBadge: '',
          cardInfoLvColor: '#FFF2B0',
          cardInfoLvKey: '',
          cardInfoLvAnim: 'none',
        };
      }
      const n = st.profile.gear[g.id] || 0;
      const shiny = n > 0 && (g.rarity === 'Epic' || g.rarity === 'Legendary');
      const level = app.gearLevel(g.id);
      const cost = upgradeCost(g.rarity, level);
      const promo = isPromotion(level);
      const tier = gearTierOf(level);
      const tierLv = tierLevelOf(level);
      const tierCol = TIER_COLOR[tier];
      const base = g.variantOf ? GEAR_BY_ID[g.variantOf] : null;
      const spare = spareCopies(n);
      // Shards of the card's rarity cover copies it is short of.
      const shards = st.profile.shards[g.rarity];
      const have = spare + shards;
      const block = upgradeBlock(g.rarity, n, level, st.profile.coins, shards);
      const canUp = block === null && !st.gearUpgrading;
      // Fresh off a level-up: the new pip, the badge and the stats celebrate.
      const fresh = st.gearLeveled === g.id && !fx.reduced();
      const col = RARITY_OUTLINE[g.rarity] || '#9FB3D1';
      // The power the next level would fight with, for the level-up animation.
      const nextPower = cost ? atLevel(g0!, level + 1).power : g.power;
      // Prev/next walk the same filtered list the grid shows, wrapping round.
      const list = gearInFilter(st.gearFilter || 'all', st.profile.gear);
      const at0 = list.findIndex((x) => x.id === g.id);
      const step = (d: number) =>
        at0 < 0 || list.length < 2
          ? app.closeCardInfo
          : app.inspectCard(list[(at0 + d + list.length) % list.length]!.id);
      const rd = riderOf(g.id);
      const R = rd ? RID[rd.r] : null;
      const m = app.mflags();
      const at = (k: number) => magnitudeFor(g.power, k, m);
      const verb =
        g.effect === 'attack'
          ? 'deals'
          : g.effect === 'block'
            ? 'gives'
            : 'heals';
      const unit =
        g.effect === 'attack'
          ? ' damage'
          : g.effect === 'block'
            ? ' block'
            : ' HP';
      return {
        cardInfoDisplay: 'flex',
        cardInfoIcon: getGearImageUrl(g.id) || EFFECT_ICON[g.effect],
        cardInfoFilter: n > 0 ? 'none' : 'grayscale(1) brightness(.5)',
        cardInfoName: g.name.replace(/^(Warrior|Archer|Mage) /, ''),
        cardInfoRarity: g.rarity.toUpperCase(),
        cardInfoRarityColor:
          n > 0 ? RARITY_OUTLINE[g.rarity] || '#9FB3D1' : '#8A93B5',
        cardInfoClass: g.cls === 'Hero' ? 'WARRIOR' : g.cls.toUpperCase(),
        cardInfoType: EFFECT_LABEL[g.effect],
        cardInfoTypeIcon: EFFECT_ICON[g.effect],
        cardInfoTypeColor: EFFECT_COLOR[g.effect],
        cardInfoOwn:
          n > 0
            ? n === 1
              ? 'Owned - no spare copies'
              : 'Owned x' + n + ' - ' + spare + ' spare'
            : 'Not found yet - pull it from a pack',
        cardInfoOwnColor: n > 0 ? '#2E8B57' : '#8B7355',
        cardInfoWhat:
          (base
            ? 'A remix of ' + base.name + ', and never equipped beside it. '
            : '') +
          'A 3-link ' +
          verb +
          ' ' +
          at(3) +
          unit +
          ', a 4-link ' +
          at(4) +
          ', a 5-link ' +
          at(5) +
          '.',
        cardInfoRiderDisplay: R ? 'flex' : 'none',
        cardInfoRiderIcon: R ? R.icon : '',
        cardInfoRiderColor: R ? R.color : '#CBD9EC',
        cardInfoRiderTitle: R
          ? 'At link ' + rd!.at + '+, ' + R.verb(rd!.v) + '.'
          : '',
        cardInfoRiderText: R ? R.blurb : '',
        cardInfoKey: g.id,
        cardInfoGlow: n > 0 ? RARITY_OUTLINE[g.rarity] || '#9FB3D1' : '#8A93B5',
        cardInfoRaysDisplay: n > 0 ? 'block' : 'none',
        cardInfoSparkDisplay: shiny ? 'block' : 'none',
        cardInfoLockDisplay: n > 0 ? 'none' : 'flex',
        cardInfoLinks: [3, 4, 5].map((k, i) => ({
          label: k + '-LINK',
          value: String(at(k)),
          unit: unit.trim().toUpperCase(),
          color: EFFECT_COLOR[g.effect] || '#1D2956',
          // Remounted per level, so a level-up replays the bump on each stat.
          key: level + ':' + k,
          anim: fx.reduced()
            ? 'none'
            : fresh
              ? 'glbStatBump 620ms cubic-bezier(.3,1.6,.5,1) ' +
                (520 + i * 90) +
                'ms both'
              : 'glsRise 360ms cubic-bezier(.2,.9,.3,1) ' +
                (380 + i * 70) +
                'ms both',
        })),
        cardInfoPos: at0 < 0 ? '' : at0 + 1 + ' / ' + list.length,
        cardInfoNavDisplay: at0 < 0 || list.length < 2 ? 'none' : 'flex',
        cardInfoPrev: step(-1),
        cardInfoNext: step(1),
        cardInfoCta: n > 0 ? 'CLOSE' : 'GET PACKS',
        cardInfoCtaRun: n > 0 ? app.closeCardInfo : app.goShop,
        cardInfoCtaBg: n > 0 ? BTN_BLUE.bg : BTN_GOLD.bg,
        cardInfoCtaShadow: n > 0 ? BTN_BLUE.shadow : BTN_GOLD.shadow,
        cardInfoCtaAnim:
          n > 0 || fx.reduced() ? 'none' : 'wmBreath 1.6s ease-in-out infinite',
        cardInfoLevel: n > 0 ? levelLabel(level) + ' / ' + tierMaxOf(tier) : '',
        cardInfoLevelColor: tierCol,
        cardInfoUpDisplay: n > 0 ? 'flex' : 'none',
        cardInfoUpLabel: !cost
          ? 'MAX LEVEL'
          : st.gearUpgrading
            ? promo
              ? 'PROMOTING...'
              : 'LEVELLING...'
            : promo
              ? 'PROMOTE TO ' + gearTierOf(level + 1).toUpperCase()
              : 'LEVEL UP   LV ' + tierLv + ' > ' + (tierLv + 1),
        cardInfoUpCopies: cost
          ? Math.min(have, cost.copies) + '/' + cost.copies + ' copies'
          : '',
        cardInfoUpCopiesColor:
          cost && have >= cost.copies ? '#AEE45D' : '#FF8A94',
        // Salvage: two spares into a shard any card of this rarity can use.
        cardInfoSalvageDisplay: n > 0 ? 'flex' : 'none',
        cardInfoShards:
          shards +
          ' ' +
          g.rarity.toUpperCase() +
          (shards === 1 ? ' SHARD' : ' SHARDS'),
        cardInfoSalvageLabel:
          'SALVAGE ' + SALVAGE_COPIES_PER_SHARD + ' SPARES > 1 SHARD',
        cardInfoSalvageRun: canSalvage(n) ? app.salvageGear(g.id) : null,
        cardInfoSalvageOpacity: canSalvage(n) ? 1 : 0.45,
        cardInfoSalvageCursor: canSalvage(n) ? 'pointer' : 'default',
        cardInfoUpCoins: cost ? String(cost.coins) : '',
        cardInfoUpCoinsColor:
          cost && st.profile.coins >= cost.coins ? '#FCE370' : '#FF8A94',
        cardInfoUpCostDisplay: cost ? 'flex' : 'none',
        // Short of copies or coins still answers the press - with a reject
        // shake on what is missing - so the button never feels dead.
        cardInfoUpRun:
          cost && n > 0
            ? (e: FxEvent) =>
                gearUp.upgradeGear(
                  app,
                  {
                    id: g.id,
                    block,
                    copies: cost.copies,
                    color: promo ? TIER_COLOR[gearTierOf(level + 1)] : col,
                    stamp: promo
                      ? gearTierOf(level + 1).toUpperCase() + '!'
                      : 'LEVEL UP!',
                    step: promo
                      ? tier.toUpperCase() +
                        '  >  ' +
                        gearTierOf(level + 1).toUpperCase()
                      : 'LV ' + tierLv + '  >  LV ' + (tierLv + 1),
                    fromPower: g.power,
                    toPower: nextPower,
                  },
                  e,
                  fxHelpers()
                )
            : null,
        cardInfoUpBg: canUp ? BTN_GOLD.bg : BTN.disabled.bg,
        cardInfoUpShadow: canUp ? BTN_GOLD.shadow : BTN.disabled.shadow,
        cardInfoUpCursor: cost ? 'pointer' : 'default',
        cardInfoUpOpacity: canUp || !cost ? 1 : 0.75,
        cardInfoUpClass: cost ? 'glb-press' : '',
        cardInfoUpAnim:
          canUp && !fx.reduced()
            ? 'wmBreath 1.6s ease-in-out infinite'
            : 'none',
        cardInfoUpBandDisplay: canUp ? 'block' : 'none',
        // Ten pips per tier. Gold runs long, so its pips count the current
        // ten levels and refill every ten.
        cardInfoPips: Array.from({ length: TIER_LEVELS }, (_, i) => {
          const filled =
            tier === 'Gold' ? ((tierLv - 1) % TIER_LEVELS) + 1 : tierLv;
          const lit = i < filled;
          const gained = fresh && i === filled - 1;
          const nextPip = !lit && i === filled && canUp;
          return {
            bg: lit ? (gained ? '#FFFFFF' : tierCol) : '#0E1730',
            bd: lit ? '#000000' : nextPip ? '#AEE45D' : '#304A69',
            glow: lit ? '0 0 6px ' + tierCol : 'none',
            anim: fx.reduced()
              ? 'none'
              : gained
                ? 'glbPipGain 760ms cubic-bezier(.3,1.7,.5,1) 380ms both'
                : nextPip
                  ? 'glbPipNext 1s ease-in-out infinite'
                  : 'glsOrbitIn 260ms cubic-bezier(.2,1.5,.4,1) ' +
                    (540 + i * 45) +
                    'ms both',
          };
        }),
        cardInfoBarPct: !cost
          ? '100%'
          : Math.min(100, Math.round((have / cost.copies) * 100)) + '%',
        cardInfoBarBg: !cost
          ? '#FCE370'
          : have >= cost.copies
            ? '#AEE45D'
            : '#4F92F0',
        // Keyed by level so the bar refills from empty after a level-up.
        cardInfoBarKey: g.id + ':' + level,
        cardInfoGearMini: getGearImageUrl(g.id) || EFFECT_ICON[g.effect],
        cardInfoLvBadge: n > 0 ? 'LV' + tierLv : '',
        cardInfoLvColor: tierCol,
        cardInfoLvKey: g.id + ':' + level,
        cardInfoLvAnim: fx.reduced()
          ? 'none'
          : fresh
            ? 'glbLvSlam 700ms cubic-bezier(.3,1.6,.5,1) 300ms both'
            : 'glsOrbitIn 360ms cubic-bezier(.2,1.5,.4,1) 460ms both',
      };
    })(),

    isSplash: st.phase === 'splash',
    isHome: st.phase === 'home',
    /* The shell's size and bezel are CSS (.gl-page / .gl-frame / .gl-shell), so
       a phone-sized viewport can drop the frame without the view model or the
       board measurement knowing anything about it. */
    frameDisplay: st.phase === 'splash' ? 'none' : 'flex',
    splashActions: [
      {
        label: 'PLAY',
        run: app.goStep('home'),
        bg: BTN.primary.bg,
        shadow: BTN.primary.shadow,
      },
    ],
    /* Bottom app bar: Shop and Quests left of centre, Fight centre and
         raised, Duel and Bag right of it. Leaderboard moved into the header
         menu and How To Play into the header's own control. */
    /* Bottom app bar, matching the game's own Menu/MenuButton: a blurred
         #282A3C panel with #1D1C24 rule, buttons TALLER than the bar so they
         break its top and bottom edge, and the active tab carrying the blue
         fill, the MenuButtonPatten overlay and a stroked label floating above
         it. FIGHT is the active tab here since it is the default action.
         Deviation: the inactive tabs keep a small label, because BattlePass
         art does not yet read as Duel. Quests carries Neura Knights' alert
         dot while anything on the board is waiting to be claimed. */
    navItems: [
      {
        label: 'SHOP',
        run: app.goShop,
        img: NAV_ICON.shop,
        icon: '30px',
        active: false,
      },
      {
        label: 'QUESTS',
        run: app.goQuests,
        img: NAV_ICON.quests,
        icon: '30px',
        active: false,
        alert: questClaimable > 0 || !!st.streak?.claimable,
      },
      {
        label: 'FIGHT',
        run: app.goFight,
        img: NAV_ICON.fight,
        icon: '34px',
        active: true,
      },
      {
        label: 'DUEL',
        run: app.goDuelLobby,
        img: NAV_ICON.duel,
        icon: '28px',
        active: false,
        soon: !DUEL_ENABLED,
      },
      {
        label: 'BAG',
        run: app.goInventory,
        img: NAV_ICON.bag,
        alert: Object.values(st.profile.packs || {}).some(
          (c) => typeof c === 'number' && c > 0
        ),
        icon: '30px',
        active: false,
      },
    ].map((n, k) =>
      Object.assign({}, n, {
        bd: n.active ? '#1D1C24' : 'transparent',
        bg: n.active ? '#428FFB' : 'transparent',
        patternDisplay: n.active ? 'block' : 'none',
        tipDisplay: n.active ? 'flex' : 'none',
        subDisplay: n.active ? 'none' : 'block',
        nudge: k === 0 ? '0' : '-2px',
        z: n.active ? 2 : 1,
        alertDisplay: 'alert' in n && n.alert ? 'block' : 'none',
        fx: n.label.toLowerCase(),
        soonDisplay: 'soon' in n && n.soon ? 'block' : 'none',
        dim: 'soon' in n && n.soon ? 'grayscale(1) brightness(.6)' : 'none',
      })
    ),
    toggleHomeMenu: app.toggleHomeMenu,
    openStack: app.openStack,
    homeMenuDisplay: st.homeMenu ? 'flex' : 'none',
    homeMenuOpen: st.homeMenu,
    homeMenuItems: [
      // The post's map: past its intro, the full game is a menu row away.
      ...(app.postMode && app.postIntroDone
        ? [
            {
              label: 'EXPANDED MODE',
              icon: 'expand',
              run: (e: ReactMouseEvent) => {
                app.toggleHomeMenu();
                app.openFullGame(e.nativeEvent);
              },
            },
          ]
        : []),
      { label: 'HOW TO PLAY', icon: 'how', run: app.openHowFromMenu },
      { label: 'WAR CHEST', icon: 'chest', run: app.openWarChestFromMenu },
      { label: 'FLAIR', icon: 'flair', run: app.openFlairFromMenu },
      { label: 'SETTINGS', icon: 'settings', run: app.openSettingsFromMenu },
    ],
    /* ---------- the map ---------- *

       HOME IS THE MAP, the way Neura Knights' home is: the artwork fills the
       screen, the locations are pins on it, and tapping one opens a panel with
       the way in. No title card and no best-run panel - the road itself is the
       screen, and the ladder moved into the header menu. */
    mapArt: MAP_ART.url,
    mapWrapRef: app.mapWrapRef,
    onMapDown: app.onMapDown,
    onMapMove: app.onMapMove,
    onMapUp: app.onMapUp,
    onMapClickCapture: app.onMapClickCapture,
    mapFrame: (() => {
      const f = app.mapFrame();
      return {
        w: f.w + 'px',
        h: f.h + 'px',
        transform: 'translate3d(' + f.x + 'px,' + f.y + 'px,0)',
      };
    })(),
    /* The ascension badge is the only place the run's difficulty tier is
       stated, so it shows even at zero rather than appearing from nowhere on
       the first King kill. */
    ascensionLabel: 'A' + st.profile.ascension,
    ascensionColor: st.profile.ascension > 0 ? '#FFF2B0' : '#9DB4D4',
    ...levelStrip(st.profile),
    mapPins: LOCATIONS.map((loc, i) => {
      const cleared = i < st.profile.progress;
      // The Daily Battle post's own location is open past the frontier too.
      const open = i <= st.profile.progress || loc.id === st.daily?.locationId;
      const next = i === st.profile.progress;
      const isOpen = st.openLocation === loc.id;
      return {
        id: loc.id,
        // Percentages against the artwork, so a pin stays put at any scale.
        top: loc.at.top ?? 'auto',
        bottom: loc.at.bottom ?? 'auto',
        left: loc.at.left ?? 'auto',
        right: loc.at.right ?? 'auto',
        // The sprite scales with the art, so its body lands where `at` meant.
        width: (loc.pinW / MAP_ART.w) * 100 + '%',
        url: mapPinUrlFor(
          loc.pin,
          !open ? 'Locked' : isOpen ? 'Active' : 'Default'
        ),
        tap: app.tapLocation(loc.id),
        // The open pin and its panel sit above the others, or a neighbour's
        // sprite would overlap the panel that just opened.
        z: isOpen ? 6 : 4,
        // A pin that is next up pulses, so the road reads at a glance.
        anim: next && !isOpen ? 'glLoom 1800ms ease-in-out infinite' : 'none',
        newDisplay: next && !isOpen ? 'block' : 'none',
        panelDisplay: isOpen ? 'flex' : 'none',
        /* The panel sits BESIDE the pin, anchored to the pin's outer edge with
           a small gap - not overlapping it. Pins on the right-hand side of the
           map open leftwards and vice versa, so a panel never runs off the
           shell. */
        panelLeft: loc.at.right !== undefined ? 'auto' : 'calc(100% + 8px)',
        panelRight: loc.at.right !== undefined ? 'calc(100% + 8px)' : 'auto',
        name: loc.name,
        blurb: open
          ? loc.blurb
          : 'Take the location before this one to open the road.',
        bossUrl: monsterUrlFor(loc.boss),
        bossName: loc.boss.toUpperCase(),
        waves:
          loc.minWaves === loc.maxWaves
            ? loc.minWaves + ' WAVES'
            : loc.minWaves + '-' + loc.maxWaves + ' WAVES',
        tag: cleared ? 'CLEARED' : next ? 'NEXT' : open ? 'DAILY' : 'LOCKED',
        tagBg: cleared ? '#2E8B57' : next || open ? '#FCE370' : '#3A4C74',
        tagFg: open && !cleared ? '#1D2956' : '#FFFFFF',
        // A locked pin opens a panel that explains itself, but has no way in.
        enter: open ? app.pickLocation(loc.id) : null,
        enterLabel: open ? 'ENTER' : 'LOCKED',
        enterBg: open ? BTN.primary.bg : BTN.disabled.bg,
        enterShadow: open ? BTN.primary.shadow : BTN.disabled.shadow,
        enterCursor: open ? 'pointer' : 'default',
        kingDisplay: loc.king ? 'flex' : 'none',
      };
    }),
    /* ---------- World Map (home) ---------- */
    wmLocked: LOCATIONS.filter(
      (loc, i) => !(i <= st.profile.progress || loc.id === st.daily?.locationId)
    ).map((loc) => loc.id),
    wmNext:
      LOCATIONS[Math.min(st.profile.progress, LOCATIONS.length - 1)]?.id ??
      null,
    wmFocusReq: st.wmFocusReq,
    wmEnter,
    nextCta,
    // Hidden while a location is focused (its own ENTER is up) and while the
    // coaching is pointing somewhere else on the map.
    nextCtaDisplay: nextCta && st.ftueStep === null ? 'flex' : 'none',
    nextCtaT: st.wmFocused ? 'translate3d(140%,0,0)' : 'translate3d(0,0,0)',
    wmFocus: (on: boolean) => {
      if (st.wmFocused !== on) app.setState({ wmFocused: on });
    },
    // The HUD and nav tuck off-screen while a location is focused.
    wmNavT: st.wmFocused ? 'translate3d(0,170%,0)' : 'translate3d(0,0,0)',
    wmHeaderT: st.wmFocused ? 'translate3d(0,-130%,0)' : 'translate3d(0,0,0)',
    wmChromeTr: st.wmFocused
      ? 'transform 240ms cubic-bezier(.6,0,.9,.4)'
      : 'transform 380ms cubic-bezier(.3,1.5,.5,1) 80ms',
    homeWallet: [
      { icon: COIN_ICON, value: st.profile.coins.toLocaleString() },
      { icon: GEM_ICON, value: String(st.profile.gems) },
      { icon: HEART_PIECE_ICON, value: String(st.profile.heartPieces) },
    ],
    closeLocation: app.closeLocation,
    scrimDisplay: st.openLocation ? 'block' : 'none',
    /* ---------- heart pieces ---------- */
    heartIcon: HEART_PIECE_ICON,
    heartPieces: pieces,
    heartPiecesDisplay: st.flow === 'duel' ? 'none' : 'flex',
    heartPiecesLabel:
      'YOU HAVE ' + pieces + ' HEART PIECE' + (pieces === 1 ? '' : 'S'),
    heartPiecesNote:
      "Beat a location's boss for the first time to earn one. Every " +
      HEART_PIECES_PER_CONTAINER +
      ' pieces give the hero you pick +' +
      HP_PER_HEART_CONTAINER +
      ' max HP for good (up to ' +
      MAX_HEART_CONTAINERS +
      ' times).',
    isHeroStep: st.phase === 'hero',
    isGearStep: st.phase === 'gear',
    /* The knights page is the hero step's scene off the run path: the same
       line-up and plate, the outfits laid out under it, and only a way back. */
    isKnights: st.phase === 'knights',
    heroScreenLabel: st.phase === 'knights' ? 'Knights' : 'Pick your hero',
    heroStandH:
      st.phase === 'knights'
        ? 'var(--gl-stand-h,min(22cqh,32cqw))'
        : 'var(--gl-stand-h,min(30cqh,40cqw))',
    knightsSkinsTitle: st.heroClass.toUpperCase() + ' OUTFITS',
    knightsSkinsCount:
      skinsFor(st.heroClass).filter((d) => skinOwned(d, st.profile.skins))
        .length +
      '/' +
      skinsFor(st.heroClass).length,
    knightsSkins:
      st.phase === 'knights'
        ? skinsFor(st.heroClass).map((d) => skinTile(d))
        : [],
    /* The map's way into the knights page: who you fight as, in what. */
    heroChip: (() => {
      const cls = st.heroClass;
      const [w, h] = HS_B[cls] ?? [126, 186];
      return {
        img: wornSkin(cls, st.profile.skinWorn, st.profile.skins).img,
        ar: w + '/' + h,
        name: cls.toUpperCase(),
        hp: 'HP ' + maxHpFor(heartsFor(st.profile.hearts, cls)),
        run: app.goKnights,
      };
    })(),
    wmChipT: st.wmFocused ? 'translate3d(-140%,0,0)' : 'translate3d(0,0,0)',
    /* The hero and gear screens serve both flows, so their footers name the
       flow they are in - a duel build that ended in "ENTER THE ARENA" would
       read as starting a run. */
    isDuelFlow: st.flow === 'duel',
    heroStepTitle:
      st.phase === 'knights'
        ? 'KNIGHTS'
        : st.flow === 'duel'
          ? 'PICK YOUR DUELLIST'
          : 'PICK YOUR HERO',
    startLabel: st.flow === 'duel' ? 'SAVE THIS FIVE' : 'ENTER THE ARENA',
    startRun: st.flow === 'duel' ? app.goDuelOptIn : app.startRun,
    heroStepActions:
      st.phase === 'knights'
        ? [
            {
              label: 'MAP',
              run: app.goMap,
              back: true,
              h: '46px',
              size: '15px',
              flex: '1 1 auto',
              bg: BTN.secondary.bg,
              shadow: BTN.secondary.shadow,
            },
          ]
        : [
            {
              label: st.flow === 'duel' ? 'CANCEL' : 'MAP',
              run: st.flow === 'duel' ? app.leaveDuelSetup : app.goMap,
              back: true,
              h: '46px',
              size: '13px',
              flex: '0 0 34%',
              bg: BTN.secondary.bg,
              shadow: BTN.secondary.shadow,
            },
            {
              label: 'NEXT',
              run: app.goStep('gear'),
              h: '46px',
              size: '15px',
              flex: '1 1 auto',
              bg: BTN.primary.bg,
              shadow: BTN.primary.shadow,
            },
          ],
    gearStepActions: [{ label: 'BACK', run: app.goStep('hero') }],
    heroImg: perk.img,
    heroName: st.heroClass.toUpperCase(),
    heroPerkLine: perk.line,
    equipRule: 'Equip 5 pieces of ' + st.heroClass + ' gear',
    /* Readout sitting with the slots, so checking what a piece does never means
         looking to the bottom of the screen. Carries everything the old floating
         panel did: payout at 3/4/5 links and the full effect text. */
    closePeek: app.closePeek,
    ...(() => {
      const g0 = st.peek ? GEAR.find((x) => x.id === st.peek) : null;
      const g = g0 ? lv(g0) : null;
      if (!g || g.cls !== st.heroClass || st.picked.indexOf(g.id) >= 0)
        return {
          peekDisplay: 'none',
          peekIcon: '',
          peekName: '',
          peekRarity: '',
          peekRarityColor: '#9FB3D1',
          peekTypeIcon: '',
          peekTypeColor: '#CBD9EC',
          peekPower: '',
          peekWhat: '',
          peekRiderDisplay: 'none',
          peekRiderIcon: '',
          peekRiderColor: '#CBD9EC',
          peekRiderTitle: '',
          peekRiderText: '',
        };
      const rd = riderOf(g.id);
      const R = rd ? RID[rd.r] : null;
      const m = app.mflags();
      const at = (n: number) => magnitudeFor(g.power, n, m);
      const verb =
        g.effect === 'attack'
          ? 'deals'
          : g.effect === 'block'
            ? 'gives'
            : 'heals';
      const unit =
        g.effect === 'attack'
          ? ' damage'
          : g.effect === 'block'
            ? ' block'
            : ' HP';
      return {
        peekDisplay: 'flex',
        peekIcon: getGearImageUrl(g.id) || EFFECT_ICON[g.effect],
        peekName: g.name.replace(/^(Warrior|Archer|Mage) /, ''),
        peekRarity: g.rarity.toUpperCase(),
        peekRarityColor: RARITY_OUTLINE[g.rarity] || '#9FB3D1',
        peekTypeIcon: EFFECT_ICON[g.effect],
        peekTypeColor: EFFECT_COLOR[g.effect],
        peekPower: g.power,
        peekWhat:
          'A 3-link ' +
          verb +
          ' ' +
          at(3) +
          unit +
          ', a 4-link ' +
          at(4) +
          ', a 5-link ' +
          at(5) +
          '.',
        peekRiderDisplay: R ? 'flex' : 'none',
        peekRiderIcon: R ? R.icon : '',
        peekRiderColor: R ? R.color : '#CBD9EC',
        peekRiderTitle: R
          ? 'At link ' + rd!.at + '+, ' + R.verb(rd!.v) + '.'
          : '',
        peekRiderText: R ? R.blurb : '',
      };
    })(),
    slotPrev: app.pageSlot(-1),
    slotNext: app.pageSlot(1),
    slotPagerDisplay: st.picked.filter(Boolean).length > 1 ? 'flex' : 'none',
    ...(() => {
      const g0 =
        st.lastGear && st.picked.indexOf(st.lastGear) >= 0
          ? GEAR.find((x) => x.id === st.lastGear)
          : null;
      const g = g0 ? lv(g0) : null;
      if (!g || g.cls !== st.heroClass)
        return {
          slotInfoIconDisplay: 'none',
          slotInfoIcon: '',
          slotInfoTypeIcon: '',
          slotInfoTypeColor: '#CBD9EC',
          slotInfoPower: '',
          slotInfoRarity: '',
          slotInfoRarityColor: '#9FB3D1',
          slotInfoName: 'Tap a slot to read it.',
          slotInfoWhat:
            'Each equipped piece becomes one orb colour on the board.',
          slotInfoRiderDisplay: 'none',
          slotInfoRiderIcon: '',
          slotInfoRiderColor: '#CBD9EC',
          slotInfoRiderTitle: '',
          slotInfoRiderText: '',
        };
      const rd = riderOf(g.id);
      const R = rd ? RID[rd.r] : null;
      const m = app.mflags();
      const at = (n: number) => magnitudeFor(g.power, n, m);
      const verb =
        g.effect === 'attack'
          ? 'deals'
          : g.effect === 'block'
            ? 'gives'
            : 'heals';
      const unit =
        g.effect === 'attack'
          ? ' damage'
          : g.effect === 'block'
            ? ' block'
            : ' HP';
      return {
        slotInfoIconDisplay: 'flex',
        slotInfoIcon: getGearImageUrl(g.id) || EFFECT_ICON[g.effect],
        slotInfoTypeIcon: EFFECT_ICON[g.effect],
        slotInfoTypeColor: EFFECT_COLOR[g.effect],
        slotInfoPower: g.power,
        slotInfoRarity: g.rarity.toUpperCase(),
        slotInfoRarityColor: RARITY_OUTLINE[g.rarity] || '#9FB3D1',
        slotInfoName: g.name.replace(/^(Warrior|Archer|Mage) /, ''),
        slotInfoWhat:
          'A 3-link ' +
          verb +
          ' ' +
          at(3) +
          unit +
          ', a 4-link ' +
          at(4) +
          ', a 5-link ' +
          at(5) +
          '.',
        slotInfoRiderDisplay: R ? 'flex' : 'none',
        slotInfoRiderIcon: R ? R.icon : '',
        slotInfoRiderColor: R ? R.color : '#CBD9EC',
        slotInfoRiderTitle: R
          ? 'At link ' + rd!.at + '+, ' + R.verb(rd!.v) + '.'
          : '',
        slotInfoRiderText: R ? R.blurb : '',
      };
    })(),
    isBattle: st.phase === 'battle',
    ...postVm(app, st, battle),
    isEnd: st.phase === 'end',
    heroCards,
    heroScene: heroScene(st.locationId),
    gearHero: heroStand(
      st.heroClass,
      0,
      true,
      0,
      wornSkin(st.heroClass, st.profile.skinWorn, st.profile.skins).img
    ),
    gearCards,
    // Pads the inventory to at least four rows of four.
    gearEmpty: Array.from(
      {
        length:
          Math.max(16, Math.ceil(gearCards.length / 4) * 4) - gearCards.length,
      },
      (_, i) => i
    ),
    tabs,
    slots,
    riderRows,
    pickedCount: st.picked.length,
    loadoutHint:
      st.picked.length === 5
        ? 'Five orb types go on the board, one per equipped card.'
        : 'Equip five cards to fill the board.',
    startBg: st.picked.length === 5 ? BTN.primary.bg : BTN.disabled.bg,
    startShadow:
      st.picked.length === 5 ? BTN.primary.shadow : BTN.disabled.shadow,
    startOpacity: st.picked.length === 5 ? 1 : 0.6,
    onDown: app.onDown,
    onMove: app.onMove,
    onUp: app.onUp,
    onCancel: app.onCancel,
    openHow: app.openHow,
    openBoard: app.openBoard,
    closeModal: modalClose,
    quitRun: app.quitRun,
    goLoadout: app.goLoadout,
    stop: app.stop,
    ...battle,
    endTitle: dailyRun
      ? dailyName + (st.endReason === 'won' ? ' WON' : '')
      : st.endReason === 'won'
        ? st.ascended
          ? 'ASCENDED'
          : 'LOCATION TAKEN'
        : st.endReason === 'stuck'
          ? 'BOARD LOCKED'
          : st.endReason === 'ended'
            ? 'RUN FORFEIT'
            : 'YOU FELL',
    endBody: dailyRun
      ? dailyOutcome +
        ' ' +
        dailyStanding +
        (st.ascended ? ' The King is down - you ascended too.' : '')
      : st.endReason === 'won'
        ? st.ascended
          ? 'The King is down. The map opens again from Greenwood, and everything on it hits harder from here.'
          : (LOCATIONS.find((loc) => loc.id === st.locationId)?.victory ??
            'The elite fell and the road ahead is open. The next location fields more waves and a bigger guard.')
        : st.endReason === 'stuck'
          ? 'No legal link left and no bomb to break the board open. Not stranding your last playable colours is part of the skill.'
          : st.endReason === 'ended'
            ? 'You walked out mid-battle. Nothing on the map moved.'
            : 'HP does not come back between waves. Clear the location in one go or not at all.',
    /* Won or lost, the way on is the map - there is nothing else to go back
       to now that a run is one location rather than an endless run. */
    endActionIcon: dailyRun ? '' : 'map',
    endActionLabel: dailyRun
      ? 'PLAY AGAIN'
      : st.endReason === 'won'
        ? 'BACK TO THE MAP'
        : 'TRY AGAIN',
    endAction: dailyRun ? app.replayDaily : app.goMap,
    endStats: (dailyRun ? dailyStats : runStats)
      .concat(
        !st.heartPiecesEarned
          ? []
          : [
              {
                label: 'HEART PIECES',
                value: '+' + app.rollUp(st.heartPiecesEarned),
                color: '#B23A48',
                icon: '',
                anim: 'glPop 320ms 400ms ease-out both',
              },
            ]
      )
      .concat(
        !st.coinsEarned
          ? []
          : [
              {
                label: 'COINS EARNED',
                value: app.rollUp(st.coinsEarned),
                color: '#8A5A2B',
                icon: COIN_ICON,
                anim: 'glPop 320ms 320ms ease-out both',
              },
            ]
      )
      .concat(
        !st.coinsEarned || !st.chestBonusPct
          ? []
          : [
              {
                label: 'WAR CHEST BONUS',
                value: '+' + st.chestBonusPct + '%',
                color: '#3FAF6E',
                icon: '',
                anim: 'glPop 320ms 360ms ease-out both',
              },
            ]
      ),
    // The leaderboard draws its own sheet rather than the shared modal.
    modalOpen: !!st.modal && st.modal !== 'board',
    lb: leaderboardView(st, app),
    streak: streakUi(st, app),
    invite: inviteUi(st, app),
    revive: reviveUi(st, app),
    modalTitle,
    modalRows,
    modalActions,
    modalSliders,
    modalBar,
    modalChips,
    modalSkins,
    modalFooter,
    resetVolumes: app.resetVolumes,
    openPause: app.openPause,
  };
};

/** Every key a drag step can change. A Record, so the compiler holds it to
 *  exactly what the board functions return, plus the inline post's layout. */
type DragKey =
  | keyof ReturnType<typeof battleBoard>
  | keyof ReturnType<typeof duelBoard>
  | 'post';
const DRAG_KEY_MAP: Record<DragKey, true> = {
  cells: true,
  chainPoints: true,
  chainColor: true,
  chainW: true,
  chainUnderW: true,
  chainGlow: true,
  chainDash: true,
  lineOpacity: true,
  previewText: true,
  previewColor: true,
  boardOpacity: true,
  chipsDisplay: true,
  previewDisplay: true,
  chipPower: true,
  chipMult: true,
  chipRest: true,
  chipExtra: true,
  chipExtraDisplay: true,
  chipBombDisplay: true,
  chipPowerAnim: true,
  chipMultAnim: true,
  duelCells: true,
  duelChainPoints: true,
  duelLineOpacity: true,
  duelPreview: true,
  duelPreviewColor: true,
  post: true,
};
/** `Screen` reads these through its live context, so it can skip the rest of
 *  its tree when nothing else moved. */
export const DRAG_KEYS: ReadonlySet<string> = new Set(
  Object.keys(DRAG_KEY_MAP)
);

/** True when `next` differs from `prev` in nothing but what a drag step
 *  writes: the chain and its preview. */
export const dragOnly = (prev: AppState, next: AppState): boolean => {
  const a: Record<string, unknown> = prev;
  const b: Record<string, unknown> = next;
  for (const k in b)
    if (a[k] !== b[k] && k !== 'chain' && k !== 'preview') return false;
  return true;
};

/** The view after a drag step: the last full view with only the board and its
 *  readouts rebuilt. Equal to a full `buildView` whenever `dragOnly` holds
 *  between the state `last` was built from and this one, at a fraction of the
 *  cost - and a drag writes state once per cell it crosses. */
export const dragView = (app: ViewApp, last: View): View => {
  const st = app.state;
  const next: View = { ...last };
  if (st.bs) Object.assign(next, battleBoard(app, st.bs));
  if (st.duel) Object.assign(next, duelBoard(app, st.duel));
  next.post = postVm(app, st, st.bs ? next : {}).post;
  return next;
};
