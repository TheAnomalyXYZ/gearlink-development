# Proposal: lean analytics update for Gearlink

Draft, 2026-12-02. Brings the most useful parts of Dice Fight's analytics and export into Gearlink, in priority order. Each item lists what it costs and whether it changes stored data.

## What Gearlink has now

- Daily counters by UTC day, kept 180 days (`src/server/core/stats.ts`): players, runs, wins, map locations, hero classes, packs, quests, streaks, invites, purchases and spending. Moderator purchases go to a separate test record.
- A per-day set of the players who opened the game (`dauKey`), and each player's first-seen time (`players:first`).
- Admin panel (Settings → ADMIN, moderators only): Overview, Economy, Quests and Players tabs; gifts and resets.
- Export: one JSON copied to the clipboard (`format: gearlink-analytics`, version 1).

## Proposal

### 1. Retention by cohort (highest value)

- Compute day 1, 3, 7, 14 and 30 return rates per first-seen day, from the existing per-day player sets and `players:first`.
- Show them on a new Retention tab, and add `retention` to the export.
- Cost: read-only code; no new storage. The data already exists, so the cohorts cover every first-seen day still inside the 180 days, from the day this ships.
- Leave moderators out of the cohorts.

### 2. Leave moderators out of the player and run counts

- Dice Fight leaves moderators out of every player count. Gearlink only separates their purchases, so testing inflates new players, daily players, runs and the tutorial count.
- Cost: a moderator check (already cached by `isModeratorSafe`) in `recordVisit`, `recordRun` and `recordEvent`. Days recorded before the change keep the moderators' activity.

### 3. Tutorial funnel

- Count each tutorial step reached per day (a complete count), not only `ftue_done`, so the step where new players stop is visible.
- Cost: one small counter hash per day; one call per step.

### 4. Where new players came from

- Record the post type each new player first opened the game from: general post, Daily Battle, War Chest, or invite link.
- Split the retention cohorts and the tutorial funnel by that source.
- Cost: one small hash per first-seen day. It covers only players who arrive after the build that adds it.

### 5. Export archive

- Reuse the Dice Fight and Cringe Battles pattern: Margaret taps Export, a clipboard watcher saves the copy into a dated file in a Drive folder ("Gearlink Analytics Archive"), and a `/exportgl` command checks the file.
- Add to the export: `retention`, the tutorial funnel, the source splits, the build id and `version: 2`.
- Cost: no game change beyond the new export fields; the watcher and command live outside the repo.

### 6. Dashboard quality of life

- Tooltips on every chart: tapping or hovering a point shows the date and the exact value. Gearlink's charts have none today; Dice Fight's `ChartTip.tsx` is the model.
- Each KPI card shows the change from the previous window of the same length.
- Today's partial UTC day is marked on charts, so a dip at the right edge does not read as a drop.
- Each date axis says it is UTC.
- The Export button confirms the copy and shows its size.
- The admin panel is in the storybook with mock data, so layout changes can be checked without a playtest (in progress on `chore/storybook`).

### 7. Later, only if needed: sampled run records

- A random share of runs would keep a short record: location, loadout, score, revives used, and where a loss happened. They would answer balance questions that daily totals cannot.
- Not part of this update: storage has to stay bounded by sampling, and the balance questions are not defined yet.

## Left out on purpose

- Google Analytics: a second data source to keep in step with the counters; the counters cover the need.
- A/B experiments, post traffic per post, settings history and the first-day readout: useful in Dice Fight at its scale, but each is a sizeable feature. Revisit once there are enough players for the results to mean something.

## Live-player impact

- All changes add new records or read existing ones. No saved player data changes shape, and nothing players see changes.
- Item 2 lowers the player and run counts from the day it ships, because moderators stop counting. Charts that span that day need a note.

## Checks before building

- Read the per-day player sets a page at a time. In Dice Fight, a sorted-set read by score with no limit returned only Devvit's first page and dropped the rest without an error.
- Time the retention computation against 180 days of sets before it runs on every export.
