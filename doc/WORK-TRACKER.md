# Gearlink work tracker

Big branch: `feat/dec-2` (cut from `dev` at `336f8f0`). Each stream works on a side branch in its own worktree under `.claude/worktrees/` and folds into `feat/dec-2` once Margaret approves.

| # | Stream | Branch | Worktree | Status |
|---|---|---|---|---|
| 1 | In-feed touch: the grid scrolls the post on mobile | `fix/feed-touch-scroll` | `.claude/worktrees/feed-touch` | Likely fix made, uncommitted; needs a phone test |
| 2 | Storybook, modeled on the Dice Fight storybook | `chore/storybook` | `.claude/worktrees/storybook` | Built, uncommitted |
| 3 | Equip flow bugs | `fix/equip-flow` | `.claude/worktrees/equip-flow` | Two fixes made, uncommitted; design calls open; needs a phone test |
| 4 | Mod-only build number, tap to copy | `feat/dec-2` | main checkout | Built, uncommitted; needs a playtest check |
| 5 | Data growth and Redis performance | not started | | Audit done; fixes not started |

## 1. In-feed touch scrolling

- [ ] On mobile in the Reddit feed, dragging on the game grid scrolls the post instead of playing.

Notes:
- Likely cause: the board's `touchstart` listener in `src/client/fx/holdScroll.ts` was passive, so the Reddit app's feed claimed the swipe before the game cancelled `touchmove`.
- Change: `touchstart` is now non-passive and calls `preventDefault()` on touches that start on a battle board (`[data-juice-board]`). The map and the volume slider are left out, because they rely on taps (`onClick`).
- Checks: types, 233 unit tests and lint pass.
- Phone test, in the Reddit app on iOS and Android: a vertical drag on an inline board draws a link and the feed stays still; a swipe that starts outside the board scrolls the feed; buttons in the post still work. Then repeat the drag on reddit.com in Safari and Chrome.
- Open risk: if iOS still scrolls, the web code probably cannot fix it. The fallback would be a drag on the board that opens the expanded view.
- Sword & Supper's mini post does not help: it lets swipes scroll the feed because it has no dragging.
- Not ruled out: an overlay covering the board in post mode.

## 2. Storybook

- [ ] Set up a storybook with mock data, no server, like `dontdie-reddit`'s.
- Earlier unfinished storybook work exists uncommitted in `~/Documents/GitHub/gearlink-development` on `chore/storybook-duels` (`src/client/storybook/`, `vite.storybook.config.ts`), on an Oct 11 base.

Notes:
- Run: `npm run dev:storybook` in the worktree, then http://localhost:5180/storybook/ (a custom Vite page, outside the Devvit build; silent).
- 87 stories: still screens from mock state (home and map, equip flow, knights, battle, post-battle, bag, shop, packs, quests, leaderboard, sheets, duels, feed posts), plus two live-app stories ("Returning player", "New player (coaching)") running the real app on a mock server.
- Admin panel story: the real `AdminPanel` on 90 days of seeded mock data and 40 mock players; gift, reset and export work against the mock.
- Reused the old storybook's page and frame layout, device sizes and duel stories. No game code changed.
- Checks: types, 233 unit tests and lint pass; all 87 stories render with no console errors.
- Gaps: still screens cannot be tapped through; the mock server does not model purchases, gear or heart upgrades, duels, revives or sharing; the live app always opens on the map; no live Daily Battle or challenge post; no admin loading or error story.

## 3. Equip flow

- [ ] Unequipping every item shows a black screen (looks like a crash).
- [ ] After unequipping an item, most other items are greyed out and the reason is not shown.
- [ ] Equipping an item that is not greyed out is unreliable, especially in the tutorial and on mobile: tapping one part of the icon equips it, tapping another part dismisses the tutorial or does nothing.

Notes:
- **Black screen (fixed):** the last battle's board stays in state after a fight, so the gear screen still builds it. With nothing equipped, the board read an empty loadout and threw. The app has no error boundary, so the page went black. `GearLinkApp.loadout()` now returns the run's own loadout once a battle has been dealt.
- **Greyed-out items (design, unchanged):** a card is greyed out when it is not owned, all 5 slots are full, or 2 pieces of its type are already equipped. The bag shows one type tab at a time, so removing a heal piece while the Attack tab shows 2/2 leaves the attack cards grey. A tap on a grey card gives no message and no sound. Unowned cards look almost the same as capped cards.
  - Options: show the reason on tap; switch to the removed piece's tab after an unequip; make capped cards look different from unowned ones.
- **Unreliable taps:**
  - Fixed: on a phone, the tutorial's coaching card drops over the bag and took every tap, and its SKIP button sat over the grid. Taps now pass through the card on steps the player completes by acting; only SKIP still catches taps.
  - Design call: the "i" button has a 36x36px tap area in each card's top-right corner, so a tap there opens the preview instead of equipping. Options: shrink the tap area or move the button outside the card.
- Other shortcomings: no error boundary anywhere; removing a middle slot shifts later pieces and changes their orb colors; the coaching card still hides the top of the bag on phones.
- Checks: types, 233 unit tests and lint pass.
- Phone test: unequip all five items after a fight and confirm the screen stays up; on the tutorial gear step, confirm gear under the coaching card equips and SKIP is not hit by accident.

## 4. Mod-only build number

- [ ] A mod-only control that copies the build number in one tap from the first screen, like Dice Fight's build footer.
- Today the settings modal shows "Version / Build" to every player (`buildView.ts`), from `__BUILD_ID__` (short sha + date, `vite.config.ts`). It cannot be copied, and it has no marker for uncommitted changes.
- Existing mod-only UI: the ADMIN button in the settings modal (`st.isMod`).

## 5. Data growth and Redis performance (audit 2026-12-02, nothing changed)

- [ ] Every app open reads a post's whole leaderboard name hash (`lbmeta:{postId}`, `leaderboard.ts:47`) to label 20 rows. Fix: read only the shown rows.
- [ ] Per-post leaderboards (`lb:{postId}`, `lbmeta:{postId}`) never expire; a new Daily Battle post appears every day.
- [ ] `computePopulation` (`stats.ts:393`) walks every player in batches of 50, one batch after another; the admin dashboard and export will slow and may time out as players grow.
- [ ] Admin player search reads all of `players:names` (`admin.ts:162`).
- [ ] The duel lobby reads the pool by score with no limit (`duelpool.ts:153`), which Devvit cuts to the first page. Duels are switched off.
- [ ] `dailyshared:{userId}:{postId}` (`dailyshare.ts:95`) has no expiry.
- Smaller: duel refresh counters can create a key with no expiry near midnight (`duelpool.ts:266,274`); stats writes run one at a time.
- Already fine: daily, weekly, quest, deal, war chest and run-seed keys expire; weekly resets settle per player, not in one big job; the app-open hot path runs its writes in parallel.

### 4. Build chip, done 2026-12-02 (uncommitted on `feat/dec-2`)

- `src/client/components/ModBuildChip.tsx`: yellow `build <sha>` chip, bottom-left, moderators only; a tap copies the sha and date. Same look as Dice Fight's.
- Shown on every inline post (`splash.tsx`, from the new `viewer.isModerator` on `/api/challenge`) and in the expanded game (`GearLinkApp.tsx`).
- The build stamp (`vite.config.ts`) now adds `+` to the sha when the build had uncommitted changes.
- Checks: types, 233 unit tests and lint pass.
- To check on a playtest: the chip does not cover the game's bottom-left controls, and it is hidden for a non-moderator account.
