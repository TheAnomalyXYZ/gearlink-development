# Gearlink: game design and post structure

Taken from the `dev` branch code and the player wiki in `doc/wiki/` on 2026-12-01. Every number below is a tuning value in `src/shared/engine/`; the wiki has the full tables.

## The core loop

1. Pick a location on the map, a hero, and five gear pieces.
2. Fight 3 to 5 waves in one battle. HP carries between waves; the last wave is an elite boss.
3. Win or lose, the run is banked. The server replays every move to work out the score, so scores cannot be faked.
4. The score pays coins, player XP, quest progress and weekly leaderboard points.
5. Spend coins and gems on packs, level up gear, and push deeper.

## Progression

There are five separate tracks.

| Track | How it grows | What it gives |
|---|---|---|
| **Map** | Beat a location's boss to open the next one. Six locations, from Greenwood to The Castle | Deeper locations score more (+25% per location) |
| **Ascension** | Beat The King to reset the map one tier harder, up to Ascension 9 | Enemies +20% HP and +18% strength per tier; score ×1.25 per tier |
| **Heart containers** | Each boss drops heart pieces on its first clear in each ascension. 3 pieces make a container | +4 max HP for one chosen hero, up to 10 containers (40 to 80 HP) |
| **Player level** | XP from every battle, won or lost: per wave, per elite, first clears, long links. Cap level 50 | One pack per level: Bronze at level 3 and every 5th, Silver every 10th, Gold every 25th, Base otherwise. Outfits at levels 5, 15 and 30 |
| **Gear levels** | Spare copies from packs, plus coins | Bronze 1-10, promote to Silver 1-10, promote to Gold 1-99. Each level raises the card's Power |

## Heroes and gear unlocks

- **Three heroes:** Hero (block bonus), Archer (attack bonus), Mage (heal bonus). All start at 40 HP.
- **Loadout:** exactly five pieces, all from the hero's class, at most two of each type (attack, block, heal).
- **Starting gear:** every new account owns a default five for each hero, so nothing is locked at the start.
- **New gear comes only from packs** (and Daily Deals, below). Each pick is a rarity roll, then a piece: 60% from the hero being played, 40% from any hero.
- **Rarities:** Common, Rare, Epic, and Legendary (weapons only, one per hero).
- **Duplicates** become spare copies for leveling. Unwanted spares can be salvaged, two spares to one shard, and a shard stands in for any card of that rarity.
- **Variants** are 12 remixed pieces with a rider effect. They never drop from packs; the code treats them as rewards from elsewhere.
- **Outfits** are cosmetic only, 8 per hero: free, player levels 5/15/30, beating The King, owning a full gear set (two sets per hero), or bought for 250 gems.

## Weekly systems (reset Monday 00:00 UTC)

| System | How it works |
|---|---|
| **Weekly leaderboard** | Points = the best score at each location this week, added up. Players are ranked twice: in a group of up to 20 inside their division, and across the subreddit |
| **Divisions** | Bronze, Silver, Gold, Platinum, Diamond. The top quarter of a group moves up, the bottom quarter down. Prizes in coins and packs need 3+ battles |
| **Subreddit titles** | The top 10 subreddit-wide get a title flair for the following week plus coins and a pack. A scheduled job takes lapsed flair off on Monday |
| **Weekly quests** | Five quests paying packs and gems |
| **War Chest** | One coin pool per subreddit. Players donate coins (lost to them). Each tier the chest passes raises everyone's battle coins for the rest of the week: 5,000 coins for +10%, 20,000 for +25%, 60,000 for +50%. Donating 1,000+ unlocks a patron flair |

There is no tournament mode with entry fees. The weekly leaderboard, divisions and the Daily Battle ladder are the competitive layer.

## Daily systems (reset 00:00 UTC)

- **Daily Battle post:** one foe and its location per day, rotating through every foe. Anyone can play it, even if they have not reached that location on their own map; that fight earns coins but no map progress or heart pieces. Each player's first try uses the same seed as everyone else's first try, so the ladder is fair. The top score holds the day's crown. Players can post their result as a comment once per post.
- **Daily quests:** six quests plus a seventh for completing four of them.
- **Login streak:** a 7-day reward cycle, shields that save a missed day, and milestone packs at 14, 30, 60 and 100 days.
- **Daily Deals:** three offers per player per day: a named Rare card for 300 coins, a named Epic card for 80 gems, and a pack at 40% off.

## Posts: what gets posted when

| Post | Created by | When |
|---|---|---|
| **Daily Battle #N** | The scheduler | Every day at 00:00 UTC. Also on app install, so a new subreddit gets one straight away |
| **War Chest** | The scheduler | Every Monday at 00:05 UTC, just after the old chest empties |
| **General Gearlink post** | A moderator, from the subreddit "⋯" menu | By hand; meant to be pinned as the main place to play |

Moderators can also post today's Daily Battle or this week's War Chest from the same menu if the scheduler missed one; both refuse to post twice.

Each post type has its own feed preview (`splash-general`, `splash-daily`, `splash-chest`). The feed post itself plays the first battle inline, and the full game opens for everything else.

A fourth type, the **duel challenge post** (a player's own loadout posted as a challenge, limited per day), exists in the code but is switched off with duels.

## Monetization

Gems are the only thing bought with real money, through Reddit Gold.

| Bundle | Gold | Gems |
|---|---|---|
| `gems_40` | 25 | 40 |
| `gems_220` | 100 | 220 |
| `gems_500` | 250 | 600 |
| `gems_1300` | 500 | 1,300 |

The `gems_500` SKU grants 600 gems in the code; the wiki still says 500.

What gems buy:

- **Silver Pack** (100 gems) and **Gold Pack** (150 gems, two cards, new cards land at Gold tier).
- **Shop outfits**, 250 gems each.
- **Coins**, in four bundles from 12 to 150 gems.
- **The daily Epic deal**, 80 gems.

Free gem sources: starting 60, quests, login streak, leaderboard and duel prizes, and invites.

Coin sinks: Base Pack (90) and Bronze Pack (450), gear levels and promotions, War Chest donations, and **revives**: after a loss, up to three revives per battle for 50, 100 and 200 coins. Each revive brings the hero back at half HP and cuts that battle's ladder score by 25%.

A refunded gem purchase leaves the account in "gem debt" instead of a negative balance.

## Invites

A player shares an invite link to a post. A newcomer who opens it within 72 hours of first playing gets 40 gems and a Bronze Pack. The inviter gets 50 gems per recruit who reaches player level 5 (up to 25 recruits), plus milestone rewards at 1, 3, 5 and 10 recruits. 3 and 10 recruits also unlock flairs.

## Flairs

Subreddit flairs unlock from: the free starter flair, reaching Ascension 1, War Chest patron, 3 and 10 recruits, and the three weekly titles.

## Built but switched off: duels and leagues

Real-time 3-minute PvP against other players' loadouts (played by the game's AI), junk sabotage, trophies, five league tiers plus Knight, weekly seasons and prizes. The whole mode is built and documented in `doc/wiki/duels-and-leagues.md`, but `DUEL_ENABLED` in `src/shared/engine/duel.ts` is `false`, so the game shows "Duels are coming soon!" Two quests, Spoils (daily) and Tide Turner (weekly), fill the slots the duel quests will take.

## Moderator tools

Moderators of the subreddit the app runs in get extra controls. The game checks the subreddit's moderator list, cached for 5 minutes, so a newly added moderator can wait that long to see them.

### Build chip

- A yellow `build <sha>` chip sits in the bottom-left corner of every Gearlink post and of the expanded game, for moderators only.
- A tap copies the build id: the short commit and the build date. A `+` after the commit means the build was made with uncommitted changes.
- The settings window also shows the version and build to every player, but there it cannot be copied.

### Subreddit menu

The subreddit's "⋯" menu has three moderator-only items:

- **Create a Gearlink post:** posts a general Gearlink post, meant to be pinned as the main place to play.
- **Post today's Daily Battle:** posts it if the scheduler has not.
- **Post this week's War Chest:** posts it if the scheduler has not.

The last two refuse to post twice.

### Admin panel

Open it from the game: Settings, then **ADMIN**. Only moderators see the button.

- **Overview, Economy and Quests tabs:** daily analytics by UTC day, shown over 7, 30 or 90 days. They cover players, runs and wins, the tutorial, packs, quests, streaks, invites, purchases and spending. Moderators' purchases are counted separately, so test buys never read as revenue.
- **Export:** "Export all analytics" copies every kept day (up to 180) and a player snapshot to the clipboard as JSON. It holds counts only, with no usernames.
- **Players tab:** list and search players, and read a player's stored profile.
  - **Gift** coins, gems, heart pieces or unopened packs, up to 100,000 of each. A gift only adds; nothing can be taken away.
  - **Reset** a player back to a fresh account.
  - Gifting and resetting need full ("all") moderator permissions, and neither works on your own account.
- **Reset my account:** a box at the bottom of the panel, with a confirm step. It wipes your profile, this period's quests, your login streak, your invite record, any half-opened pack and your duel entry, so the first-run tutorial plays again. Your per-post ladder scores are kept.

### Not available

- No way to give yourself anything: gifts cannot target your own account.
- No way to grant specific gear, gear levels or outfits, or to set map progress, player level or ascension.
- No way to skip or jump within the tutorial.
- No debug menu.
