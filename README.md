# tideledger-angler-makefun

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/wangentong50-cmyk/tideledger-angler-makefun/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/wangentong50-cmyk/tideledger-angler-makefun/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Tideledger Angler** — six waters, thirty-six species, and a ledger that remembers every fish. Charge a cast into deep water, strike on the bite, and fight each fish in the tension zone while weather, season and time of day decide what is hungry.

## What's inside

- **6 unlockable waters** — Willow Pond, Misty River, Coral Cove, Alpine Mirror Lake, Mangrove Delta and the Midnight Abyss Pier, each with its own species pool and a named legendary fish.
- **36 species** across Common → Legendary, each with weight range, market value, a fight pattern (calm / dart / surge / dive / shake / leap), and favourite bait, time and weather.
- **Living conditions** — a six-step day cycle, four seasons, and five weathers (clear, overcast, rain, fog, storm) that shift bite rates and species weights; fog hides legends, storms bring monsters.
- **Real fishing loop** — hold-to-charge casting with a golden deep-water zone, nibbles vs. the true bite, PERFECT/good/late hookset timing, then a tension-zone reeling fight against fish stamina and pattern surges: snap the line in the red, lose it on slack.
- **Tackle economy** — 6 rods, 5 reels, 5 lines, 5 lures and 7 consumable baits; sell catches for coins or release them for bonus XP, level up, and buy your way to bigger water.
- **Contracts, codex, achievements** — three rotating harbourmaster contracts, a 36-species collection codex with best weights and hints, and 14 achievements.
- **Daily seeded tournament** — 10 casts against ten named rivals on a date-seeded leaderboard, with per-fish score breakdowns (rarity + weight + hookset + conditions/records).
- **Saved and scored** — localStorage save, animated canvas scene (sun/moon, rain, fog, snow, fireflies, glowing abyss fish), synthesized WebAudio ambience and SFX, keyboard/mouse/touch. No libraries, no network, no audio files.

## Controls

Hold `Space` / the big button to charge a cast, release to throw · press fast on the `!` to strike · hold to reel, release to ease tension · `1–5` switch tabs · `H` help · `M` mute · `P` pause. Touch: hold the big button.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. The make.fun entry program is `main.ts` (Node 22+): `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the dossier and copies `game/` and `screenshots/` to `out/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4sf28k82&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
